"use client";
import { useState, type ReactNode } from "react";
import { CalendarDays, Copy, Download, Trash2, Check } from "lucide-react";
import {
  type Course,
  type Deadline,
  type Kind,
  empty,
  saveFile,
  showDate,
  calendarEligible,
} from "../lib/freethink/model";
import { calendar } from "../lib/freethink/calendar";
import { starter } from "../lib/freethink/study";
import { Dialog } from "./ui";
import { type DialogProps, kinds, Palette } from "./imports";
export function Options({
  courses,
  all = true,
}: {
  courses: Course[];
  all?: boolean;
}) {
  return (
    <>
      {all && <option value="">All classes</option>}
      {courses.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </>
  );
}
function Actions({
  children,
  close,
  busy,
  submit,
  remove,
}: {
  children?: ReactNode;
  close: () => void;
  busy: boolean;
  submit: string;
  remove?: () => void;
}) {
  const [confirm, ask] = useState(false);
  if (confirm)
    return (
      <div className="dialog-actions">
        <span className="warn">Permanently delete?</span>
        <button className="pill" type="button" onClick={() => ask(false)}>
          Keep
        </button>
        <button
          className="danger pill"
          type="button"
          disabled={busy}
          onClick={remove}
        >
          Delete
        </button>
      </div>
    );
  return (
    <div className="dialog-actions">
      {remove && (
        <button
          type="button"
          className="icon dangerIcon"
          title="Delete"
          aria-label="Delete"
          onClick={() => ask(true)}
        >
          <Trash2 />
        </button>
      )}
      {children}
      <span className="spacer" />
      <button type="button" className="pill" onClick={close}>
        Cancel
      </button>
      <button className="dark pill" type="submit" disabled={busy}>
        {busy ? "Saving…" : submit}
      </button>
    </div>
  );
}
export function EditClass({
  plan,
  save,
  busy,
  close,
  course,
  removed,
}: DialogProps & { course: Course; removed: () => void }) {
  const [name, rename] = useState(course.name),
    [color, choose] = useState(course.color),
    [outlinesOnly, outline] = useState(!!course.outlinesOnly);
  return (
    <Dialog title="Edit class" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            name.trim() &&
            (await save(
              {
                ...plan,
                courses: plan.courses.map((c) =>
                  c.id === course.id
                    ? { ...c, color, outlinesOnly, name: name.trim() }
                    : c,
                ),
              },
              "Class updated",
            ))
          )
            close();
        }}
      >
        <div className="fields">
          <label>
            Class name
            <input
              required
              maxLength={120}
              value={name}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <Palette color={color} change={choose} />
          <label className="line">
            <input
              type="checkbox"
              checked={outlinesOnly}
              onChange={(e) => outline(e.target.checked)}
            />
            Use planning outlines for this class
          </label>
          <p>
            Deleting this class will remove all of its deadlines, notes and
            drafts.
          </p>
        </div>
        <Actions
          busy={busy}
          close={close}
          submit="Save changes"
          remove={async () => {
            if (
              await save(
                {
                  ...plan,
                  courses: plan.courses.filter((c) => c.id !== course.id),
                  items: plan.items.filter((d) => d.course !== course.id),
                },
                "Class deleted",
              )
            )
              removed();
          }}
        />
      </form>
    </Dialog>
  );
}
export function EditDeadline({
  plan,
  save,
  close,
  busy,
  item,
  fresh,
}: DialogProps & { item: Deadline; fresh: boolean }) {
  const [d, set] = useState(item);
  return (
    <Dialog title={fresh ? "Add deadline" : "Edit deadline"} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!d.title.trim()) return;
          if (
            await save(
              {
                ...plan,
                items: fresh
                  ? [...plan.items, d]
                  : plan.items.map((old) => (old.id === d.id ? d : old)),
              },
              "Deadline saved",
            )
          )
            close();
        }}
      >
        <div className="fields">
          <label>
            Title
            <input
              required
              maxLength={470}
              value={d.title}
              onChange={(e) => set({ ...d, title: e.target.value })}
              placeholder="e.g. Research paper"
            />
          </label>
          <div className="grid">
            <label>
              Class
              <select
                value={d.course}
                onChange={(e) => set({ ...d, course: e.target.value })}
              >
                <Options courses={plan.courses} all={false} />
              </select>
            </label>
            <label>
              Type
              <select
                value={d.kind}
                onChange={(e) => set({ ...d, kind: e.target.value as Kind })}
              >
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid">
            <label>
              {d.timing === "week" ? "Week starting" : "Date"}
              <input
                type="date"
                required={d.timing !== "ongoing" && d.timing !== "undated"}
                value={d.date}
                onChange={(e) =>
                  set({
                    ...d,
                    date: e.target.value,
                    timing:
                      e.target.value &&
                      ["undated", "ongoing"].includes(d.timing || "")
                        ? undefined
                        : d.timing,
                  })
                }
              />
            </label>
            <label>
              Time (optional)
              <input
                type="time"
                value={d.time}
                onChange={(e) => set({ ...d, time: e.target.value })}
              />
            </label>
          </div>
          <div className="grid">
            <label>
              Date status
              <select
                value={d.timing || "exact"}
                onChange={(e) => {
                  const t = e.target.value as Deadline["timing"] | "exact";
                  set({
                    ...d,
                    timing: t === "exact" ? undefined : t,
                    ...(t === "ongoing" || t === "undated"
                      ? { date: "", time: "", through: undefined }
                      : {}),
                  });
                }}
              >
                <option value="exact">Confirmed</option>
                <option value="tentative">Tentative</option>
                <option value="conflict">Conflicting dates</option>
                <option value="week">Week only</option>
                <option value="undated">Date TBA</option>
                <option value="ongoing">All semester</option>
              </select>
            </label>
            {d.through && (
              <label>
                Through
                <input
                  type="date"
                  min={d.date}
                  value={d.through}
                  onChange={(e) =>
                    set({ ...d, through: e.target.value || undefined })
                  }
                />
              </label>
            )}
            <label>
              Points (optional)
              <input
                type="number"
                min="0"
                step="any"
                value={d.points ?? ""}
                onChange={(e) =>
                  set({
                    ...d,
                    points: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
            </label>
          </div>
          <small>
            Times use {plan.timezone.replace(/_/g, " ")}. Leave the time blank
            for an all-day event.
          </small>
          <label>
            Instructions
            <textarea
              rows={4}
              value={d.details}
              placeholder="Paste the assignment prompt or exam topics…"
              onChange={(e) => set({ ...d, details: e.target.value })}
            />
          </label>
          {!fresh && (
            <label className="line">
              <input
                type="checkbox"
                checked={d.done}
                onChange={(e) => set({ ...d, done: e.target.checked })}
              />
              Completed
            </label>
          )}
        </div>
        <Actions
          busy={busy}
          close={close}
          submit={fresh ? "Add deadline" : "Save changes"}
          remove={
            fresh
              ? undefined
              : async () => {
                  if (
                    await save(
                      {
                        ...plan,
                        items: plan.items.filter((it) => it.id !== d.id),
                      },
                      "Deadline deleted",
                    )
                  )
                    close();
                }
          }
        />
      </form>
    </Dialog>
  );
}
export function Settings({
  plan,
  save,
  busy,
  close,
  cleared,
}: DialogProps & { cleared: () => void }) {
  const [reset, confirmReset] = useState(false);
  async function clearPlanner() {
    if (
      await save({ ...empty, acceptance: plan.acceptance }, "Planner cleared")
    )
      cleared();
  }
  const [timezone, zone] = useState(plan.timezone),
    [paused, pause] = useState(plan.paused);
  const zones = Array.from(
    new Set([
      plan.timezone,
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "UTC",
      ...((Intl as any).supportedValuesOf?.("timeZone") || []),
    ]),
  ) as string[];
  return (
    <Dialog title="Planner settings" close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await save({ ...plan, timezone, paused }, "Settings saved"))
            close();
        }}
      >
        <div className="fields">
          <label>
            Class time zone
            <select value={timezone} onChange={(e) => zone(e.target.value)}>
              {zones.map((s) => (
                <option value={s} key={s}>
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <p>
            Deadline times stay as entered. This time zone is used for draft
            release dates and calendar exports.
          </p>
          <label className="line">
            <input
              type="checkbox"
              checked={paused}
              onChange={(e) => pause(e.target.checked)}
            />
            Pause background animation
          </label>
          <hr />
          <h3>Planner data</h3>
          <small>
            Downloads include your notes and drafts as plain text. Keep them
            private.
          </small>
          {reset ? (
            <>
              <p className="warn" role="alert">
                Permanently remove all classes, materials, drafts and settings
                from this planner? This won’t affect other profiles or exported
                files.
              </p>
              <div className="actions wrap">
                <button
                  type="button"
                  className="pill"
                  onClick={() => confirmReset(false)}
                >
                  Keep data
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="pill danger"
                  onClick={clearPlanner}
                >
                  Clear permanently
                </button>
              </div>
            </>
          ) : (
            <div className="actions wrap">
              <button
                type="button"
                className="pill"
                onClick={() =>
                  saveFile(
                    JSON.stringify(plan, null, 2),
                    "Freethink-data.json",
                    "application/json",
                  )
                }
              >
                <Download />
                Download data
              </button>
              <button
                type="button"
                className="text-button dangerIcon"
                onClick={() => confirmReset(true)}
              >
                Clear planner
              </button>
            </div>
          )}
        </div>
        <Actions submit="Save settings" close={close} busy={busy} />
      </form>
    </Dialog>
  );
}
export function ExportCalendar({
  plan,
  close,
  add,
}: DialogProps & { add: () => void }) {
  const [course, set] = useState(""),
    [weekly, weeks] = useState(false),
    [details, toggleDetails] = useState(false),
    [include, done] = useState(true),
    [alarm, alert] = useState(true),
    [error, err] = useState(""),
    [saved, savedFile] = useState(false);
  const match = plan.items.filter(
    (d) => (!course || d.course === course) && (include || !d.done),
  );
  const list = match.filter(
    (d) =>
      calendarEligible(d) ||
      (weekly && d.timing === "week" && d.kind === "Reading"),
  );
  function download() {
    try {
      saveFile(
        calendar(plan, list, alarm, details),
        "Freethink.ics",
        "text/calendar",
      );
      savedFile(true);
      err("");
    } catch (e) {
      err((e as Error).message);
    }
  }
  return (
    <Dialog title="Apple Calendar" close={close}>
      <div className="fields">
        <p>
          Download one calendar file, then open it in Apple Calendar to import
          your deadlines. This is a one-time copy. Later changes stay in
          Freethink.
        </p>
        {plan.items.length > 0 ? (
          <>
            <label>
              Include
              <select
                value={course}
                onChange={(e) => {
                  set(e.target.value);
                  savedFile(false);
                }}
              >
                <Options courses={plan.courses} />
              </select>
            </label>
            <label className="line">
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => done(e.target.checked)}
              />
              Include completed work
            </label>
            {match.some((d) => d.kind === "Reading" && d.timing === "week") && (
              <label className="line">
                <input
                  type="checkbox"
                  checked={weekly}
                  onChange={(e) => weeks(e.target.checked)}
                />
                Include weekly readings as week-long events
              </label>
            )}
            {match.some(
              (d) =>
                d.timing === "undated" ||
                d.timing === "week" ||
                d.timing === "ongoing",
            ) && (
              <small>
                Items without a fixed date stay in the planner. Tentative and
                conflicting dates are labeled in the file.
              </small>
            )}
            <label className="line">
              <input
                type="checkbox"
                checked={details}
                onChange={(e) => toggleDetails(e.target.checked)}
              />
              Include assignment instructions in events
            </label>
            <label className="line">
              <input
                type="checkbox"
                checked={alarm}
                onChange={(e) => alert(e.target.checked)}
              />
              Remind me one day before graded deadlines
            </label>
            <small>
              Times use {plan.timezone.replace(/_/g, " ")}. Dates without a time
              become all-day events.
            </small>
            {saved && (
              <p className="hint">
                Open Freethink.ics, then choose your calendar and confirm the
                import. Importing the file twice can create duplicates.
              </p>
            )}
          </>
        ) : (
          <p className="hint">
            Add a deadline or import a syllabus to get started.
          </p>
        )}
        {error && <span className="warn">{error}</span>}
      </div>
      <div className="dialog-actions">
        <button className="pill" onClick={close}>
          {saved ? "Done" : "Close"}
        </button>
        {plan.items.length ? (
          <button
            className="dark pill"
            onClick={download}
            disabled={!list.length}
          >
            <CalendarDays />
            Export {list.length} event{list.length === 1 ? "" : "s"}
          </button>
        ) : (
          <button className="dark pill" onClick={add}>
            Add deadline
          </button>
        )}
      </div>
    </Dialog>
  );
}
export function EditDraft({
  plan,
  save,
  busy,
  close,
  item,
}: DialogProps & { item: Deadline }) {
  const course = plan.courses.find((c) => c.id === item.course)!;
  const initial = item.draft ?? item.starter ?? starter(item, course);
  const [text, set] = useState(initial),
    [copied, copy] = useState(false),
    [message, say] = useState("");
  const [reset, confirm] = useState(false),
    [discard, ask] = useState(false);
  const cancel = () => (text !== initial ? ask(true) : close());
  const words = text.trim() ? text.trim().split(/\s+/g).length : 0;
  async function saveDraft() {
    if (
      await save(
        {
          ...plan,
          items: plan.items.map((d) =>
            d.id === item.id ? { ...d, draft: text } : d,
          ),
        },
        "Draft saved",
      )
    )
      close();
  }
  return (
    <Dialog title={item.title} close={cancel} wide>
      <div className="fields">
        <p>
          {course.name} · Due {showDate(item.date)}
        </p>
        {item.details && (
          <details>
            <summary>Assignment instructions</summary>
            <p className="pre">{item.details}</p>
          </details>
        )}
        <small>
          {course.outlinesOnly
            ? "Planning outline only. Write your own response and use feedback to revise it."
            : "This starter draws on your prompt and class notes. Fill in bracketed sections and verify any evidence. Only you can submit your work."}
        </small>
        <textarea
          className="writing"
          aria-label="Rough draft"
          value={text}
          onChange={(e) => {
            set(e.target.value);
            copy(false);
          }}
        />
        <div className="actions wrap">
          <span className="sub">{words} words</span>
          <span className="spacer" />
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                copy(true);
              } catch {
                say("Select the draft text and copy it with your keyboard.");
              }
            }}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            onClick={() =>
              saveFile(text, item.title.replace(/[^\w -]/g, "") + ".txt")
            }
          >
            <Download />
            Download
          </button>
        </div>
        {message && <span className="sub">{message}</span>}
        {reset ? (
          <div className="actions wrap">
            <span>Replace the current text using your latest notes?</span>
            <button className="pill" onClick={() => confirm(false)}>
              Keep
            </button>
            <button
              className="pill"
              onClick={() => {
                set(starter(item, course));
                confirm(false);
              }}
            >
              Replace
            </button>
          </div>
        ) : (
          <button className="text-button" onClick={() => confirm(true)}>
            Rebuild from class notes
          </button>
        )}
      </div>
      <div className="dialog-actions">
        {discard ? (
          <>
            <button className="danger pill" onClick={close}>
              Discard changes
            </button>
            <button className="pill" onClick={() => ask(false)}>
              Keep editing
            </button>
          </>
        ) : (
          <button className="pill" onClick={cancel}>
            Cancel
          </button>
        )}
        <button
          className="dark pill"
          disabled={busy || !text.trim()}
          onClick={saveDraft}
        >
          Save draft
        </button>
      </div>
    </Dialog>
  );
}
