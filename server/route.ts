import { env } from "cloudflare:workers";
import { z } from "zod";

import { empty } from "../lib/freethink/model";
import { json, owner, storageRequest } from "./policy";
export const dynamic = "force-dynamic";
const key = z.string().min(1).max(96),
  title = z.string().trim().min(1).max(500);
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine(
    (s) =>
      Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s),
  );
const data = z
  .strictObject({
    acceptance: z
      .strictObject({
        terms: date,
        privacy: date,
        acceptedAt: z.iso.datetime(),
      })
      .optional(),
    paused: z.boolean(),
    timezone: z.string().refine((s) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: s });
        return Boolean(s);
      } catch {
        return false;
      }
    }),
    courses: z.array(
      z.strictObject({
        id: key,
        name: title,
        outlinesOnly: z.boolean().optional(),
        color: z.string().regex(/^#[\da-fA-F]{6}$/),
        materials: z.array(
          z.strictObject({
            id: key,
            title,
            text: z.string(),
            syllabus: z.boolean(),
          }),
        ),
      }),
    ),
    items: z.array(
      z.strictObject({
        id: key,
        course: key,
        title,
        date: date.or(z.literal("")),
        points: z.number().nonnegative().optional(),
        duration: z.number().positive().optional(),
        through: date.optional(),
        timing: z
          .enum(["ongoing", "undated", "tentative", "week", "conflict"])
          .optional(),
        time: z.string().regex(/^(?:([01]\d|2[0-3]):[0-5]\d)?$/),
        kind: z.enum(["Assignment", "Quiz", "Exam", "Reading", "Course"]),
        details: z.string(),
        done: z.boolean(),
        draft: z.string().optional(),
        starter: z.string().optional(),
      }),
    ),
  })
  .refine((p) => {
    const courses = new Set(p.courses.map((course) => course.id));
    return p.items.every((item) => courses.has(item.course));
  });
export async function GET(req: Request) {
  const access = await storageRequest(req, "GET", await owner());
  if (access instanceof Response) return access;
  const { user } = access;
  const read = () =>
    env
      .DB!.prepare("SELECT version,data FROM planners WHERE user=?")
      .bind(user)
      .first<{ version: number; data: string }>();
  const row = await read();
  return json(
    row
      ? { version: row.version, data: JSON.parse(row.data) }
      : { version: 0, data: empty },
  );
}
export async function PUT(req: Request) {
  const access = await storageRequest(req, "PUT", await owner());
  if (access instanceof Response) return access;
  const { user } = access;
  const parsed = z
    .strictObject({ version: z.number().int().nonnegative(), data })
    .safeParse(access.body);
  if (!parsed.success)
    return json({ error: "Check class names, titles, dates and times." }, 400);
  const { version, data: plan } = parsed.data;
  const body = JSON.stringify(plan);
  if (new TextEncoder().encode(body).length > 1800000)
    return json(
      {
        error:
          "Your planner is full. Shorten the text or remove older material first.",
      },
      413,
    );
  const result =
    version === 0
      ? await env
          .DB!.prepare(
            "INSERT OR IGNORE INTO planners (user,version,data) VALUES (?,1,?)",
          )
          .bind(user, body)
          .run()
      : await env
          .DB!.prepare(
            "UPDATE planners SET data=?,version=version+1 WHERE user=? AND version=?",
          )
          .bind(body, user, version)
          .run();
  if (!result.meta.changes)
    return json(
      {
        error:
          "This planner changed in another tab. Copy any edits and refresh to see the latest version.",
      },
      409,
    );
  return json({ version: version + 1 });
}

export async function DELETE(req: Request) {
  const access = await storageRequest(req, "DELETE", await owner());
  if (access instanceof Response) return access;
  const { user } = access;
  await env.DB!.batch([
    env
      .DB!.prepare("DELETE FROM profiles WHERE json_extract(key,'$[0]')=?")
      .bind(user),
    env.DB!.prepare("DELETE FROM planners WHERE user=?").bind(user),
  ]);
  return json({ deleted: true });
}
