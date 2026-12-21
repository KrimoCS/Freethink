import type { Deadline, Kind } from "./model";
const months = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const m =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const datePattern = new RegExp(
  "\\b(?:20\\d{2}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[/-]\\d{1,2}(?:[/-](?:20)?\\d{2})?|" +
    m +
    "\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:(?:,\\s*|\\s+)(?:20\\d\\d|[2-9]\\d(?!:)))?|\\d{1,2}(?:st|nd|rd|th)?\\s+" +
    m +
    "\\.?(?:,?\\s+20\\d\\d)?)\\b",
  "gi",
);
const week = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const dayName =
  /\b(?:sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?)s?\b\.?/gi;
const times =
  /\b(?:noon|midnight|(?:[01]?\d|2[0-3])(?::[0-5]\d\s*(?:[ap]\.?\s?m\.?)?|\s*[ap]\.?\s?m\.?))(?=\W|$)/i;
const deliverable =
  /\b(quiz(?:zes)?|test|exam(?:ination)?s?|mid[- ]?term|finals?|problem\s*sets?|labs?|report|project|presentation|homework|hw|assignment|worksheet|proposal|reflection|paper|portfolio|discussion|post|essay|journal|review|readings?|draft|exercise|response|read|assessment|case study|submission|bibliography|checkpoint|research|due|submit|deadline|deliverable|write[- ]?up|milestone|pset|practice)\b/i;
const skip =
  /\b(no class|class cancelled|holiday|office hours|spring break|fall break|thanksgiving|withdrawal|drop date|last day to|registration|semester begins|classes begin|first day of class|recess|university closed)\b/i;
export type Parsed = {
  title: string;
  kind: Kind;
  date: string;
  time: string;
  details: string;
  warning: string;
  checked: boolean;
  source: string;
  timing?: Deadline["timing"];
  points?: number;
  through?: string;
};
const pad = (i: number) => String(i).padStart(2, "0");
function parseDate(s: string, year: number) {
  let month, day, y;
  if (/[a-z]/i.test(s)) {
    const parts = s
      .replace(/(\d)(?:st|nd|rd|th)/i, "$1")
      .toLowerCase()
      .match(/[a-z]+|\d+/g)!;
    const mIndex = /[a-z]/.test(parts[0]) ? 0 : 1;
    month = months.indexOf(parts[mIndex].slice(0, 3)) + 1;
    day = +parts[1 - mIndex];
    y = +parts[2];
  } else {
    const a = s.split(/[./-]/).map(Number);
    if (a[0] > 1000) [y, month, day] = a;
    else [month, day, y] = a;
  }
  const exact = !!y;
  y = y ? (y < 100 ? 2000 + y : y) : year;
  const value = y + "-" + pad(month) + "-" + pad(day);
  return {
    value:
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value)
        ? value
        : "",
    month,
    y,
    exact,
    day,
  };
}
function clock(line: string) {
  const t = line.match(times)?.[0]?.toLowerCase();
  if (!t) return "";
  if (t === "noon") return "12:00";
  if (t === "midnight") return "00:00";
  let h = parseInt(t);
  if (/[ap]/.test(t)) {
    if (h > 12) return "";
    h = (h % 12) + (t.includes("p") ? 12 : 0);
  }
  return pad(h) + ":" + (t.match(/:(\d\d)/)?.[1] || "00");
}
const trim = (s: string) =>
  s.replace(/^[\s•·→➜*|#,.:"'()–—_-]+|[\s|*:,.–—-]+$/g, "").trim();
function label(raw: string) {
  let s = raw
    .replace(datePattern, " ")
    .replace(dayName, " ")
    .replace(new RegExp(times.source, "ig"), " ")
    .replace(/^\s*(?:week|wk)\.?\s*#?\d+[:. ]*/i, "")
    .replace(
      /\b(?:due(?:\s+(?:date|on|by|at))?|deadline|submit(?:ted)?(?:\s+(?:on|by|at))?|before|by|at|on|from|tbd|tba|tentative|tentatively|every|weekly|each|through|until)\b/gi,
      " ",
    )
    .replace(/\b(EST|EDT|ET|PST|PDT|PT|CST|CDT|CT|MST|MDT|MT)\b/g, " ")
    .replace(/\(\s*\)/g, " ")
    .replace(/\s+/g, " ");
  return trim(s)
    .replace(/\s{2,}/g, " ")
    .slice(0, 470);
}
export function yearFromText(s: string, fallback: number) {
  const term = s.match(
    /(?:fall|spring|summer|winter|semester|syllabus)\s*[-,:]?\s*(20\d{2})/i,
  );
  return +(term?.[1] || s.match(/\b20\d\d\b/)?.[0] || fallback);
}
export function courseName(s: string) {
  const first = s
    .split(/\r?\n/)
    .slice(0, 15)
    .map((x) => trim(x.replace(/\s+/g, " ")));
  const code = first.find(
    (x) =>
      x.length < 130 &&
      /\b[A-Z]{2,7}[- ]?\d{3,4}[A-Z]?\b/.test(x) &&
      !/\b(spring|fall|summer|winter|term|year|week|exam)\b/i.test(x) &&
      !x.match(datePattern),
  );
  const line =
    code ||
    first.find(
      (x) =>
        /^[A-Za-z]{2,7}[- ]?\d{3,4}[A-Za-z]?\b/.test(x) &&
        !/^(?:Spring|Fall|Winter|Summer|Term|Year|Week|Exam)\b/i.test(x),
    ) ||
    first.find((x) => /^course(?: name| title)?\s*[:-]/i.test(x)) ||
    first.find(
      (x) =>
        x.length >= 3 &&
        x.length < 75 &&
        !deliverable.test(x) &&
        !x.match(datePattern) &&
        !/\d{4}|@|syllabus$|^prof/i.test(x),
    ) ||
    "";
  return trim(
    line
      .replace(/^course(?: name| title)?\s*[:\-]\s*/i, "")
      .replace(/\b(syllabus|(?:spring|winter|fall|summer)\s*20\d\d).*$/i, ""),
  ).slice(0, 120);
}
function kindFor(s: string): Kind {
  if (/\bquiz(?:zes)?\b/i.test(s)) return "Quiz";
  if (
    /\b(exam(?:ination)?s?|test|mid[- ]?term|finals?)\b/i.test(s) &&
    !/\b(paper|discussion|project|draft|proposal|review|presentation|portfolio|essay|report|assignment|reflection|practice|guide|problem set)\b/i.test(
      s,
    )
  )
    return "Exam";
  return "Assignment";
}
export function scan(text: string, startYear: number) {
  const weekly = scanWeekly(text, startYear);
  if (weekly) return weekly;
  let year = startYear,
    last = 0;
  const rows: Parsed[] = [],
    seen = new Set<string>();
  const heading = courseName(text.slice(0, 800));
  const lines = text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .split(/\n|;\s*(?=\S)/)
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  function push(
    raw: string,
    when: string,
    source: string,
    warning = "",
    at = clock(raw),
  ) {
    const cleaned = label(raw);
    const options = cleaned
      .split(/\s*(?:\s&\s|\s\+\s|\band\b|[,|•])\s*/i)
      .map(trim)
      .filter(Boolean);
    const titles =
      options.length > 1 && options.every((t) => deliverable.test(t))
        ? options
        : [cleaned];
    for (const title of titles) {
      const name = title || "Untitled deadline";
      const key = (when + " " + at + " " + name).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const alert = !when
        ? "Set a date"
        : !title
          ? "Add a title"
          : warning || (!deliverable.test(source) ? "Check this date" : "");
      rows.push({
        source,
        title: name,
        kind: kindFor(name),
        date: when,
        time: at,
        details: "",
        warning: alert,
        checked: !alert,
      });
    }
  }
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (skip.test(line) && !/\b(due|submit)\b/i.test(line)) continue;
    if (line === heading && i === 0 && !line.match(datePattern)) continue;
    const next = lines[i + 1];
    if (
      !line.match(datePattern) &&
      next?.match(datePattern) &&
      deliverable.test(line) &&
      (!label(next) || /^due\b/i.test(next))
    )
      line += " " + lines[++i];
    else if (
      !label(line) &&
      line.match(datePattern) &&
      next &&
      deliverable.test(next) &&
      !next.match(datePattern)
    )
      line += " " + lines[++i];
    const ds = Array.from(line.matchAll(datePattern));
    if (!ds.length) {
      if (!rows.length && /\b(spring|summer|winter|fall)\b/i.test(line))
        continue;
      if (
        /\b(tba|tbd|to be announced|to be determined|due (?:every|each|next)|every (?:mon|tue|wed|thu|fri|sat|sun))\w*\b/i.test(
          line,
        ) &&
        deliverable.test(line)
      ) {
        push(line, "", line);
        continue;
      }
      const row = rows.at(-1);
      if (
        row &&
        row.details.length < 1400 &&
        (/^(?:discuss|analy[sz]e|write|read|compare|describe|explain|calculate|create|outline|reflect|prepare|identify|prompt|submit|include|use|consider|address|examine|focus|instructions|show|your|answer|requirements)\b/i.test(
          line,
        ) ||
          (/\?$/.test(line) && line.length > 15))
      )
        row.details = [row.details, line].filter(Boolean).join("\n");
      continue;
    }
    const dates = ds.map((match) => {
      let d = parseDate(match[0], year);
      if (!d.exact && last >= 10 && d.month <= 3)
        d = parseDate(match[0], year + 1);
      if (d.value) {
        year = d.y;
        last = d.month;
      }
      return d.value;
    });
    const tentative =
      /\b(tentative|tbd|subject to change|approximate|tba|provisional)\b/i.test(
        line,
      )
        ? "Verify tentative date"
        : "";
    const days = week
      .map((w, k) => (new RegExp("\\b" + w + "s?\\b", "i").test(line) ? k : -1))
      .filter((k) => k >= 0);
    if (
      days.length &&
      /\b(every|each|weekly|mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays)\b/i.test(
        line,
      )
    ) {
      if (
        dates.length === 2 &&
        dates.every(Boolean) &&
        dates[1] >= dates[0] &&
        Date.parse(dates[1]) - Date.parse(dates[0]) <= 366 * 864e5
      ) {
        let count = 0;
        for (
          let d = Date.parse(dates[0]);
          d <= Date.parse(dates[1]);
          d += 864e5
        ) {
          if (days.includes(new Date(d).getUTCDay())) {
            push(line, new Date(d).toISOString().slice(0, 10), line, tentative);
            count++;
          }
        }
        if (count) continue;
      }
      push(line, dates[0], line, "Check the repeating dates");
      continue;
    }
    if (dates.length === 1) {
      const range = /^\s*[-–—]\s*\d{1,2}\b/.test(
        line.slice(ds[0].index! + ds[0][0].length),
      );
      const timeAmbiguous = /\bat\s+\d{1,2}\b/i.test(line) && !clock(line);
      push(
        line,
        dates[0],
        line,
        tentative ||
          (range ? "Check date range" : timeAmbiguous ? "Check the time" : ""),
      );
      continue;
    }
    const pieces = ds.map((match, k) =>
      line.slice(
        match.index! + match[0].length,
        ds[k + 1]?.index ?? line.length,
      ),
    );
    const pre = line.slice(0, ds[0].index);
    const between = pieces[0].trim();
    const range =
      dates.length === 2 &&
      (/^(?:-|to|–|—|until|through|thru|,?\s*(?:closes|due)(?: on)?)$/i.test(
        between,
      ) ||
        /\b(opens|available)\b/i.test(pre));
    if (range) {
      push(line, dates[1], line, "Check date range");
      continue;
    }
    if (
      pieces
        .slice(0, -1)
        .every((v) => !label(v) || /^(and|or|&|,)$/.test(label(v)))
    ) {
      dates.forEach((d) =>
        push(line, d, line, tentative || "Check multiple dates"),
      );
      continue;
    }
    const leading = !!label(pre) && !deliverable.test(pieces.at(-1) || "");
    const clauses = pieces.map((piece, k) => {
      if (k === pieces.length - 1) return { time: clock(piece), title: "" };
      const time = piece.match(times);
      const head =
        time && time.index !== undefined ? piece.slice(0, time.index) : "";
      if (time && !label(head))
        return {
          time: clock(time[0]),
          title: piece.slice(time.index! + time[0].length),
        };
      return { time: "", title: piece };
    });
    dates.forEach((d, k) => {
      const raw = leading ? (k === 0 ? pre : clauses[k - 1].title) : pieces[k];
      push(
        raw,
        d,
        line,
        tentative,
        leading ? clauses[k].time || clock(raw) : clock(raw),
      );
    });
  }
  return rows;
}
// Keep the dates in a "Week of" table separate from assignments within each week.
function scanWeekly(text: string, year: number): Parsed[] | null {
  const lines = text.split(/\r?\n/);
  const header = lines.findIndex((line) =>
    /^\s*week\s+of\s*:?\s*\|/i.test(line),
  );
  if (header < 0) return null;
  const blocks = lines
    .slice(header + 1)
    .filter(
      (line) => line.includes("|") && line.split("|")[0].match(datePattern),
    );
  if (!blocks.length) return null;
  const plan: Parsed[] = [];
  const meeting = lines
    .slice(0, header)
    .find(
      (s) =>
        /\b(?:mo(?:n)?we(?:d)?|mwf?|tuth|tth|mon(?:day)?s?\s+(?:and|&)\s+wed(?:nesday)?s?)\b/i.test(
          s,
        ) &&
        !/\boffice|zoom\b/i.test(s) &&
        clock(s),
    );
  const credits = lines
    .slice(0, header)
    .map((line) => line.split("|").map((s) => s.trim()))
    .filter(
      (parts) => parts.length >= 2 && /^\d{1,3}$/.test(parts[0]) && parts[1],
    );
  const rank = (s: string) => s.replace(/[#.\s-]+/g, "").toLowerCase();
  const base = (s: string) =>
    s.match(
      /\b(?:writing\s+assignment|assignment|exam|quiz|test|homework|lab|project)\s*#?\s*\d+\b/i,
    )?.[0];
  const add = (
    source: string,
    title: string,
    kind: Kind,
    date: string,
    time: string,
    details: string,
    timing?: Parsed["timing"],
    points?: number,
    through?: string,
  ) => {
    const warning =
      timing === "tentative"
        ? "Tentative"
        : timing === "week"
          ? "Week only"
          : timing === "undated"
            ? "Date TBA"
            : timing === "ongoing"
              ? "Ongoing"
              : "";
    const key = rank(base(title) || title);
    const old = plan.find(
      (r) =>
        r.kind === kind &&
        rank(base(r.title) || r.title) === key &&
        (r.date === date || !!base(title)),
    );
    if (old) {
      if (old.date !== date) {
        const other = old.date;
        if ((time && !old.time) || date < old.date)
          Object.assign(old, { date, time, title, source });
        old.timing = "conflict";
        old.warning = "Conflicting dates";
        old.details = [
          old.details,
          details,
          "Verify dates " + other + " and " + date + ".",
        ].join("\n");
      }
      return;
    }
    plan.push({
      title,
      kind,
      date,
      time,
      details,
      timing,
      points,
      through,
      source,
      checked: true,
      warning,
    });
  };
  let start = "";
  for (const line of blocks) {
    const [left, ...cells] = line.split("|");
    const raw = left.match(datePattern)?.[0];
    if (!raw) continue;
    const anchor = parseDate(raw, year).value;
    if (!anchor) continue;
    const parts = cells
      .join(" • ")
      .split(/\s*•\s*/)
      .map(trim)
      .filter(Boolean);
    const title = parts[0] || "";
    if (/^(last|final)\s+day of class/i.test(title)) {
      add(line, title, "Course", anchor, "", title);
      continue;
    }
    const weekMatch = title.match(/^week\s*(\d+)\b/i);
    if (!start && weekMatch && weekMatch[1] === "1") {
      start = anchor;
      add(
        left,
        "First week of classes",
        "Course",
        anchor,
        "",
        "Start of the course schedule.",
      );
    }
    const homework: string[] = [];
    for (const part of parts) {
      const origin = part.replace(
        /(?:chapter|section|chapters|§)\s*\d+\s*[-–]\s*\d+/gi,
        "chapter",
      );
      const dates = (origin.match(datePattern) || [])
        .map((s) => parseDate(s, +anchor.slice(0, 4)).value)
        .filter(Boolean);
      if (
        /\b(no class|break|holiday)\b/i.test(part) &&
        dates.length &&
        !deliverable.test(part)
      ) {
        add(
          part,
          trim(
            part
              .replace(datePattern, "")
              .replace(/^note\s*:\s*/i, "")
              .replace(/\bfrom\s*[-–—]\s*(?:for the)?\s*/i, " · "),
          ) || "No class",
          "Course",
          dates[0],
          "",
          part,
          undefined,
          undefined,
          dates[1],
        );
        continue;
      }
      if (/date (?:to be announced|tba|tbd)/i.test(part) && !dates.length) {
        add(
          part,
          trim(part.split(/[–—-]/)[0]),
          kindFor(part),
          anchor,
          "",
          part,
          "week",
        );
        continue;
      }
      if (dates.length && deliverable.test(part)) {
        const number = base(part);
        const clean = trim(
          part.split(
            /\s*[—–]\s*|\s+-\s+|[\s:]+(?:due|on|take|by|to be submitted)\b/i,
          )[0],
        );
        const name = (number || label(clean) || label(part)).replace(
          /\s+#\s*(\d+)/,
          " #$1",
        );
        const kind = kindFor(name),
          warn = /\b(tentative|provisional|subject to change)\b/i.test(part);
        const inClass =
          meeting && /\bin[- ]class\b/i.test(part) && !clock(part);
        add(
          part,
          name,
          kind,
          dates.at(-1)!,
          inClass ? clock(meeting) : clock(part),
          part +
            (inClass
              ? "\nTime based on the class meeting. Confirm with the instructor."
              : ""),
          warn || inClass ? "tentative" : undefined,
        );
      } else homework.push(part);
    }
    if (weekMatch) {
      const subject = trim(
        title.replace(
          /^week\s*\d+\s*[-:—–]*\s*(?:classroom|lecture)?\s*[:—–-]*/i,
          "",
        ),
      ).slice(0, 95);
      add(
        title,
        "Week " + weekMatch[1] + (subject ? " · " + subject : ""),
        "Reading",
        anchor,
        "",
        homework.join("\n"),
        "week",
      );
    }
  }
  for (const [pt, label, info] of credits) {
    const k = rank(base(label) || label);
    const match = plan.find(
      (r) =>
        rank(base(r.title) || r.title) === k ||
        (/\bfinal\b/i.test(label) &&
          r.kind === "Exam" &&
          /\bfinal\b/i.test(r.title)) ||
        (/discussion/i.test(label) && /discussion/i.test(r.title)) ||
        (/report/i.test(label) &&
          /report/i.test(r.title) &&
          rank(label).slice(0, 4) === rank(r.title).slice(0, 4)),
    );
    if (match) {
      match.points = +pt;
      if (info && !match.details.includes(info)) match.details += "\n" + info;
    } else if (/\battendance\b/i.test(label))
      add(label, label, "Course", "", "", info || label, "ongoing", +pt);
    else if (deliverable.test(label))
      add(label, label, kindFor(label), "", "", info || label, "undated", +pt);
  }
  return plan.length ? plan : null;
}
