import type { Card } from "./study";

export type Question = {
  prompt: string;
  answer: string;
  from: string;
  topic: string;
  evidence: string;
};

function normalize(text: string) {
  return text.normalize().trim().replace(/\s+/g, " ").replace(/\.$/, "");
}

// A match is a shortcut. Leave paraphrases and alternate formulas to the learner.
export function exactMatch(value: string, answer: string) {
  const expected = normalize(answer);
  const given = normalize(value);
  if (!expected || !given) return false;
  if (/[=+*/^×÷−-]/u.test(expected + given)) {
    const math = (s: string) =>
      s.replace(/−/g, "-").replace(/\s*([=+*/^×÷-])\s*/g, "$1");
    return math(expected) === math(given);
  }
  return given.toLowerCase() === expected.toLowerCase();
}

function subject(card: Card) {
  if (card.term) return card.term;
  const phrase = card.q
    .replace(/^(what|who|where|when|why|how) (is|are|was|were|do|does|did|can) (an? |the )?/i, "")
    .replace(/\?$/, "")
    .trim();
  return phrase && phrase.length <= 48 && !/^(it|this|that|they)$/i.test(phrase)
    ? phrase
    : card.from;
}

export function questionsFor(cards: Card[]): Question[] {
  const questions: Question[] = [];
  const seen = new Set<string>();
  const fill = "Fill in the blank\n";
  for (const card of cards) {
    let prompt = card.q.trim();
    let answer = card.a.trim();
    if (!prompt || !answer) continue;
    const evidence = answer;
    let topic = subject(card);
    if (prompt.startsWith(fill)) {
      const parts = prompt.slice(fill.length).split("_____");
      const [before, after] = parts;
      if (parts.length !== 2 || !evidence.startsWith(before) || !evidence.endsWith(after))
        continue;
      answer = evidence.slice(before.length, evidence.length - after.length);
      if (!/^[\p{L}\p{M}\p{N}]+$/u.test(answer)) continue;
      topic = answer;
      // Also hide repeated occurrences of the same word elsewhere in the sentence.
      const masked = evidence.replace(/[\p{L}\p{M}\p{N}]+/gu, (word) =>
        word.toLowerCase() === answer.toLowerCase() ? "_____" : word,
      );
      if (!masked.includes("_____") || !/[\p{L}\p{N}]/u.test(masked)) continue;
      prompt = fill + masked;
    }
    const key = JSON.stringify([normalize(prompt).toLowerCase(), normalize(answer)]);
    if (seen.has(key)) continue;
    seen.add(key);
    topic = topic.charAt(0).toUpperCase() + topic.slice(1);
    questions.push({ prompt, answer, from: card.from, topic, evidence });
  }
  return questions;
}

function shuffled<T>(list: T[]) {
  const result = list.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function focusQuestions(
  bank: Question[],
  topics: string[],
  limit = Math.max(5, Math.min(topics.length, 10)),
) {
  const selected = new Set(topics);
  const groups = new Map<string, Question[]>();
  for (const question of bank) {
    if (selected.size && !selected.has(question.topic)) continue;
    const group = groups.get(question.topic) ?? [];
    group.push(question);
    groups.set(question.topic, group);
  }
  // Visit each chosen topic once before taking another question from any topic.
  let queues = shuffled(Array.from(groups.values(), shuffled));
  const round: Question[] = [];
  while (queues.length && round.length < limit) {
    for (const queue of queues) {
      if (round.length >= limit) break;
      round.push(queue.pop()!);
    }
    queues = queues.filter((queue) => queue.length);
  }
  return round;
}
