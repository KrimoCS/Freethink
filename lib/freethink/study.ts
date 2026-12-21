import type { Course, Deadline, Material, Planner } from "./model";
export type Card = { q: string; a: string; term?: string; from: string };
const clean = (t: string) =>
  t
    .replace(/^(\s*[-+•–*]|\s*\d+[.)]\s+|#+)+\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
const stop = new Set(
  "are what and how the who where this that there for will was with then have from than one discuss write essay reflection your assignment explain when into their using which about answer question draft paper research chapter read should must project".split(
    " ",
  ),
);
const words = (s: string) =>
  s
    .toLowerCase()
    .match(/[\p{L}\p{N}]{3,}/gu)
    ?.filter((w) => !stop.has(w)) || [];
const sentence = (s: string) => s.replace(/[\s.:;]+$/, "") + ".";
const cap = (s: string) => s[0]?.toUpperCase() + s.slice(1);
function syllabusOnly(line: string) {
  return /\d{1,2}[/-]\d{1,2}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\.?\s+\d+|20\d\d[-/]\d{1,2}|office hours|attendance|grading|late policy|accessible|instructor|@|credits|syllabus|academic integrity|deadline|[0-9]+% of|due at|textbook/i.test(
    line,
  );
}
export function makeGuide(materials: Material[]) {
  const points: { text: string; from: string }[] = [],
    cards: Card[] = [],
    seen = new Set<string>(),
    topics: string[] = [];
  const sources = materials.slice().sort((a, b) => +a.syllabus - +b.syllabus);
  for (const mat of sources) {
    if (
      mat.syllabus &&
      sources.some((s) => !s.syllabus) &&
      /\bWeek 1\b/i.test(mat.text) &&
      /\bgrading\b/i.test(mat.title)
    )
      continue;
    const lines = mat.text
      .split(/\n|(?<=[.?!])\s+(?=[A-Z0-9])/)
      .map(clean)
      .filter((s) => s.length > 1 && (!mat.syllabus || !syllabusOnly(s)));
    for (let i = 0; i < lines.length; i++) {
      const text = lines[i];
      const key = text.toLowerCase().replace(/\W/g, "");
      if (mat.syllabus && /^[A-Z]{2,7}[- ]?\d{3,4}[A-Z]?\b/.test(text))
        continue;
      if (seen.has(key) || !key) continue;
      seen.add(key);
      const from = mat.title;
      if (text.endsWith("?") && lines[i + 1] && !lines[i + 1].endsWith("?")) {
        const a = lines[++i].replace(/^A(?:nswer)?[:.)]\s*/i, "");
        cards.push({ q: text.replace(/^Q(?:uestion)?[:.)]\s*/i, ""), a, from });
        points.push({ text: text + " " + a, from });
        continue;
      }
      const def = text.match(
        /^(.{1,68}?)\s*(?:\s+((?:is defined as|refers to|are|is|means|describes|measures|equals|represents|occurs when|stands for|involves))\s+|\s+[-–—]\s+|([:=])\s*)(.{2,})$/i,
      );
      if (
        def &&
        def[1].split(/\s+/).length <= 9 &&
        !/^(?:there|this|that|what|how|when|it|these)\b/i.test(def[1])
      ) {
        const term = def[1].trim(),
          detail = def[4].trim();
        const formula = def[3] === "=" || def[2]?.toLowerCase() === "equals";
        const q = formula
          ? "How do you calculate " + term + "?"
          : def[2]?.toLowerCase() === "measures"
            ? "What does " + term + " measure?"
            : "Explain " + term.replace(/[?.]$/, "") + " in your own words.";
        const a = formula
          ? term + " = " + detail
          : def[2] && !/^(is|are|means|refers to|is defined as)$/i.test(def[2])
            ? text
            : detail;
        cards.push({ q, a: cap(a), term, from });
        points.push({ text, from });
        continue;
      }
      if (text.length < 48 && !/[.?!]/.test(text)) {
        topics.push(text.replace(/:$/, ""));
        continue;
      }
      if (text.length < 8) continue;
      points.push({ text, from });
      const best = words(text).sort((a, b) => b.length - a.length)[0];
      const gap = best && text.match(new RegExp("\\b" + best + "\\b", "i"));
      if (gap && text.length < 420)
        cards.push({
          q: "Fill in the blank\n" + text.replace(gap[0], "_____"),
          a: text,
          from,
        });
    }
  }
  return { points, cards, topics };
}
function paragraph(s: string) {
  const definition = s.match(/^([^:]{2,40}):\s*(.+)/);
  return definition
    ? sentence(definition[1] + " refers to " + definition[2])
    : sentence(s);
}
export function starter(
  item: Deadline,
  course: Course,
  guide = makeGuide(course.materials),
) {
  if (course.outlinesOnly) {
    return [
      item.title,
      "Planning notes",
      item.details || "Check the assignment prompt and grading criteria.",
      "My response to the prompt\n[Write your own central claim.]",
      "Evidence to use\n[List specific examples, readings or observations and where to find them.]",
      "My reasoning\n[Explain how each example supports the claim. Consider one alternative interpretation.]",
      "Review after writing\nDid I answer each part of the prompt? Did I verify the sources, wording and required file format?",
    ].join("\n\n");
  }
  const context = item.title + " " + item.details;
  const query = words(context),
    match = (text: string) =>
      words(text).filter((t) =>
        query.some(
          (q) => t === q || (t.length > 5 && q.startsWith(t.slice(0, 5))),
        ),
      ).length;
  const ranked = guide.points
    .map((point) => ({ ...point, score: match(point.text) }))
    .filter(
      (p) =>
        p.score > 0 &&
        p.text.length < 530 &&
        !context.includes(p.text) &&
        !/\b(?:submit|write|explain|read|consider|address|analyze)\b/i.test(
          p.text,
        ),
    )
    .sort((a, b) => b.score - a.score);
  const prompt = item.details
    .split("\n")[0]
    ?.replace(/^(?:prompt|instructions)\s*:\s*/i, "")
    .replace(/[.!?]+$/, "");
  const topic =
    prompt?.replace(
      /^(?:please )?(?:discuss|explore|explain|describe|analyze|consider|reflect on|compare|examine|address|write about)\s+/i,
      "",
    ) ||
    item.title.replace(
      /\s+(?:reflection|essay|paper|report|assignment|presentation)$/i,
      "",
    );
  const subject = topic.length > 180 ? item.title : topic;
  const lead = subject.replace(/^([A-Z])(?=[a-z])/, (a) => a.toLowerCase());
  const [a, b, c] = ranked.slice(0, 3).map((p) => paragraph(p.text));
  const first =
    a ||
    "The starting point is [define a central idea from " + course.name + "].";
  const detail =
    b || "[Add a specific example from class and identify the source.]";
  const finish =
    c ||
    "[Explain how this example supports or challenges your central claim.]";
  let paragraphs: string[];
  if (
    /\b(problem set|worksheet|problems|calculate|solve|pset|calculations)\b/i.test(
      context,
    )
  ) {
    paragraphs = [
      "Problem 1\n" + (prompt || item.title),
      "The quantity I need to find is [unknown and units]. The information I can use is [given values].",
      a || "The relationship between these quantities is [equation or rule].",
      "Substitution\n[Insert the given values and show each step.]",
      "Result\n[Answer with units]. I can check this by [substitute back or estimate].",
    ];
  } else if (/\b(lab|experiment|field report)\b/i.test(item.title)) {
    paragraphs = [
      "Research question\nWhat does the evidence show about " + lead + "?",
      "Hypothesis\n" +
        first +
        " I predict that [change in the independent variable] will cause [measurable response].",
      "Method\nI will compare [conditions] while keeping [controlled variables] constant. I will record [measurement and units] for each trial.",
      "Results\n[Insert the actual observations, calculations and uncertainty.]",
      "Discussion\n" +
        detail +
        " The observed pattern [supports or challenges] the prediction because [explanation].",
    ];
  } else if (/\b(slides|presentation|pitch)\b/i.test(item.title)) {
    paragraphs = [
      "Opening\nToday I want to explore " +
        lead +
        ". To see why it matters, consider [short real-world example].",
      "The central idea\n" + first,
      "Evidence\n" +
        detail +
        "\n[Show a chart, quotation or image with its source.]",
      "What the evidence tells us\n" + finish,
      "Closing\nThe main point I want you to take away is [one clear conclusion].",
    ];
  } else if (
    /\b(reflect\w*|journal|discussion|post|response)\b/i.test(context)
  ) {
    paragraphs = [
      "The question of " +
        lead +
        " made me think about the difference between [my initial assumption] and [what I understand now]. " +
        first,
      "One example helps me make sense of that distinction. " +
        detail +
        " In this situation, [describe how the concept affects a particular person or decision].",
      finish +
        " What I still want to understand is [a question that came up as I worked through the example].",
    ];
  } else {
    paragraphs = [
      "To understand " +
        lead +
        ", it helps to start with a concrete example. " +
        first +
        " I argue that [answer the prompt directly] because [main reason].",
      "The clearest evidence comes from [specific reading, observation or data]. " +
        detail +
        " This matters because [connect the evidence to the claim].",
      "A different interpretation is that [state the strongest alternative]. " +
        finish +
        " The distinction depends on [identify the key factor].",
      "Taken together, these examples suggest [restate the argument in light of the evidence]. The practical implication is [explain who is affected and how].",
    ];
  }
  const refs = Array.from(new Set(ranked.slice(0, 3).map((r) => r.from)));
  return [
    item.title,
    ...paragraphs,
    ...(refs.length ? ["Class notes to check\n" + refs.join("\n")] : []),
  ].join("\n\n");
}
// Prepare drafts on import and on relevant edits. The planner releases them by calendar date.
export function prepare(plan: Planner, prev: Planner): Planner {
  const cached = new Map<string, ReturnType<typeof makeGuide>>();
  const oldById = new Map(prev.items.map((d) => [d.id, d]));
  return {
    ...plan,
    items: plan.items.map((d) => {
      if (d.kind !== "Assignment" || d.draft !== undefined || d.done) return d;
      const course = plan.courses.find((c) => c.id === d.course)!;
      const old = oldById.get(d.id);
      if (
        d.starter &&
        old &&
        old.title === d.title &&
        old.details === d.details &&
        old.course === d.course &&
        prev.courses.includes(course)
      )
        return d;
      if (!cached.has(d.course))
        cached.set(d.course, makeGuide(course.materials));
      return { ...d, starter: starter(d, course, cached.get(d.course)) };
    }),
  };
}
