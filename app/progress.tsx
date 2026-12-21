import type { Deadline } from "../lib/freethink/model";
import { urgency } from "../lib/freethink/model";

export function Progress({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}) {
  return (
    <div
      className="track"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={total}
    >
      <div style={{ transform: `scaleX(${value / total})` }} />
    </div>
  );
}

export function DeadlineProgress({
  items,
  today,
}: {
  items: Deadline[];
  today: string;
}) {
  const done = items.filter((d) => d.done).length;
  const late = items.filter((d) => urgency(d, today) === "Past due").length;
  const due = items.filter((d) => urgency(d, today) === "Due today").length;
  if (!items.length) return null;
  return (
    <div className="completion">
      <div className="progressText" aria-live="polite" aria-atomic="true">
        <strong>
          {done} of {items.length} complete
        </strong>
        {late > 0 && <span className="warn">{late} past due</span>}
        {due > 0 && <span>{due} due today</span>}
      </div>
      <Progress
        value={done}
        total={items.length}
        label="Deadlines completed for the selected classes"
      />
    </div>
  );
}
