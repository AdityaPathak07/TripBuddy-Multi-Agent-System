"""Automated API and multi-tenancy tests for TripBuddy AI SaaS backend."""

from __future__ import annotations

import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import app as app_module  # noqa: E402
from db import configure_database, init_db  # noqa: E402


MOCK_DRAFT_RESULT = {
    "thread_id": "u_mock_thread_1",
    "answer": (
        "## Day 1: Arrival in Tokyo\n"
        "- **Check in at Shinjuku Hotel**: Drop bags and rest.\n"
        "- **Senso-ji Temple**: Evening walk in Asakusa.\n"
        "## Day 2: Shibuya & Meiji Shrine\n"
        "- **Meiji Shrine**: Morning walk in Yoyogi Park.\n"
    ),
    "itinerary": (
        "## Day 1: Arrival in Tokyo\n"
        "- **Check in at Shinjuku Hotel**: Drop bags and rest.\n"
        "- **Senso-ji Temple**: Evening walk in Asakusa.\n"
        "## Day 2: Shibuya & Meiji Shrine\n"
        "- **Meiji Shrine**: Morning walk in Yoyogi Park.\n"
    ),
    "requires_approval": True,
    "approval_request": "Approve this draft or provide feedback.",
    "flight_results": "Direct flights available from Mumbai to Tokyo Narita.",
    "hotel_results": "Shinjuku Gracery Hotel recommended.",
    "weather_results": "Mild spring weather around 18C.",
    "budget_results": "Estimated total: 185,000 INR.",
    "selected_agents": [
        "flight_agent",
        "hotel_agent",
        "weather_agent",
        "budget_agent",
        "itinerary_agent",
    ],
    "trip_constraints": {"destination": "Tokyo", "budget": "2 lakhs"},
    "supervisor_reasoning": "Selected all specialists for a full trip request.",
    "guardrail_allowed": True,
    "guardrail_reason": "",
    "approved": False,
    "human_feedback": "",
    "llm_calls": 4,
}


MOCK_FINAL_RESULT = {
    **MOCK_DRAFT_RESULT,
    "answer": (
        "# 1. Trip Summary\n7 days in Tokyo.\n"
        "# 5. Day-by-Day Itinerary\n"
        "## Day 1: Arrival & Asakusa\n"
        "- **Check in at Shinjuku Hotel**: Confirmed.\n"
    ),
    "requires_approval": False,
    "approved": True,
}


class TripBuddyApiTests(unittest.TestCase):
    """End-to-end API tests using an isolated temporary SQLite database."""

    def setUp(self) -> None:
        self._tmp_dir = tempfile.TemporaryDirectory()
        db_path = Path(self._tmp_dir.name) / "test_tripbuddy.db"
        os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-ci-minimum-32-bytes"
        self._engine = configure_database(f"sqlite:///{db_path.as_posix()}")
        init_db(self._engine)
        self.client = TestClient(app_module.app)

    def tearDown(self) -> None:
        self.client.close()
        self._engine.dispose()
        self._tmp_dir.cleanup()

    def _register_and_headers(self, name: str, email: str, password: str = "secret1234"):
        res = self.client.post(
            "/api/auth/register",
            json={"name": name, "email": email, "password": password},
        )
        self.assertEqual(res.status_code, 201, res.text)
        token = res.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}, res.json()["user"]

    def test_health_endpoint_unchanged(self) -> None:
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "ok")
        self.assertIn("supervisor_agent", body["features"])
        self.assertIn("input_guardrail", body["features"])
        self.assertIn("human_in_the_loop", body["features"])

    def test_register_login_and_me(self) -> None:
        headers, user = self._register_and_headers("Alice", "alice@example.com")
        self.assertEqual(user["email"], "alice@example.com")

        dup = self.client.post(
            "/api/auth/register",
            json={"name": "Alice2", "email": "alice@example.com", "password": "secret1234"},
        )
        self.assertEqual(dup.status_code, 409)

        login_res = self.client.post(
            "/api/auth/login",
            json={"email": "alice@example.com", "password": "secret1234"},
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertTrue(login_res.json()["access_token"])

        bad_login = self.client.post(
            "/api/auth/login",
            json={"email": "alice@example.com", "password": "wrongpassword"},
        )
        self.assertEqual(bad_login.status_code, 401)

        me_res = self.client.get("/api/auth/me", headers=headers)
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()["name"], "Alice")

    def test_trip_crud_hitl_and_user_isolation(self) -> None:
        alice_headers, alice = self._register_and_headers("Alice", "alice@example.com")
        bob_headers, _ = self._register_and_headers("Bob", "bob@example.com")

        unauth = self.client.get("/api/trips")
        self.assertEqual(unauth.status_code, 401)

        with patch("app.run_travel_agent") as mock_run:
            mock_run.side_effect = lambda user_input, thread_id=None: {
                **MOCK_DRAFT_RESULT,
                "thread_id": thread_id,
            }
            create_res = self.client.post(
                "/api/trips",
                headers=alice_headers,
                json={
                    "destination": "Tokyo, Japan",
                    "origin": "Mumbai",
                    "start_date": "2026-05-01",
                    "end_date": "2026-05-07",
                    "travelers": 2,
                    "budget": "200000 INR",
                    "preferences": "Temples and ramen",
                },
            )

        self.assertEqual(create_res.status_code, 201, create_res.text)
        trip = create_res.json()
        trip_id = trip["id"]
        self.assertEqual(trip["user_id"], alice["id"])
        self.assertTrue(trip["thread_id"].startswith(f"u_{alice['id']}_"))
        self.assertTrue(trip["requires_approval"])
        self.assertGreaterEqual(len(trip["itinerary_items"]), 3)

        # Bob cannot list, view, edit, approve, or delete Alice's trip
        bob_list = self.client.get("/api/trips", headers=bob_headers)
        self.assertEqual(bob_list.status_code, 200)
        self.assertEqual(bob_list.json(), [])

        self.assertEqual(
            self.client.get(f"/api/trips/{trip_id}", headers=bob_headers).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(f"/api/trips/{trip_id}", headers=bob_headers).status_code,
            404,
        )

        # Bob cannot hijack Alice's thread via legacy /api/travel or /api/travel/approve
        hijack = self.client.post(
            "/api/travel/approve",
            headers=bob_headers,
            json={"thread_id": trip["thread_id"], "approved": True, "feedback": ""},
        )
        self.assertEqual(hijack.status_code, 403)

        # Alice can toggle checklist item completion and rename trip
        items = trip["itinerary_items"]
        items[0]["completed"] = True
        update_res = self.client.put(
            f"/api/trips/{trip_id}",
            headers=alice_headers,
            json={"title": "Spring in Tokyo", "itinerary_items": items},
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(update_res.json()["title"], "Spring in Tokyo")
        self.assertTrue(update_res.json()["itinerary_items"][0]["completed"])

        # Alice approves the draft via HITL endpoint
        with patch("app.resume_travel_agent") as mock_resume:
            mock_resume.return_value = {
                **MOCK_FINAL_RESULT,
                "thread_id": trip["thread_id"],
            }
            approve_res = self.client.post(
                f"/api/trips/{trip_id}/approve",
                headers=alice_headers,
                json={"approved": True, "feedback": ""},
            )
        self.assertEqual(approve_res.status_code, 200)
        self.assertFalse(approve_res.json()["requires_approval"])
        self.assertEqual(approve_res.json()["status"], "approved")

        # Alice deletes trip
        del_res = self.client.delete(f"/api/trips/{trip_id}", headers=alice_headers)
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(
            self.client.get(f"/api/trips/{trip_id}", headers=alice_headers).status_code,
            404,
        )

    def test_guardrail_block_returns_400(self) -> None:
        headers, _ = self._register_and_headers("Alice", "alice2@example.com")
        with patch("app.run_travel_agent") as mock_run:
            mock_run.return_value = {
                **MOCK_DRAFT_RESULT,
                "guardrail_allowed": False,
                "guardrail_reason": "Only travel planning requests are allowed.",
            }
            res = self.client.post(
                "/api/trips",
                headers=headers,
                json={"destination": "Write malware"},
            )
        self.assertEqual(res.status_code, 400)
        self.assertIn("travel", res.json()["detail"].lower())

    def test_legacy_travel_endpoint_still_works(self) -> None:
        with patch("app.run_travel_agent") as mock_run:
            mock_run.return_value = {**MOCK_DRAFT_RESULT, "thread_id": "legacy_123"}
            res = self.client.post(
                "/api/travel",
                json={"message": "Plan 3 days in Kyoto"},
            )
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.json()["success"])
        self.assertEqual(res.json()["thread_id"], "legacy_123")

    def test_format_hotel_results_handles_mcp_payloads(self) -> None:
        from backend import _format_hotel_results

        mcp_payload = [
            {
                "type": "text",
                "text": (
                    '{"results": [{"title": "Shinjuku Granbell Hotel", '
                    '"content": "Modern stay near Kabukicho.", '
                    '"url": "https://example.com/granbell"}]}'
                ),
            }
        ]
        formatted = _format_hotel_results(mcp_payload)
        self.assertIn("### Shinjuku Granbell Hotel", formatted)
        self.assertIn("Modern stay near Kabukicho.", formatted)
        self.assertIn("Source: https://example.com/granbell", formatted)
        self.assertNotIn("[object Object]", formatted)


if __name__ == "__main__":
    unittest.main()
