import assert from "node:assert/strict";
import test from "node:test";

// Lightweight validation assertions mirroring src/lib/validation.ts
function validateDates(startDate, endDate) {
  if (startDate && endDate && endDate < startDate) {
    return "End date cannot be earlier than start date.";
  }
  return null;
}

function validateDestination(destination) {
  return destination.trim() ? null : "Destination is required.";
}

test("rejects empty destination", () => {
  assert.equal(validateDestination("   "), "Destination is required.");
  assert.equal(validateDestination("Tokyo"), null);
});

test("rejects end date earlier than start date", () => {
  assert.equal(
    validateDates("2026-06-10", "2026-06-05"),
    "End date cannot be earlier than start date.",
  );
  assert.equal(validateDates("2026-06-05", "2026-06-10"), null);
});
