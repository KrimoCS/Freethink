import { test } from "node:test";
import assert from "node:assert/strict";
import { empty, addDays } from "../lib/freethink/model.ts";
import {
  checkSignup,
  accessFor,
  chooseStorage,
  readChoice,
  saveMode,
  STORAGE_KEY,
} from "../lib/freethink/consent.ts";
import {
  identifier,
  profileKey,
  seal,
  unseal,
} from "../lib/freethink/profile.ts";
import { calendar } from "../lib/freethink/calendar.ts";
import { scan, yearFromText } from "../lib/freethink/scan.ts";
import { prepare, makeGuide } from "../lib/freethink/study.ts";

test("Eight characters are sufficient and both separate acknowledgements are required", () => {
  const credential = crypto.randomUUID().slice(0, 8);
  assert.ok(checkSignup(credential, credential, true, true).acceptedAt);
  const shorter = credential.slice(0, 7);
  assert.throws(() => checkSignup(shorter, shorter, true, true), /eight/);
  assert.throws(() => checkSignup(credential, shorter, true, true), /match/);
  for (const pair of [
    [false, false],
    [true, false],
    [false, true],
  ])
    assert.throws(() => checkSignup(credential, credential, ...pair), /terms/);
});
test("Age screen fails closed and applies restrictions to teen sessions", () => {
  assert.equal(accessFor("", true), null);
  assert.equal(accessFor("child", true), "blocked");
  assert.equal(accessFor("teen", false), null);
  assert.equal(accessFor("teen", true), "restricted");
  assert.equal(accessFor("adult", false), "standard");
});
test("No optional preferences before permission or after withdrawal or expiration", () => {
  const memory = new Map();
  const storage = {
    getItem: (k) => memory.get(k),
    setItem: (k, v) => memory.set(k, v),
    removeItem: (k) => memory.delete(k),
  };
  saveMode(storage, "Study material");
  assert.equal(memory.size, 0);
  const opt = chooseStorage(true, "Syllabus");
  storage.setItem(STORAGE_KEY, JSON.stringify(opt));
  saveMode(storage, "Study material");
  assert.equal(readChoice(storage).mode, "Study material");
  storage.setItem(
    STORAGE_KEY,
    JSON.stringify(chooseStorage(false, "Study material")),
  );
  saveMode(storage, "Study material");
  assert.deepEqual(Object.keys(readChoice(storage)).sort(), [
    "expires",
    "optional",
  ]);
  assert.equal(readChoice(storage, Date.now() + 181 * 86400000), null);
  assert.equal(memory.size, 0);
});
test("Email and phone addresses are normalized and invalid identifiers rejected", () => {
  assert.equal(identifier(" A@EXAMPLE.TEST ", false), "a@example.test");
  assert.equal(identifier("(202) 555-0133", true), "+12025550133");
  assert.equal(identifier("+44 7700 900001", true), "+447700900001");
  assert.throws(() => identifier("12345", true));
  assert.throws(() => identifier("missing.example", false));
});
for (const phone of [false, true])
  test(
    (phone ? "Phone" : "Email") + " sign-up and login round trip",
    async () => {
      const secret = crypto.randomUUID().slice(0, 8);
      const id = identifier(
        phone ? "202-555-0101" : "test@example.test",
        phone,
      );
      const plan = {
        ...empty,
        acceptance: checkSignup(secret, secret, true, true),
      };
      const profile = await profileKey(id, secret);
      const record = await seal(profile, plan, 0);
      assert.equal(profile.key.extractable, false);
      assert.deepEqual(Object.keys(record).sort(), [
        "nonce",
        "salt",
        "sealed",
        "version",
      ]);
      const login = await profileKey(id, secret, record.salt);
      assert.deepEqual(await unseal(login, record), plan);
      const other = await profileKey(id, crypto.randomUUID(), record.salt);
      await assert.rejects(() => unseal(other, record));
    },
  );
test("Weekly tables distinguish date conflicts, weekly readings and an exam without an exact date", () => {
  const text =
    "Spring 2027\nWeek of | Material Covered\nApril 5, 2027 | Week 1 - Satellites • Read Chapter 1 • Writing Assignment #1 due April 9 at 11:59 PM\nApril 12, 2027 | Week 2 - Orbits • Writing Assignment #1 due April 10\nApril 19, 2027 | Final Exam - Date to be announced.";
  const rows = scan(text, yearFromText(text, 2020));
  assert.equal(rows.filter((v) => v.kind === "Reading").length, 2);
  const report = rows.find((v) => v.kind === "Assignment");
  assert.equal(report.date, "2027-04-09");
  assert.equal(report.time, "23:59");
  assert.equal(report.timing, "conflict");
  assert.equal(rows.find((r) => r.kind === "Exam").timing, "week");
});
const course = {
  id: "c",
  name: "Astronomy",
  color: "#22202d",
  materials: [
    {
      id: "m",
      title: "Notes",
      syllabus: false,
      text: "Orbit: the curved path of an object around another body.",
    },
  ],
};
const entry = {
  id: "d",
  title: "Orbit essay",
  time: "10:30",
  date: "2027-04-22",
  kind: "Assignment",
  course: "c",
  details: "Private instructions",
  done: false,
};
const plan = { ...empty, courses: [course], items: [entry] };
test("Calendar skips unknown dates, respects DST, and omits instructions unless requested", () => {
  const ics = calendar(plan, [
    entry,
    { ...entry, date: "2027-01-12", id: "e" },
    { ...entry, timing: "week" },
    { ...entry, date: "" },
  ]);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(ics, /DTSTART:20270422T143000Z/);
  assert.match(ics, /DTSTART:20270112T153000Z/);
  assert.ok(!ics.includes(entry.details));
  assert.ok(calendar(plan, [entry], false, true).includes(entry.details));
  assert.ok(ics.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
});
test("Guides use class notes, draft starters open in one week and edits survive updates", () => {
  assert.ok(makeGuide(course.materials).cards.length);
  const ready = prepare(plan, empty);
  assert.ok(ready.items[0].starter.includes("Orbit"));
  assert.equal(addDays(entry.date, -7), "2027-04-15");
  const changed = { ...ready, items: [{ ...entry, draft: "My text" }] };
  assert.equal(prepare(changed, ready).items[0].draft, "My text");
});
