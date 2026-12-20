import { test } from "node:test";
import assert from "node:assert/strict";
import { urgency } from "../lib/freethink/model.ts";

test("Urgency uses the planner day including month and year boundaries", () => {
  const day = "2026-12-31";
  const label = (date) => urgency({ date, kind: "Assignment" }, day);
  assert.equal(label("2026-12-29"), "Past due");
  assert.equal(label(day), "Due today");
  assert.equal(label("2027-01-01"), "Due tomorrow");
  assert.equal(label("2027-01-02"), "");
});

test("Do not flag completed, uncertain, ranged or non-actionable dates", () => {
  for (const flags of [
    { done: true },
    { timing: "week" },
    { timing: "conflict" },
    { timing: "tentative" },
    { date: "" },
    { kind: "Course" },
    { through: "2026-12-22" },
  ]) {
    assert.equal(
      urgency({ date: "2026-12-19", kind: "Exam", ...flags }, "2026-12-20"),
      "",
    );
  }
});
