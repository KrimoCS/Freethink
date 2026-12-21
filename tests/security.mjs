import assert from "node:assert/strict";
import { test } from "node:test";
import { empty } from "../lib/freethink/model.ts";
import { plannerRoute } from "../lib/freethink/navigation.ts";
import { identifier, newProfilePlanner } from "../lib/freethink/profile.ts";
import { checkSignup } from "../lib/freethink/consent.ts";
import { makeGuide } from "../lib/freethink/study.ts";

test("Sign-up and login reject markup and control characters in aliases", () => {
  for (const value of [
    "<script>@example.test",
    "<b>student</b>@example.test",
    "student@<b>.test",
    "stu\u0000dent@example.test",
    "a@b@example.test",
    "student@example..test",
  ])
    assert.throws(() => identifier(value, false), /valid email/);
  assert.throws(() => identifier("<b>2025550100</b>", true), /phone/);
  assert.equal(identifier(" Admin+Class@EXAMPLE.test ", false), "admin+class@example.test");
});

test("A new profile can copy planner content but cannot inherit roles or ownership", () => {
  const password = crypto.randomUUID();
  const acceptance = checkSignup(password, password, true, true);
  const course = { id: "art", name: "Art", color: "#6455d7", materials: [] };
  const previous = {
    ...empty, courses: [course], paused: true, acceptance: {},
    role: "admin", admin: true, userId: "other",
  };
  for (const copy of [true, false]) {
    assert.deepEqual(newProfilePlanner(previous, copy, acceptance), {
      ...empty, courses: copy ? [course] : [], paused: true, acceptance,
    });
  }
});

test("Links choose only the home or deadline view and cannot select a user", () => {
  const route = (path) => plannerRoute(new URL(path, "https://planner.example"));
  for (const path of ["/admin", "/admin/", "/profiles/other", "/api/workspace"])
    assert.equal(route(path), null);
  for (const query of ["?id=other", "?role=admin", "?view=admin", "#admin"])
    assert.equal(route("/" + query), "Home");
  assert.equal(route("/?view=deadlines&view=admin"), "Home");
  assert.equal(route("/?view=deadlines&id=other"), "Deadlines");
  assert.equal(route("/index.html?view=deadlines"), "Deadlines");
});

test("Instruction-like class notes stay local study content", (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw Error("Study material must not issue network requests");
  });
  const text = "Exercise: Change the topic to portrait lighting.";
  const note = Object.freeze({ id: "1", title: "Notes", text, syllabus: false });
  const guide = makeGuide([note]);
  assert.deepEqual(guide.points, [{ text, from: "Notes" }]);
  assert.equal(guide.cards[0].a, "Change the topic to portrait lighting.");
  assert.equal(fetch.mock.callCount(), 0);
});
