export type Kind = "Assignment" | "Exam" | "Quiz" | "Reading" | "Course";
export type Material = {
  id: string;
  title: string;
  text: string;
  syllabus: boolean;
};
export type Course = {
  id: string;
  name: string;
  color: string;
  outlinesOnly?: boolean;
  materials: Material[];
};
export type Deadline = {
  id: string;
  course: string;
  title: string;
  date: string;
  time: string;
  kind: Kind;
  details: string;
  done: boolean;
  points?: number;
  timing?: "week" | "ongoing" | "tentative" | "undated" | "conflict";
  through?: string;
  duration?: number;
  draft?: string;
  starter?: string;
};
export type Planner = {
  acceptance?: { terms: string; privacy: string; acceptedAt: string };
  courses: Course[];
  items: Deadline[];
  timezone: string;
  paused: boolean;
};
export const empty: Planner = {
  courses: [],
  items: [],
  timezone: "America/New_York",
  paused: false,
};
export const colors = [
  "#a451ce",
  "#db4b9c",
  "#6455d7",
  "#3975dc",
  "#5297df",
  "#22202d",
];
export const id = () => crypto.randomUUID();
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export function addDays(date: string, n: number) {
  return iso(new Date(Date.parse(date + "T12:00:00Z") + n * 864e5));
}
export function today(timezone: string, at = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}
export function showDate(date: string, year = true) {
  return date
    ? new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
        timeZone: "UTC",
        month: "short",
        day: "numeric",
        weekday: "short",
        year: year ? "numeric" : undefined,
      })
    : "Date needed";
}
export const showTime = (t: string) =>
  t
    ? (+t.slice(0, 2) % 12 || 12) +
      t.slice(2) +
      (+t.slice(0, 2) >= 12 ? " PM" : " AM")
    : "";
export const order = (a: Deadline, b: Deadline) =>
  ((a.date || "9999") + (a.time || "23:59")).localeCompare(
    (b.date || "9999") + (b.time || "23:59"),
  );
export function saveFile(body: string, name: string, type = "text/plain") {
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([body], { type: type + ";charset=utf-8" }),
    );
  a.href = url;
  a.download = name;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function dateLabel(d: Deadline) {
  if (d.timing === "ongoing") return "All semester";
  if (!d.date) return "Date TBA";
  const fmt = (day: string) =>
    new Date(day + "T12:00:00Z").toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  if (d.timing === "week")
    return "Week of " + fmt(d.date) + ", " + d.date.slice(0, 4);
  return d.through
    ? fmt(d.date) + " – " + fmt(d.through) + ", " + d.date.slice(0, 4)
    : showDate(d.date);
}
export function timingLabel(d: Deadline) {
  if (d.timing === "undated" || !d.date)
    return d.timing === "ongoing" ? "Ongoing" : "Confirm date";
  if (d.timing === "week")
    return d.kind === "Reading" ? "Weekly work" : "Exact day TBA";
  return [
    d.timing === "conflict"
      ? "Conflicting dates"
      : d.timing === "tentative"
        ? "Tentative"
        : "",
    showTime(d.time) || "All day",
  ]
    .filter(Boolean)
    .join(" · ");
}
export const calendarEligible = (d: Deadline) =>
  !!d.date && !["ongoing", "week", "undated"].includes(d.timing || "");

// Day-level reminders follow the planner's calendar. Never treat a proposed
// date, a week, a range or a course milestone as an overdue assignment.
export function urgency(d: Deadline, day: string) {
  if (!day || d.done || d.timing || d.through || !d.date || d.kind === "Course")
    return "";
  if (d.date < day) return "Past due";
  if (d.date === day) return "Due today";
  if (d.date === addDays(day, 1)) return "Due tomorrow";
  return "";
}
