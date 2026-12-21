"use client";
import { useMemo, useRef, useState } from "react";
import { FileText, PenLine, Trash2, Printer, Plus } from "lucide-react";
import {
  type Course,
  type Material,
  type Deadline,
  dateLabel,
} from "../lib/freethink/model";
import { type Card, makeGuide } from "../lib/freethink/study";
import { Progress } from "./progress";
import { Practice } from "./practice";
import { Blank, Dot } from "./ui";
function Flashcards({ list }: { list: Card[] }) {
  const [i, set] = useState(0),
    [reveal, flip] = useState(false);
  const n = i % list.length,
    card = list[n];
  function step(d: number) {
    flip(false);
    set((n + d + list.length) % list.length);
  }
  return (
    <div className="deck">
      <div className="between">
        <span>
          {n + 1} of {list.length}
        </span>
        <span>{reveal ? "Answer" : "Question"}</span>
      </div>
      <Progress value={n + 1} total={list.length} label="Flashcard position" />
      <button
        className="flash"
        onClick={() => flip(!reveal)}
        aria-live="polite"
      >
        <b key={n + String(reveal)}>{reveal ? card.a : card.q}</b>
        <small>{reveal ? "Show question" : "Reveal answer"}</small>
      </button>
      <div className="between">
        <button className="pill" onClick={() => step(-1)}>
          Previous
        </button>
        <button className="dark pill" onClick={() => step(1)}>
          Next card
        </button>
      </div>
    </div>
  );
}
export function Guide({
  course,
  items,
  add,
  edit,
  remove,
}: {
  course: Course;
  items: Deadline[];
  add: () => void;
  edit: (m: Material) => void;
  remove: (m: Material) => Promise<void>;
}) {
  const [source, set] = useState(""),
    [deleting, ask] = useState("");
  const selected = course.materials.find((m) => m.id === source);
  const guide = useMemo(
    () => makeGuide(selected ? [selected] : course.materials),
    [course, selected],
  );
  const { points, cards, topics } = guide;
  const [activeTab, tab] = useState<string | null>(null);
  const show = activeTab ?? (cards.length ? "Practice" : "Guide");
  const practiceTab = useRef<HTMLButtonElement>(null);
  const terms = cards.filter((c) => c.term);
  const other = points.filter(
    (p) => !terms.some((t) => p.text.startsWith(t.term!)),
  );
  const assess = items.filter(
    (t) => !t.done && (t.kind === "Quiz" || t.kind === "Exam"),
  );
  const fallback = items
    .filter((t) => t.details.trim())
    .map((t) => ({ q: t.title, a: t.details, from: course.name }));
  const deck = cards.length ? cards : fallback;
  return (
    <div className="guide">
      <div className="between wrap">
        <h2>
          <Dot color={course.color} />
          {course.name}
        </h2>
        <div className="actions noPrint">
          <button
            className="icon"
            aria-label="Print guide or save PDF"
            title="Print or save as PDF"
            onClick={() => {
              tab("Guide");
              requestAnimationFrame(() => window.print());
            }}
          >
            <Printer />
          </button>
          <button className="pill" onClick={add}>
            <Plus />
            Add material
          </button>
        </div>
      </div>
      <div className="sheet">
        <div className="between wrap noPrint">
          <div className="tabs studyTabs" role="group" aria-label="Study tools">
            {["Practice", "Guide", "Flashcards", "Materials"].map((t) => (
              <button
                key={t}
                ref={t === "Practice" ? practiceTab : undefined}
                aria-pressed={show === t}
                className={show === t ? "active" : ""}
                onClick={() => tab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          {show !== "Materials" && course.materials.length > 1 && (
            <select
              aria-label="Source material"
              className="compact"
              value={selected?.id || ""}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">All material</option>
              {course.materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          )}
        </div>
        <div hidden={show !== "Practice"} className="noPrint">
          <Practice key={selected?.id || "all"} cards={cards} add={add} />
        </div>
        {show === "Practice" ? null : show === "Materials" ? (
          course.materials.length ? (
            course.materials.map((m) => (
              <div key={m.id} className="entry">
                <FileText />
                <div className="grow">
                  <h3>{m.title}</h3>
                  <p className="sub">{m.text.split(/\s+/).length} words</p>
                </div>
                {deleting === m.id ? (
                  <>
                    <button className="pill" onClick={() => ask("")}>
                      Keep
                    </button>
                    <button
                      className="pill danger"
                      onClick={async () => {
                        await remove(m);
                        if (source === m.id) set("");
                        ask("");
                      }}
                    >
                      Delete
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="icon"
                      aria-label={"Edit " + m.title}
                      onClick={() => edit(m)}
                    >
                      <PenLine />
                    </button>
                    <button
                      className="icon dangerIcon"
                      aria-label={"Delete " + m.title}
                      onClick={() => ask(m.id)}
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
              </div>
            ))
          ) : (
            <Blank
              title="Add your first source"
              desc="Paste class notes or upload a document."
              label="Add material"
              action={add}
            />
          )
        ) : show === "Flashcards" ? (
          deck.length ? (
            <Flashcards key={source + deck.length} list={deck} />
          ) : (
            <Blank
              title="Add detail to make flashcards"
              desc="Try notes with definitions, formulas or questions and answers."
              label="Add material"
              action={add}
            />
          )
        ) : (
          <article>
            {!!assess.length && (
              <section>
                <h3>Exams and quizzes</h3>
                {assess.map((d) => (
                  <p key={d.id}>
                    {d.title} · {dateLabel(d)}
                    {d.details ? " — " + d.details : ""}
                  </p>
                ))}
              </section>
            )}
            {!!topics.length && (
              <section>
                <h3>Topics to review</h3>
                <ul>
                  {topics.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </section>
            )}
            {!!terms.length && (
              <section>
                <h3>Key terms and formulas</h3>
                <dl>
                  {terms.map((c, i) => (
                    <div key={i}>
                      <dt>
                        <mark>{c.term}</mark>
                      </dt>
                      <dd>{c.a}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {!!other.length && (
              <section>
                <h3>Key points</h3>
                <ul>
                  {other.map((p, i) => (
                    <li key={i}>{p.text}</li>
                  ))}
                </ul>
              </section>
            )}
            {!points.length && (
              <div className="hint">
                Add lecture notes, readings or slides to turn these topics into
                key points and questions.{" "}
                <button onClick={add}>Add material</button>
              </div>
            )}
            {!!deck.length && (
              <section>
                <div className="between wrap">
                  <h3>Test yourself</h3>
                  {!!cards.length && (
                    <button
                      className="pill noPrint"
                      onClick={() => {
                        tab("Practice");
                        practiceTab.current?.focus();
                      }}
                    >
                      Practice questions
                    </button>
                  )}
                </div>
                {deck.slice(0, 12).map((c, i) => (
                  <details key={i}>
                    <summary>{c.q}</summary>
                    <p>{c.a}</p>
                    <small>{c.from}</small>
                  </details>
                ))}
              </section>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
