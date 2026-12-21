"use client";
import { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  FileUp,
  Plus,
  RotateCw,
  Trash2,
  Check,
  LoaderCircle,
} from "lucide-react";
import {
  type Planner,
  type Course,
  type Material,
  type Kind,
  id,
  colors,
  today,
} from "../lib/freethink/model";
import {
  type Parsed,
  scan,
  courseName,
  yearFromText,
} from "../lib/freethink/scan";
import { formats, readFiles } from "../lib/freethink/files";
import { type Entry, Dialog } from "./ui";
export type Save = (next: Planner, message?: string) => Promise<boolean>;
export type DialogProps = {
  plan: Planner;
  save: Save;
  close: () => void;
  busy: boolean;
};
export const kinds: Kind[] = [
  "Assignment",
  "Exam",
  "Quiz",
  "Reading",
  "Course",
];
export function Palette({
  color,
  change,
}: {
  color: string;
  change: (s: string) => void;
}) {
  return (
    <div className="palette" role="group" aria-label="Class color">
      {colors.map((c, i) => (
        <button
          type="button"
          key={c}
          style={{ background: c }}
          aria-label={
            ["Purple", "Pink", "Violet", "Blue", "Sky blue", "Black"][i]
          }
          aria-pressed={c === color}
          onClick={() => change(c)}
        >
          {c === color && <Check />}
        </button>
      ))}
    </div>
  );
}
const keyFor = (v: { title: string; date: string; time: string }) =>
  [v.title.trim().toLowerCase(), v.date, v.time].join("|");
const newRow = (): Parsed => ({
  title: "",
  date: "",
  time: "",
  kind: "Assignment",
  checked: true,
  warning: "",
  source: "",
  details: "",
});
export function Import({
  plan,
  save,
  close,
  busy,
  entry,
  selected,
  finish,
  material,
  adding = false,
}: DialogProps & {
  entry: Entry;
  selected: string;
  finish: (c: string, study: boolean) => void;
  material?: Material;
  adding?: boolean;
}) {
  const study = entry.mode === "Study material";
  const [keepSource, keep] = useState(false),
    [authorized, allow] = useState(false);
  const [source, setSource] = useState(entry.text),
    [label, setLabel] = useState(study || material ? entry.name : "");
  const [course, setCourse] = useState(selected || "");
  const [name, setName] = useState(() =>
    entry.text && !study ? courseName(entry.text) : "",
  );
  const [color, setColor] = useState(
    colors[plan.courses.length % colors.length],
  );
  const [year, setYear] = useState(() =>
    yearFromText(entry.text, +today(plan.timezone).slice(0, 4)),
  );
  const [rows, setRows] = useState<Parsed[]>(() =>
    study ? [] : scan(entry.text, year),
  );
  const [review, setReview] = useState(!!entry.text && !study && !material);
  const [original, setOriginal] = useState(!entry.text || study || !!material);
  const [warning, setWarning] = useState("");
  const [progress, setProgress] = useState("");
  const file = useRef<HTMLInputElement>(null),
    form = useRef<HTMLFormElement>(null);
  const existing = plan.courses.find((c) => c.id === course);
  const keys = useMemo(
    () => new Set(plan.items.filter((d) => d.course === course).map(keyFor)),
    [course, plan],
  );
  const count = rows.filter((d) => d.checked && !keys.has(keyFor(d))).length;
  function update(i: number, p: Partial<Parsed>) {
    setRows(rows.map((r, n) => (i === n ? { ...r, ...p } : r)));
  }
  function rescan(text: string, y = year) {
    const newYear = y || +today(plan.timezone).slice(0, 4);
    if (!name) setName(courseName(text));
    setRows(scan(text, newYear));
    setReview(true);
    setOriginal(false);
    setWarning("");
  }
  async function files(list: File[]) {
    if (!list.length) return;
    setProgress("Reading…");
    try {
      const text = [source, await readFiles(list, setProgress)]
        .filter(Boolean)
        .join("\n\n");
      allow(false);
      setSource(text);
      if (!label && (study || material))
        setLabel(list[0].name.replace(/\.[^.]+$/, ""));
      if (!study && !material) {
        const y = yearFromText(text, year);
        setYear(y);
        if (!name) setName(courseName(text));
        rescan(text, y);
      }
      setWarning("");
    } catch (e) {
      setWarning((e as Error).message);
    } finally {
      setProgress("");
    }
  }
  async function submit() {
    setWarning("");
    if (!review && source.trim() && !study && !material) {
      rescan(source, yearFromText(source, year));
      setYear(yearFromText(source, year));
      return;
    }
    if (!course && !name.trim()) {
      setWarning("Enter a class name or choose an existing class.");
      return;
    }
    if (study && !source.trim()) {
      setWarning("Add your notes or choose a file.");
      return;
    }
    if (
      !existing &&
      plan.courses.some(
        (c) => c.name.toLowerCase() === name.trim().toLowerCase(),
      )
    ) {
      setWarning("That class already exists. Choose it from the class list.");
      return;
    }
    if ((study || material || keepSource) && source.trim() && !authorized) {
      setWarning("Confirm you have permission to save this material.");
      return;
    }
    const target: Course = existing || {
      id: id(),
      name: name.trim(),
      materials: [],
      color,
      outlinesOnly:
        /don[’']t let it write your paper|do not (?:use|substitute) AI|AI is prohibited/i.test(
          source,
        ),
    };
    const m: Material = {
      id: material?.id || id(),
      title:
        label.trim() ||
        (study
          ? "Notes " + (target.materials.filter((m) => !m.syllabus).length + 1)
          : "Syllabus"),
      text: study || material || keepSource ? source.trim() : "",
      syllabus: material?.syllabus ?? !study,
    };
    const materials = material
      ? target.materials.map((t) => (t.id === material.id ? m : t))
      : !m.text || target.materials.some((t) => t.text === m.text)
        ? target.materials
        : [...target.materials, m];
    const next = { ...target, materials };
    const used = new Set(keys);
    const items = [];
    if (!study && !material)
      for (const row of rows) {
        if (!row.checked || used.has(keyFor(row))) continue;
        if (
          (!row.date && row.timing !== "undated" && row.timing !== "ongoing") ||
          !row.title.trim()
        ) {
          setWarning(
            "Add a title and date to each checked item, or uncheck it for now.",
          );
          return;
        }
        used.add(keyFor(row));
        items.push({
          id: id(),
          title: row.title.trim(),
          kind: row.kind,
          date: row.date,
          time: row.time,
          details: row.details.trim(),
          timing: row.timing,
          points: row.points,
          through: row.through,
          done: false,
          course: target.id,
        });
      }
    const ok = await save(
      {
        ...plan,
        courses: existing
          ? plan.courses.map((c) => (c.id === course ? next : c))
          : [...plan.courses, next],
        items: [...plan.items, ...items],
      },
      study || material
        ? "Study material saved"
        : items.length
          ? items.length +
            (items.length === 1 ? " deadline saved" : " deadlines saved")
          : "Class saved",
    );
    if (ok) finish(target.id, study || !!material);
  }
  const addingClass = adding && !review && !study;
  const onScan = !review && !material && !study && !!source.trim();
  const title = material
    ? "Edit material"
    : study
      ? "Add study material"
      : review
        ? "Review deadlines"
        : addingClass
          ? "Add a class"
          : "Import syllabus";
  return (
    <Dialog close={close} title={title} wide={review}>
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="fields">
          {review && (
            <p>
              Check the dates against your syllabus. Only checked items will be
              saved. Times use {plan.timezone.replace(/_/g, " ")}.
            </p>
          )}
          <div className="grid">
            {plan.courses.length > 0 && !addingClass && !material && (
              <label>
                Class
                <select
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                >
                  <option value="">New class</option>
                  {plan.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!course && (
              <label>
                Class name
                <input
                  value={name}
                  maxLength={120}
                  placeholder="e.g. ECON 201 · Macroeconomics"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            {!course && (
              <div>
                <div className="label">Class color</div>
                <Palette color={color} change={setColor} />
              </div>
            )}
          </div>
          {(study || material) && (
            <label>
              Material title
              <input
                maxLength={220}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Chapter 4 notes"
              />
            </label>
          )}
          {(study || material) && (
            <small>
              Saving keeps the title and text in this planner. Remove personal
              details you don’t need.
            </small>
          )}
          {review && (
            <label className="line">
              <input
                type="checkbox"
                checked={keepSource}
                onChange={(e) => keep(e.target.checked)}
              />
              Also save the full syllabus text for Study
            </label>
          )}
          {review && (
            <small>
              {keepSource
                ? "Review the text and remove any private details before saving."
                : "Only the class and selected items, including their instructions, will be saved."}{" "}
              The original file stays on your device.
            </small>
          )}
          {review && (
            <button
              type="button"
              className="text-button"
              onClick={() => setOriginal(!original)}
              aria-expanded={original}
            >
              <ChevronDown />
              {original ? "Hide source" : "Review syllabus text or change year"}
            </button>
          )}
          {original && (
            <>
              <label>
                {study
                  ? "Notes"
                  : addingClass
                    ? "Syllabus (optional)"
                    : "Syllabus text"}
                <textarea
                  className="source"
                  rows={addingClass ? 5 : 8}
                  value={source}
                  onChange={(e) => {
                    allow(false);
                    setSource(e.target.value);
                  }}
                  placeholder={
                    study
                      ? "Paste lecture notes, key terms or a reading…"
                      : "Paste the syllabus or upload a file…"
                  }
                />
              </label>
              <div className="actions wrap">
                <input
                  hidden
                  ref={file}
                  type="file"
                  multiple={study}
                  accept={formats}
                  onChange={(e) => {
                    void files(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={!!progress}
                  className="pill"
                  onClick={() => file.current?.click()}
                >
                  {progress ? <LoaderCircle className="spin" /> : <FileUp />}
                  Choose file
                </button>
                {!review && (
                  <span className="sub">
                    {progress || "PDF, DOCX, PPTX, images or text"}
                  </span>
                )}
                {review && (
                  <>
                    <label className="line">
                      Start year
                      <input
                        type="number"
                        className="year"
                        value={year || ""}
                        min={1900}
                        max={2200}
                        onChange={(e) => setYear(+e.target.value)}
                      />
                    </label>
                    <button
                      type="button"
                      className="pill"
                      onClick={() => rescan(source)}
                    >
                      <RotateCw />
                      Rescan
                    </button>
                  </>
                )}
              </div>
              {review && (
                <small>
                  Use Rescan to replace the list with dates from the updated
                  text and year.
                </small>
              )}
              {material?.syllabus && (
                <small>
                  Editing the text changes your guide. Update existing deadlines
                  in the planner.
                </small>
              )}
            </>
          )}
          {review && (
            <>
              <div className="between">
                <b>{count} selected</b>
                <button
                  type="button"
                  onClick={() =>
                    setRows(
                      rows.map((r) => ({ ...r, checked: !count && !!r.date })),
                    )
                  }
                >
                  {count ? "Clear selection" : "Select dated items"}
                </button>
              </div>
              {!rows.length && (
                <p className="hint">
                  No dates found. You can edit the source, add deadlines below
                  or save the class on its own.
                </p>
              )}
              <div className="review">
                {rows.map((r, i) => {
                  const dup = keys.has(keyFor(r));
                  return (
                    <div className="parse" key={i}>
                      <div className="parseLine">
                        <input
                          aria-label={"Include " + (r.title || "new deadline")}
                          type="checkbox"
                          disabled={dup}
                          checked={r.checked && !dup}
                          onChange={(e) =>
                            update(i, { checked: e.target.checked })
                          }
                        />
                        <input
                          value={r.title}
                          maxLength={470}
                          placeholder="Deadline title"
                          aria-label="Title"
                          onChange={(e) => update(i, { title: e.target.value })}
                        />
                        <select
                          aria-label="Type"
                          value={r.kind}
                          onChange={(e) =>
                            update(i, { kind: e.target.value as Kind })
                          }
                        >
                          {kinds.map((k) => (
                            <option key={k}>{k}</option>
                          ))}
                        </select>
                        <input
                          aria-label="Date"
                          type="date"
                          value={r.date}
                          onChange={(e) =>
                            update(i, {
                              date: e.target.value,
                              checked: true,
                              warning: "",
                              timing: undefined,
                            })
                          }
                        />
                        <input
                          aria-label="Time"
                          type="time"
                          value={r.time}
                          onChange={(e) => update(i, { time: e.target.value })}
                        />
                        <button
                          type="button"
                          aria-label="Remove row"
                          className="icon"
                          onClick={() =>
                            setRows(rows.filter((_, n) => n !== i))
                          }
                        >
                          <Trash2 />
                        </button>
                      </div>
                      <details>
                        <summary>
                          {dup ? (
                            <span className="warn">Already in planner · </span>
                          ) : (
                            r.warning && (
                              <span className="warn">{r.warning} · </span>
                            )
                          )}
                          {r.source ? (
                            <q className="excerpt">{r.source}</q>
                          ) : (
                            "Add assignment instructions"
                          )}
                        </summary>
                        <label>
                          Instructions
                          <textarea
                            rows={2}
                            placeholder="Add the prompt or requirements for this deadline…"
                            value={r.details}
                            onChange={(e) =>
                              update(i, { details: e.target.value })
                            }
                          />
                        </label>
                      </details>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => setRows([...rows, newRow()])}
              >
                <Plus />
                Add deadline
              </button>
            </>
          )}
          {(study || material || keepSource) && !!source.trim() && (
            <label className="line">
              <input
                type="checkbox"
                required
                checked={authorized}
                onChange={(e) => allow(e.target.checked)}
              />
              I have permission to save this material for my own study.
            </label>
          )}
          {warning && (
            <p className="warn" role="alert">
              {warning}
            </p>
          )}
        </div>
        <div className="dialog-actions">
          <button className="pill" type="button" onClick={close}>
            Cancel
          </button>
          <button disabled={busy || !!progress} className="pill dark">
            {busy
              ? "Saving…"
              : material
                ? "Save changes"
                : study
                  ? "Save material"
                  : onScan
                    ? "Scan syllabus"
                    : review && count
                      ? "Save " +
                        count +
                        (count === 1 ? " deadline" : " deadlines")
                      : "Save class"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
