"""Parse markdown travel plans into structured interactive itinerary items."""

from __future__ import annotations

import re
import uuid
from typing import Any

_DAY_HEADING_RE = re.compile(
    r"^\s*(?:#{1,4}\s*)?(?:\*{1,2})?Day\s+(\d+)\b[:\-\s]*(.*)$",
    re.IGNORECASE,
)
_SECTION_HEADING_RE = re.compile(r"^\s*#{1,4}\s+(.+)$")
_BULLET_RE = re.compile(r"^\s*(?:[-*•]|\d+[.)])\s+(.+)$")
_BOLD_PREFIX_RE = re.compile(r"^\*\*(.+?)\*\*\s*[:\-–]?\s*(.*)$")


def _clean_markdown_inline(text: str) -> str:
    cleaned = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    cleaned = re.sub(r"__(.+?)__", r"\1", cleaned)
    cleaned = re.sub(r"`(.+?)`", r"\1", cleaned)
    return cleaned.strip()


def _infer_category(text: str) -> str:
    lowered = text.lower()
    if any(k in lowered for k in ("flight", "airport", "airline", "departure", "arrival")):
        return "flight"
    if any(k in lowered for k in ("hotel", "check-in", "check out", "resort", "stay", "hostel")):
        return "hotel"
    if any(k in lowered for k in ("dinner", "lunch", "breakfast", "cafe", "food", "restaurant")):
        return "food"
    if any(k in lowered for k in ("train", "metro", "bus", "taxi", "transfer", "ferry")):
        return "transit"
    if any(k in lowered for k in ("budget", "cost", "estimate", "currency")):
        return "budget"
    return "activity"


def parse_itinerary_items(markdown_text: str) -> list[dict[str, Any]]:
    """Extract day-by-day checklist items from an agent-generated itinerary."""
    if not markdown_text or not markdown_text.strip():
        return []

    items: list[dict[str, Any]] = []
    current_day = 1
    current_day_title = "Day 1"
    saw_day_heading = False
    in_ignored_section = False
    order_index = 0

    for raw_line in markdown_text.splitlines():
        line = raw_line.strip()
        if not line:
            continue

        day_match = _DAY_HEADING_RE.match(line)
        if day_match:
            saw_day_heading = True
            in_ignored_section = False
            current_day = int(day_match.group(1))
            rest = _clean_markdown_inline(day_match.group(2).rstrip("*").strip())
            current_day_title = f"Day {current_day}: {rest}" if rest else f"Day {current_day}"
            continue

        section_match = _SECTION_HEADING_RE.match(line)
        if section_match:
            heading_text = _clean_markdown_inline(section_match.group(1)).lower()
            if "day-by-day" in heading_text or "itinerary" in heading_text:
                in_ignored_section = False
            elif saw_day_heading and any(
                skip in heading_text
                for skip in ("budget", "recommendation", "weather", "flight", "hotel")
            ):
                in_ignored_section = True
            else:
                in_ignored_section = False
            continue

        if in_ignored_section:
            continue

        bullet_match = _BULLET_RE.match(line)
        if bullet_match:
            raw_item = bullet_match.group(1).strip()
            bold_match = _BOLD_PREFIX_RE.match(raw_item)
            if bold_match:
                title = _clean_markdown_inline(bold_match.group(1))
                description = _clean_markdown_inline(bold_match.group(2))
            else:
                cleaned = _clean_markdown_inline(raw_item)
                if ":" in cleaned and cleaned.index(":") < 45:
                    title_part, desc_part = cleaned.split(":", 1)
                    title = title_part.strip()
                    description = desc_part.strip()
                else:
                    title = cleaned[:100]
                    description = cleaned if len(cleaned) > 100 else ""

            if not title:
                continue

            items.append(
                {
                    "id": uuid.uuid4().hex[:12],
                    "day_number": current_day,
                    "day_title": current_day_title,
                    "title": title,
                    "description": description,
                    "category": _infer_category(f"{title} {description}"),
                    "completed": False,
                    "order_index": order_index,
                }
            )
            order_index += 1

    return items
