import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Aperture,
  CalendarDays,
  Check,
  FileText,
  Layers,
  MousePointer2,
  Pause,
  Repeat2,
  RotateCw,
  ScanLine,
} from "lucide-react";
import { scan } from "../lib/freethink/scan";
import { makeGuide } from "../lib/freethink/study";
import { showDate } from "../lib/freethink/model";
import "./demo.css";

// Only these examples go through the scanner. Nothing enters the planner.
const course = "Intro to Photography";
const schedule = [
  "Sep 8 — Aperture worksheet",
  "Sep 15 — Portrait project",
  "Sep 22 — Midterm exam",
];
const dates = scan([course, "Fall 2027", ...schedule].join("\n"), 2027);
const [card] = makeGuide([{
  id: "sample",
  title: "Exposure notes",
  text: "What is aperture?\nThe opening in a lens that controls how much light enters the camera.",
  syllabus: false,
}]).cards;
const chapters = [
  { name: "Syllabus", Icon: FileText },
  { name: "Deadlines", Icon: CalendarDays },
  { name: "Flashcards", Icon: Layers },
];
// Each scene has an action followed by a moment to read the result.
const delays = [2700, 1900, 2600, 2100, 2900, 3500];

function Pointer() {
  return (
    <span className="demoPointer" aria-hidden="true">
      <MousePointer2 />
    </span>
  );
}

export function Demo() {
  const stage = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [frame, setFrame] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [manual, setManual] = useState(false);
  const chapter = Math.floor(frame / 2);
  const running = visible && !paused && !keyboard;
  const duration = manual ? 6500 : delays[frame];

  useEffect(() => {
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.intersectionRatio >= 0.25;
        sync();
      },
      { threshold: 0.25 },
    );
    observer.observe(stage.current!);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // Drive the loop from the progress line, so pausing also holds its exact position.
  function advance() {
    if (frame === 2 && !done.length) setDone([dates[0].title]);
    if (frame === delays.length - 1) setDone([]);
    setManual(false);
    setFrame((frame + 1) % delays.length);
  }

  function jump(next: number) {
    setManual(true);
    setFrame(next);
  }

  return (
    <section
      aria-label="How Freethink works"
      className="demo"
      data-running={running}
      data-manual={manual}
      style={{
        "--beat": duration + "ms",
        "--start": frame % 2 ? 0.55 : 0,
        "--finish": frame % 2 ? 1 : 0.55,
      } as CSSProperties}
      onFocus={(e) => setKeyboard(e.target.matches(":focus-visible"))}
      onBlur={() => setKeyboard(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setPaused(true);
      }}
    >
      <div className="demoChrome">
        <span className="demoDots" aria-hidden="true">
          <i /><i /><i />
        </span>
        <div className="demoSteps" role="group" aria-label="Preview steps">
          {chapters.map(({ name, Icon }, index) => (
            <button
              type="button"
              key={name}
              aria-pressed={chapter === index}
              onClick={() => jump(index * 2)}
            >
              <Icon aria-hidden="true" /> {name}
              {chapter === index && (
                <span className="demoLine" aria-hidden="true">
                  <i key={frame + ":" + manual} onAnimationEnd={advance} />
                </span>
              )}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="demoPause"
          aria-label={paused ? "Resume automatic preview" : "Pause automatic preview"}
          title={paused ? "Resume automatic preview" : "Pause automatic preview"}
          onClick={() => {
            setKeyboard(false);
            setPaused(!paused);
          }}
        >
          {paused ? <Repeat2 /> : <Pause />}
        </button>
      </div>
      <div className="demoStage" ref={stage} aria-live={running ? "off" : "polite"}>
        <div className="demoPage" key={chapter}>
          {chapter === 0 && (
            <>
              <div className="demoHeading">
                <span className="demoFile"><FileText /></span>
                <div>
                  <strong>{course}</strong>
                  <small>Sample syllabus · Fall 2027</small>
                </div>
                <button
                  type="button"
                  className="pill dark demoScan"
                  aria-label="Scan sample syllabus"
                  onClick={(event) => {
                    jump(2);
                    if (event.detail === 0)
                      requestAnimationFrame(() => stage.current?.querySelector("button")?.focus());
                  }}
                >
                  {frame === 0 ? <><ScanLine /> Scan</> : <><Check /> {dates.length} dates</>}
                  {frame === 0 && <Pointer />}
                </button>
              </div>
              <div className="demoPaper" data-scanned={frame === 1}>
                {schedule.map((line) => {
                  const [date, task] = line.split(" — ");
                  return (
                    <div key={line}>
                      <mark>{date}</mark>
                      <span>{task}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          {chapter === 1 && (
            <>
              <div className="demoHeading">
                <span className="demoFile"><Aperture /></span>
                <div>
                  <strong>{course}</strong>
                  <small>Sample deadlines</small>
                </div>
                <span className="demoCount">{done.length} of {dates.length} complete</span>
              </div>
              <div className="demoTrack" aria-hidden="true">
                <div style={{ width: (100 * done.length) / dates.length + "%" }} />
              </div>
              {dates.map(({ title, date }, i) => {
                const checked = done.includes(title);
                return (
                  <button
                    type="button"
                    key={title}
                    className="demoTask"
                    aria-pressed={checked}
                    onClick={() => {
                      jump(3);
                      setDone(checked ? done.filter((t) => t !== title) : [...done, title]);
                    }}
                  >
                    <span className="demoTick">{checked && <Check aria-hidden="true" />}</span>
                    <strong>{title}</strong>
                    <time dateTime={date}>{showDate(date, false)}</time>
                    {i === 0 && frame === 2 && !done.length && <Pointer />}
                  </button>
                );
              })}
            </>
          )}
          {chapter === 2 && (
            <button
              type="button"
              className="demoCard"
              onClick={() => jump(frame === 5 ? 4 : 5)}
            >
              <small><Layers /> {card.from} · {frame === 5 ? "Answer" : "Question"}</small>
              <strong key={frame}>{frame === 5 ? card.a : card.q}</strong>
              <span className="demoFlip">
                <RotateCw /> {frame === 5 ? "Show question" : "Reveal answer"}
                {frame === 4 && <Pointer />}
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
