import { useMemo, useRef, useState } from "react";
import {
  Aperture,
  ArrowRight,
  Check,
  CircleCheck,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import { makeGuide, type Card } from "../lib/freethink/study";
import {
  exactMatch,
  focusQuestions,
  questionsFor,
  type Question,
} from "../lib/freethink/practice";
import { Progress } from "./progress";
import { Blank } from "./ui";
import "./practice.css";

const sample = makeGuide([{
  id: "photography-example",
  title: "Intro to Photography · Sample notes",
  syllabus: false,
  text: [
    "Aperture is the opening in a lens that controls how much light enters the camera.",
    "Shutter speed is the length of time the camera exposes the sensor to light.",
    "Depth of field is the range of distances that appear sharp in a photograph.",
    "White balance is an adjustment that makes neutral colors appear neutral under different lighting.",
    "Contrast is the difference between the light and dark areas of a photograph.",
  ].join("\n"),
}]).cards;

export function SamplePractice({ add }: { add: () => void }) {
  return (
    <div className="sheet practiceSample">
      <div className="sampleCourse">
        <Aperture aria-hidden="true" />
        <span>Intro to Photography</span>
        <small>Sample class</small>
      </div>
      <Practice cards={sample} add={add} />
    </div>
  );
}

type Round = {
  bank: Question[];
  list: Question[];
  index: number;
  review: Question[];
};

export function Practice({ cards, add }: { cards: Card[]; add: () => void }) {
  const bank = useMemo(() => questionsFor(cards), [cards]);
  const topics = useMemo(() => [...new Set(bank.map((q) => q.topic))], [bank]);
  const [selected, select] = useState<string[]>([]);
  const [search, filter] = useState("");
  const [session, setSession] = useState<Round | null>(null);
  const [answer, write] = useState("");
  const [feedback, setFeedback] = useState<"answer" | "unsure" | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  // An edit or a source change must never leave questions from old material on screen.
  const round = session?.bank === bank ? session : null;
  const question = round?.list[round.index];
  const missingWord = question?.evidence !== question?.answer;
  const focus = selected.filter((topic) => topics.includes(topic));
  const available = focus.length
    ? bank.filter((q) => focus.includes(q.topic)).length
    : bank.length;
  const length = Math.min(available, 5);
  const unsure = feedback === "unsure";
  const matched = !!question && feedback === "answer" && exactMatch(answer, question.answer);

  function focusHeading() {
    requestAnimationFrame(() => panel.current?.querySelector("h3")?.focus());
  }
  function change(next: Round | null) {
    write("");
    setFeedback(null);
    setSession(next);
    filter("");
    focusHeading();
  }
  function start(list = focusQuestions(bank, focus, length)) {
    change({ bank, list, index: 0, review: [] });
  }
  function reveal(mode: "answer" | "unsure") {
    setFeedback(mode);
    focusHeading();
  }
  function next(retry: boolean) {
    if (!round || !question) return;
    change({
      ...round,
      index: round.index + 1,
      review: retry ? [...round.review, question] : round.review,
    });
  }

  if (!bank.length)
    return (
      <Blank
        title="Add a little more detail"
        desc="Include a definition, a formula or a question with its answer so Freethink can quiz you on it."
        label="Add material"
        action={add}
      />
    );

  const matches = topics.filter((topic) =>
    topic.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const last = round && round.index + 1 === round.list.length;
  return (
    <div className="practice" ref={panel}>
      {!round ? (
        <div className="practiceStart">
          <h3 tabIndex={-1}>Which topics do you need the most help with?</h3>
          <p>Pick up to five, or mix questions from all your topics.</p>
          {topics.length > 12 && (
            <input
              type="search"
              aria-label="Find a topic"
              placeholder="Find a topic"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          )}
          <div className="practiceTopics" role="group" aria-label="Topics to practice">
            <button
              className="pill"
              aria-pressed={!focus.length}
              onClick={() => { select([]); filter(""); }}
            >
              <Shuffle /> Mix everything
            </button>
            {matches.map((topic) => {
              const active = focus.includes(topic);
              return (
                <button
                  className="pill"
                  key={topic}
                  aria-pressed={active}
                  disabled={focus.length >= 5 && !active}
                  onClick={() => select(active
                    ? focus.filter((t) => t !== topic)
                    : [...focus, topic])}
                >
                  {active && <Check />} {topic}
                </button>
              );
            })}
          </div>
          {!matches.length && <p role="status">No matching topics in this material.</p>}
          <button className="dark pill" onClick={() => start()}>
            Start practice <ArrowRight />
          </button>
          <small aria-live="polite">
            {length} {length === 1 ? "question" : "questions"}
            {focus.length ? " · " + focus.length + " selected" : " · All topics"}
          </small>
        </div>
      ) : question ? (
        <>
          <div className="practiceTop">
            <span>Question {round.index + 1} of {round.list.length}</span>
            <button className="text-button" onClick={() => change(null)}>Change topics</button>
          </div>
          <Progress value={round.index + 1} total={round.list.length} label="Question position" />
          {!feedback ? (
            <form onSubmit={(event) => {
              event.preventDefault();
              if (answer.trim()) reveal("answer");
            }}>
              <h3 id="practice-prompt" tabIndex={-1}>{question.prompt}</h3>
              <textarea
                aria-labelledby="practice-prompt"
                placeholder={missingWord ? "Type the missing word…" : "Write your answer…"}
                rows={3}
                value={answer}
                onChange={(event) => write(event.target.value)}
              />
              <div className="practiceActions">
                <button type="button" className="pill" onClick={() => reveal("unsure")}>
                  I’m not sure
                </button>
                <button className="dark pill" disabled={!answer.trim()}>Check answer</button>
              </div>
            </form>
          ) : (
            <div className="practiceFeedback">
              <h3 tabIndex={-1}>
                {matched ? "That matches your notes." : unsure
                  ? "Let’s review this one."
                  : "How does your answer compare?"}
              </h3>
              <p>{question.prompt}</p>
              {answer.trim() && !matched && (
                <div className="practiceResponse">
                  <small>Your answer</small>
                  <div>{answer}</div>
                </div>
              )}
              <div className="practiceSource">
                <small>From {question.from}</small>
                <strong>{question.answer}</strong>
                {missingWord && <p>{question.evidence}</p>}
              </div>
              {!unsure && !matched && (
                <p>{missingWord
                  ? "Does your word fit the original sentence?"
                  : "Did you cover the main idea in your own words?"}</p>
              )}
              <div className="practiceActions">
                {!unsure && (
                  <button className="pill" onClick={() => next(true)}>Review again</button>
                )}
                <button className="dark pill" onClick={() => next(unsure)}>
                  {unsure ? "Save for review" : !matched ? "I got it" : last ? "See results" : "Next question"}
                  <ArrowRight />
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="practiceStart">
          <CircleCheck className="practiceFinish" />
          <h3 tabIndex={-1}>Round complete</h3>
          <p>You felt confident on {round.list.length - round.review.length} of {round.list.length}.</p>
          {!!round.review.length && (
            <p className="reviewList">To revisit · {[...new Set(round.review.map((q) => q.topic))].join(", ")}</p>
          )}
          <div className="practiceActions">
            <button className="pill" onClick={() => change(null)}>Choose topics</button>
            <button className="dark pill" onClick={() => start(round.review.length ? round.review : undefined)}>
              <RotateCcw /> {round.review.length ? "Retry " + round.review.length : "Another round"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
