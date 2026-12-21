"use client";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  FilePlus2,
  PenLine,
  Plus,
  CalendarDays,
  BookOpen,
  Clock3,
  NotebookPen,
  X,
} from "lucide-react";
import { Header, Home, Sky, Blank, Dot, type Entry, type Page } from "./ui";
import { transitionWorkspace, usePointerLight, type MenuAnchor } from "./atmosphere";
import { Import } from "./imports";
import {
  EditClass,
  EditDeadline,
  EditDraft,
  ExportCalendar,
  Options,
  Settings,
} from "./edit";
import { Guide } from "./guide";
import { SamplePractice } from "./practice";
import {
  type Planner,
  type Deadline,
  type Course,
  type Material,
  today,
  empty,
  colors,
  order,
  showDate,
  dateLabel,
  urgency,
  timingLabel,
  addDays,
  id,
} from "../lib/freethink/model";
import { DeadlineProgress } from "./progress";
import { Access } from "./access";
import { Policies } from "./policies";
import { saveMode, type Mode } from "../lib/freethink/consent";
import { Account } from "./account";
import { type Profile, seal } from "../lib/freethink/profile";
import {
  deleteProfile,
  getPlanner,
  storePlanner,
  writeProfile,
} from "../lib/freethink/storage";
import { prepare } from "../lib/freethink/study";
import { plannerRoute } from "../lib/freethink/navigation";
type Panel =
  | { type: "add" | "calendar" | "settings" | "signup" | "login"; anchor?: MenuAnchor }
  | { type: "import"; entry: Entry; course: string; material?: Material }
  | { type: "class"; course: Course }
  | { type: "edit" | "new" | "draft"; d: Deadline };
const fresh: Entry = { mode: "Syllabus", text: "", name: "" };
const groups = [
  "All dates",
  "Assignments",
  "Exams & quizzes",
  "Weekly work",
  "Course",
  "Done",
];
export default function Freethink() {
  usePointerLight();
  const page = plannerRoute(window.location);
  // Static hosts may serve index.html for unknown paths. Never open a planner there.
  if (!page)
    return (
      <main>
        <h1>Page not found</h1>
        <a href="/">Return to Freethink</a>
      </main>
    );
  return (
    <Access>
      {(restricted) => <PlannerApp restricted={restricted} initialPage={page} />}
    </Access>
  );
}
function PlannerApp({ restricted, initialPage }: { restricted: boolean; initialPage: Page }) {
  const [plan, set] = useState<Planner>(empty),
    [busy, wait] = useState(false),
    [ready, loaded] = useState(false);
  const [page, pageTo] = useState<Page>(initialPage),
    [selected, select] = useState(""),
    [group, filter] = useState("All dates");
  const [panel, open] = useState<Panel | null>(null),
    [message, notify] = useState(""),
    [error, warn] = useState("");
  const [entry, change] = useState<Entry>(fresh),
    [now, setNow] = useState(""),
    [reduce, reduced] = useState(false),
    [motion, moved] = useState(false);
  const [profile, active] = useState<Profile | null>(null);
  const restore = useCallback(
    (mode: Mode) => change((cur) => (cur.text ? cur : { ...cur, mode })),
    [],
  );
  function updateEntry(next: Entry) {
    if (!restricted && next.mode !== entry.mode) {
      try {
        saveMode(localStorage, next.mode);
      } catch {
        notify("Could not save the input preference.");
      }
    }
    change(next);
  }
  function leave() {
    active(null);
    window.location.replace(window.location.pathname);
  }
  const version = useRef(0),
    saving = useRef(false);
  useEffect(() => {
    let live = true;
    reduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    getPlanner()
      .then(({ data, version: v }) => {
        if (live) {
          set({
            ...data,
            courses: data.courses.map((c, i) =>
              colors.includes(c.color)
                ? c
                : { ...c, color: colors[i % colors.length] },
            ),
          });
          version.current = v;
          loaded(true);
        }
      })
      .catch(() => {
        if (live)
          warn("Couldn’t open your saved classes. Refresh to try again.");
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    const refresh = () => setNow(today(plan.timezone));
    refresh();
    const t = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", refresh);
    };
  }, [plan.timezone]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 3300);
      return () => clearTimeout(t);
    }
  }, [message]);
  useEffect(() => {
    if (!panel) warn((s) => (ready ? "" : s));
  }, [panel, ready]);
  async function save(p: Planner, msg = "") {
    if (!ready || saving.current) {
      if (!ready)
        warn("Your saved planner is unavailable. Refresh before saving.");
      return false;
    }
    wait(true);
    saving.current = true;
    warn("");
    try {
      const next = prepare(p, plan);
      version.current = profile
        ? await writeProfile(
            profile.lookup,
            await seal(profile, next, version.current),
          )
        : await storePlanner(next, version.current);
      set(next);
      notify(msg);
      return true;
    } catch (e) {
      warn((e as Error).message || "Unable to save. Please try again.");
      return false;
    } finally {
      wait(false);
      saving.current = false;
    }
  }
  function go(p: Page, c?: string) {
    const course = c ?? (p === "Classes" || p === "Home" ? "" : selected);
    function navigate() {
      open(null);
      pageTo(p);
      select(course);
      filter("All dates");
      window.scrollTo(0, 0);
      requestAnimationFrame(() =>
        document.getElementById("planner")?.focus({ preventScroll: true }),
      );
    }
    if (!panel && p !== "Home" && (p !== page || course !== selected)) {
      transitionWorkspace(navigate);
    } else {
      navigate();
    }
  }
  const close = () => {
    if (!saving.current) open(null);
  };
  const paused = plan.paused || (reduce && !motion);
  function toggle() {
    moved(true);
    void save({ ...plan, paused: !paused });
  }
  function add(study: boolean, c = selected, material?: Material) {
    open({
      type: "import",
      entry: {
        mode: study ? "Study material" : "Syllabus",
        text: material?.text || "",
        name: material?.title || "",
      },
      course: c,
      material,
    });
  }
  function deadline() {
    if (!plan.courses.length) {
      open({ type: "add" });
      return;
    }
    open({
      type: "new",
      d: {
        id: id(),
        title: "",
        course: selected || plan.courses[0].id,
        kind: "Assignment",
        date: now,
        time: "",
        details: "",
        done: false,
      },
    });
  }
  const list = plan.items
    .filter((d) => !selected || selected === d.course)
    .sort(order);
  const displayed = list.filter((d) =>
    group === "Done"
      ? d.done
      : !d.done &&
        (group === "All dates" ||
          (group === "Assignments" && d.kind === "Assignment") ||
          (group === "Exams & quizzes" &&
            (d.kind === "Exam" || d.kind === "Quiz")) ||
          (group === "Weekly work" && d.kind === "Reading") ||
          (group === "Course" && d.kind === "Course")),
  );
  const drafts = list.filter(
    (d) =>
      d.date &&
      d.timing !== "week" &&
      d.kind === "Assignment" &&
      (!d.done || d.draft !== undefined),
  );
  const current = plan.courses.find((c) => c.id === selected);
  const study = page === "Study guides",
    isHome = page === "Home";
  const props = { plan, save, busy, close };
  function title(d: Deadline) {
    const c = plan.courses.find((c) => c.id === d.course);
    return (
      <span className="grow">
        <strong>{d.title}</strong>
        <span className="sub">
          <Dot color={c?.color} />
          {c?.name} · {d.kind}
          {d.points ? " · " + d.points + " pts" : ""}
        </span>
      </span>
    );
  }
  const addClass = () => open({ type: "add" });
  const toast = error ? (
    <div className="toast error" role="alert">
      {error}
      <button aria-label="Dismiss" onClick={() => warn("")}>
        <X />
      </button>
    </div>
  ) : message ? (
    <div className="toast" role="status">
      <Check />
      {message}
    </div>
  ) : null;
  return (
    <div
      className={
        "shell " +
        (!isHome ? "inner " : "") +
        (paused ? "paused" : motion ? "play" : "")
      }
    >
      {isHome && <Sky paused={paused} />}
      <a
        className="skip"
        href="#planner"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("planner")?.focus();
        }}
      >
        Skip to planner
      </a>
      <Header
        disabled={!ready || busy}
        logged={!!profile}
        page={page}
        go={go}
        courses={plan.courses}
        open={(type, anchor) => open({ type, anchor })}
        choose={(c) => go(c ? "Deadlines" : "Classes", c)}
        paused={paused}
        toggle={toggle}
      />
      {isHome ? (
        <Home
          restricted={restricted}
          key={profile?.lookup || "original"}
          entry={entry}
          change={updateEntry}
          busy={busy}
          start={(e) => {
            const name = e.text.split("\n").slice(0, 5).join(" ").toLowerCase();
            const c = plan.courses.find((c) =>
              name.includes(c.name.toLowerCase()),
            );
            open({
              type: "import",
              entry: e,
              course:
                c?.id ||
                (e.mode === "Study material" && plan.courses.length === 1
                  ? plan.courses[0].id
                  : ""),
            });
          }}
        />
      ) : (
        <main id="planner" tabIndex={-1} className="workspace">
          <div className="between heading wrap">
            <h1>{study ? "Study" : page}</h1>
            <div className="actions wrap">
              {page !== "Classes" && plan.courses.length > 0 && (
                <select
                  aria-label="Filter by class"
                  className="compact"
                  value={selected}
                  onChange={(e) => select(e.target.value)}
                >
                  <Options courses={plan.courses} />
                </select>
              )}
              {page === "Deadlines" && (
                <button className="pill dark" onClick={deadline}>
                  <Plus />
                  Add deadline
                </button>
              )}
              {page === "Classes" && (
                <button className="pill dark" onClick={() => add(false, "")}>
                  <FilePlus2 />
                  Import syllabus
                </button>
              )}
              {study && !current && (
                <button className="pill dark" onClick={() => add(true, "")}>
                  <Plus />
                  Add material
                </button>
              )}
            </div>
          </div>
          {!ready ? (
            <p>{error || "Loading your planner…"}</p>
          ) : study && !plan.courses.length ? (
            <>
              <p className="lead">
                Add notes or slides to practice with your own material, or try a sample round below.
              </p>
              <SamplePractice add={() => add(true, "")} />
            </>
          ) : !plan.courses.length ? (
            <Blank
              title={page === "Drafts" ? "Start with a syllabus" : "Add your first class"}
              desc={
                page === "Drafts"
                  ? "Editable rough drafts are available seven days before each assignment is due."
                  : "Scan a syllabus to organize your deadlines, or add a class and enter dates by hand."
              }
              label="Add class"
              action={addClass}
            />
          ) : page === "Classes" || (study && !current) ? (
            <>
              {study && (
                <p className="lead studyPrompt">Which class do you need help with most?</p>
              )}
              <div className="classGrid">
                {plan.courses.map((c) => {
                  const upcoming = plan.items
                    .filter((d) => d.course === c.id && d.date >= now && !d.done)
                    .sort(order);
                  const openClass = () =>
                    go(study ? "Study guides" : "Deadlines", c.id);
                  return (
                    <section className="course" key={c.id}>
                      <div className="between">
                        <Dot color={c.color} />
                        <button
                          className="icon"
                          aria-label={"Edit " + c.name}
                          onClick={() => open({ type: "class", course: c })}
                        >
                          <PenLine />
                        </button>
                      </div>
                      <button className="className" onClick={openClass}>
                        {c.name}
                      </button>
                      <p>
                        {study
                          ? c.materials.length +
                            (c.materials.length === 1 ? " source" : " sources")
                          : upcoming.length +
                            " pending · " +
                            (upcoming[0]
                              ? "Next " + showDate(upcoming[0].date, false)
                              : "No upcoming dates")}
                      </p>
                      <div className="actions wrap">
                        <button className="pill" onClick={openClass}>
                          {study ? <BookOpen /> : <CalendarDays />}
                          {study ? "Start studying" : "Deadlines"}
                        </button>
                        <button
                          className="text-button"
                          onClick={() =>
                            study ? add(true, c.id) : go("Study guides", c.id)
                          }
                        >
                          {study ? "Add material" : "Study"}
                        </button>
                      </div>
                    </section>
                  );
                })}
              </div>
            </>
          ) : study && current ? (
            <Guide
              key={current.id}
              course={current}
              items={list}
              add={() => add(true, current.id)}
              edit={(m) => add(true, current.id, m)}
              remove={async (m) => {
                await save(
                  {
                    ...plan,
                    courses: plan.courses.map((c) =>
                      c.id === selected
                        ? {
                            ...c,
                            materials: c.materials.filter((t) => t.id !== m.id),
                          }
                        : c,
                    ),
                  },
                  "Material deleted",
                );
              }}
            />
          ) : page === "Deadlines" ? (
            <>
              <DeadlineProgress items={list} today={now} />
              <div className="between wrap filters">
                <div className="tabs">
                  {groups.map((g) => (
                    <button
                      aria-pressed={group === g}
                      className={group === g ? "active" : ""}
                      key={g}
                      onClick={() => filter(g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <button className="text-button" onClick={() => add(false)}>
                  <FilePlus2 />
                  Import syllabus
                </button>
              </div>
              {displayed.length ? (
                <div className="sheet rows">
                  {displayed.map((d) => (
                    <div className="entry" key={d.id}>
                      <button
                        className={"tick " + (d.done ? "checked" : "")}
                        disabled={busy}
                        aria-label={
                          (d.done ? "Reopen " : "Complete ") + d.title
                        }
                        onClick={() =>
                          save(
                            {
                              ...plan,
                              items: plan.items.map((item) =>
                                item === d
                                  ? { ...item, done: !item.done }
                                  : item,
                              ),
                            },
                            d.done ? "Deadline reopened" : "Marked as done",
                          )
                        }
                      >
                        {d.done && <Check />}
                      </button>
                      <button
                        className="rowMain"
                        onClick={() => open({ type: "edit", d })}
                      >
                        {title(d)}
                        <span
                          className={
                            "due " +
                            (d.timing === "conflict" ||
                            d.timing === "tentative" ||
                            d.timing === "undated" ||
                            (d.timing === "week" && d.kind === "Exam")
                              ? "warn"
                              : "")
                          }
                        >
                          {urgency(d, now) && (
                            <strong
                              className={d.date < now ? "warn" : "priority"}
                            >
                              {urgency(d, now)} ·{" "}
                            </strong>
                          )}
                          {dateLabel(d)}
                          <span className="sub">{timingLabel(d)}</span>
                        </span>
                      </button>
                      <button
                        className="icon"
                        aria-label={"Edit " + d.title}
                        onClick={() => open({ type: "edit", d })}
                      >
                        <PenLine />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <Blank
                  title={
                    group === "Done"
                      ? "No completed work yet"
                      : "No deadlines in this view"
                  }
                  desc={
                    group === "Done"
                      ? "Check off a deadline to move it here."
                      : "Add a date by hand or import your course schedule."
                  }
                  action={
                    group === "Done" ? () => filter("All dates") : deadline
                  }
                  label={group === "Done" ? "See all dates" : "Add deadline"}
                />
              )}
            </>
          ) : (
            <>
              <p className="lead">
                Drafts and planning outlines open seven days before the due
                date. Add the prompt and class notes for a more specific
                starting point.
              </p>
              {!drafts.length ? (
                <Blank
                  title="No assignments here yet"
                  desc="Drafts are available for assignments. Exams and quizzes stay in Deadlines."
                  label="Add assignment"
                  action={deadline}
                />
              ) : (
                ["Ready", "Scheduled"].map((group) => {
                  const rows = drafts.filter(
                    (d) =>
                      (addDays(d.date, -7) <= now || d.draft !== undefined) ===
                      (group === "Ready"),
                  );
                  return rows.length ? (
                    <section key={group} className="draft-group">
                      <h2>{group}</h2>
                      <div className="sheet rows">
                        {rows.map((d) => (
                          <div className="entry draft" key={d.id}>
                            <button
                              className="rowMain"
                              onClick={() =>
                                open({
                                  type: group === "Ready" ? "draft" : "edit",
                                  d,
                                })
                              }
                            >
                              {group === "Ready" ? <NotebookPen /> : <Clock3 />}
                              {title(d)}
                              <span className="due">
                                {urgency(d, now) ||
                                  "Due " + showDate(d.date, false)}
                                <span className="sub">
                                  {group === "Ready"
                                    ? d.draft === undefined
                                      ? plan.courses.find(
                                          (c) => c.id === d.course,
                                        )?.outlinesOnly
                                        ? "Planning outline"
                                        : "Rough draft"
                                      : "Edited"
                                    : "Opens " +
                                      showDate(addDays(d.date, -7), false)}
                                </span>
                              </span>
                            </button>
                            <button
                              className="pill"
                              onClick={() =>
                                open({
                                  type: group === "Ready" ? "draft" : "edit",
                                  d,
                                })
                              }
                            >
                              {group === "Ready" ? "Open draft" : "Edit prompt"}
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  ) : null;
                })
              )}
            </>
          )}
        </main>
      )}
      <Policies
        restricted={restricted}
        restore={restore}
        mode={entry.mode}
        notify={notify}
      />
      {(panel?.type === "login" || panel?.type === "signup") && (
        <Account
          current={profile}
          anchor={panel.anchor}
          plan={plan}
          initial={panel.type === "signup"}
          close={close}
          enter={(p, data, v) => {
            active(p);
            version.current = v;
            set(data);
            change({ ...fresh, mode: entry.mode });
            go("Home");
            notify("Logged in to Freethink");
          }}
          leave={leave}
          remove={async () => {
            if (profile) {
              await deleteProfile(
                profile.lookup,
                version.current,
                profile.salt,
              );
              leave();
            }
          }}
        />
      )}
      {panel && (panel.type === "import" || panel.type === "add") && (
        <Import
          {...props}
          adding={panel.type === "add"}
          entry={panel.type === "import" ? panel.entry : fresh}
          material={panel.type === "import" ? panel.material : undefined}
          selected={panel.type === "import" ? panel.course : ""}
          finish={(id, study) => {
            if (panel.type === "import") change({ ...fresh, mode: entry.mode });
            go(study ? "Study guides" : "Deadlines", id);
          }}
        />
      )}
      {panel?.type === "settings" && (
        <Settings
          {...props}
          cleared={() => {
            change(fresh);
            go("Home");
          }}
          plan={{ ...plan, paused }}
          save={async (p, m) => {
            moved(true);
            return save(p, m);
          }}
        />
      )}
      {panel?.type === "calendar" && (
        <ExportCalendar {...props} add={deadline} />
      )}
      {panel?.type === "class" && (
        <EditClass
          {...props}
          course={panel.course}
          removed={() => go("Classes", "")}
        />
      )}
      {(panel?.type === "edit" || panel?.type === "new") && (
        <EditDeadline {...props} item={panel.d} fresh={panel.type === "new"} />
      )}
      {panel?.type === "draft" && <EditDraft {...props} item={panel.d} />}
      {error &&
      panel &&
      typeof document !== "undefined" &&
      document.querySelector("dialog")
        ? createPortal(toast, document.querySelector("dialog")!)
        : toast}
    </div>
  );
}
