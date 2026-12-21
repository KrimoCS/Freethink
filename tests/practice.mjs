import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGuide } from "../lib/freethink/study.ts";
import {
  exactMatch,
  focusQuestions,
  questionsFor,
} from "../lib/freethink/practice.ts";

function cardsFor(text) {
  return makeGuide([{ id: "notes", title: "Lecture 1", text, syllabus: false }]).cards;
}

test("Practice preserves questions, definitions, formulas and their source", () => {
  const cards = cardsFor([
    "Question: What is aperture?",
    "Answer: The opening in a lens.",
    "Exposure: the amount of light captured.",
    "Speed = distance / time",
  ].join("\n"));
  const bank = questionsFor(cards);
  assert.equal(bank.length, 3);
  assert.deepEqual(bank.map((q) => q.topic), ["Aperture", "Exposure", "Speed"]);
  for (const [i, { prompt, answer, evidence, from }] of bank.entries()) {
    assert.equal(prompt, cards[i].q);
    assert.equal(answer, cards[i].a);
    assert.equal(evidence, cards[i].a);
    assert.equal(from, "Lecture 1");
  }
});

test("Cloze answers are only the missing word, with full evidence and no giveaway", () => {
  const sentence = "Reflections echo in the lake, and reflections fade.";
  const [item] = questionsFor(cardsFor(sentence));
  assert.equal(item.answer, "Reflections");
  assert.equal(item.evidence, sentence);
  assert.equal(item.prompt, "Fill in the blank\n_____ echo in the lake, and _____ fade.");
  const [last] = questionsFor(cardsFor("Glass produces reflections."));
  assert.equal(last.answer, "reflections");
  assert.equal(last.topic, "Reflections");
});

test("Empty, duplicate and invalid fill-in prompts stay out of the bank", () => {
  const sample = cardsFor("What is pi?\n3.14");
  const bank = questionsFor([
    ...sample, ...sample,
    ...cardsFor("Photosynthesis."),
    { q: "", a: "Unknown", from: "Lecture 1" },
    { q: "Why?", a: " ", from: "Lecture 1" },
    { q: "Fill in the blank\nA _____ day", a: "Different sentence", from: "Notes" },
    { q: "Fill in the blank\nA re_____ion", a: "A reflection", from: "Notes" },
  ]);
  assert.equal(bank.length, 1);
  assert.equal(bank[0].answer, "3.14");
});

test("Focused rounds cover chosen topics before repeats and never change the bank", () => {
  const bank = questionsFor(cardsFor([
    "What is aperture?", "A lens opening.",
    "Aperture: an opening that admits light.",
    "What is ISO?", "A sensitivity setting.",
    "Exposure: the amount of light captured.",
    "Shutter: a device that lets light in.",
    "Refraction: the bending of a light ray.",
    "Focus: the point of greatest sharpness.",
  ].join("\n")));
  const original = structuredClone(bank);
  const selected = ["Aperture", "ISO"];
  const round = focusQuestions(bank, selected);
  assert.equal(round.length, 3);
  assert.deepEqual(new Set(round.slice(0, 2).map((q) => q.topic)), new Set(selected));
  assert.equal(round[2].topic, "Aperture");
  assert.equal(new Set(round).size, round.length);
  assert.equal(focusQuestions(bank, []).length, 5);
  assert.equal(focusQuestions(bank, selected, 1).length, 1);
  assert.equal(focusQuestions(bank, [], 0).length, 0);
  assert.deepEqual(focusQuestions(bank, ["Missing"]), []);
  assert.deepEqual(focusQuestions([], []), []);
  assert.deepEqual(bank, original);
});

test("Exact checks accept surface differences but preserve negation and math", () => {
  assert.ok(exactMatch("  a lens   opening ", "A lens opening."));
  assert.ok(exactMatch("Speed=distance/time", "Speed = distance / time"));
  assert.ok(exactMatch("−4", "-4"));
  assert.ok(!exactMatch("-4", "4"));
  assert.ok(!exactMatch("x = a + b", "x = a - b"));
  assert.ok(!exactMatch("m = 2", "M = 2"));
  assert.ok(!exactMatch("x - y", "X - y"));
  assert.ok(!exactMatch("3.14", "314"));
  assert.ok(!exactMatch("It does bend", "It does not bend."));
  assert.ok(!exactMatch("", ""));
});
