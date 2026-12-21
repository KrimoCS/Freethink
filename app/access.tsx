"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ShieldCheck, Pause, Play } from "lucide-react";
import {
  ACCESS_KEY,
  accessFor,
  type AccessMode,
  type AgeBand,
  STORAGE_KEY,
} from "../lib/freethink/consent";
import { Sky } from "./ui";
import { Demo } from "./demo";
import { Policies } from "./policies";

const noop = () => {};
export function Access({
  children,
}: {
  children: (limited: boolean) => ReactNode;
}) {
  const [mode, set] = useState<AccessMode | null>(null),
    [band, range] = useState<AgeBand>(""),
    [guardian, approve] = useState(false);
  const [paused, pause] = useState(false),
    [message, show] = useState("");
  useEffect(() => {
    pause(matchMedia("(prefers-reduced-motion: reduce)").matches);
    try {
      const saved = sessionStorage.getItem(ACCESS_KEY);
      if (saved === "standard" || saved === "restricted" || saved === "blocked")
        set(saved);
      if (saved === "erased") {
        sessionStorage.removeItem(ACCESS_KEY);
        show("Your Freethink data was deleted.");
      }
    } catch {}
  }, []);
  function proceed() {
    const next = accessFor(band, guardian);
    if (!next) return;
    try {
      sessionStorage.setItem(ACCESS_KEY, next);
    } catch {}
    if (next !== "standard")
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {}
    set(next);
  }
  if (mode === "standard" || mode === "restricted")
    return children(mode === "restricted");
  return (
    <div className={"shell welcomeScreen " + (paused ? "paused" : "play")}>
      <Sky paused={paused} />
      <header>
        <span className="brand">
          <img src="/epiphany.svg" alt="" />
          Freethink
        </span>
        <a className="nav" href="#help">
          Privacy &amp; help
        </a>
        <button
          className="motion"
          aria-label={paused ? "Play background" : "Pause background"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      </header>
      <main className="welcome">
        <div className="center">
          <h1>
            Your semester, <em>sorted</em>
          </h1>
          <p>
            Turn your syllabus into deadlines, rough drafts, and study guides.
          </p>
          <form
            className="gate"
            onSubmit={(e) => {
              e.preventDefault();
              proceed();
            }}
          >
            {mode === "blocked" ? (
              <>
                <h2>Planner unavailable</h2>
                <p>
                  Freethink isn’t available for your age group. You can still
                  read our policies or ask a parent to help you{" "}
                  <a href="#help">remove saved data</a>.
                </p>
              </>
            ) : (
              <>
                <label htmlFor="age">
                  <ShieldCheck />
                  Choose your age group
                </label>
                <small>
                  This sets your privacy options for this tab. We don’t need
                  your birth date.
                </small>
                <div className="ageRow">
                  <select
                    id="age"
                    value={band}
                    required
                    onChange={(e) => {
                      range(e.target.value as AgeBand);
                      approve(false);
                    }}
                  >
                    <option value="" disabled>
                      Select age range
                    </option>
                    <option value="child">Under 13</option>
                    <option value="teen">13–17</option>
                    <option value="adult">18 or older</option>
                  </select>
                  <button type="submit" className="pill dark">
                    Continue
                  </button>
                </div>
                {band === "teen" && (
                  <div className="guardian">
                    <p>
                      Ask your parent or guardian to review this with you.
                      Dictation and optional preferences stay off. Don’t upload
                      personal information about others.
                    </p>
                    <label className="line">
                      <input
                        type="checkbox"
                        checked={guardian}
                        onChange={(e) => approve(e.target.checked)}
                        required
                      />
                      I’m the parent or guardian and give permission for this
                      teen to use Freethink.
                    </label>
                    <a href="#privacy">Read the Privacy Policy together</a>
                  </div>
                )}
              </>
            )}
            {message && <p role="status">{message}</p>}
          </form>
        </div>
        {mode !== "blocked" && <Demo />}
      </main>
      <Policies mode="Syllabus" restore={noop} notify={show} restricted />
    </div>
  );
}
