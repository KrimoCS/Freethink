import { env } from "cloudflare:workers";
import { z } from "zod";

import { empty } from "../lib/freethink/model";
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
  .object({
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
      z.object({
        id: key,
        name: title,
        outlinesOnly: z.boolean().optional(),
        color: z.string().regex(/^#[\da-fA-F]{6}$/),
        materials: z.array(
          z.object({ id: key, title, text: z.string(), syllabus: z.boolean() }),
        ),
      }),
    ),
    items: z.array(
      z.object({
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
  .refine((p) =>
    p.items.every((item) => p.courses.some((c) => c.id === item.course)),
  );
const json = (v: unknown, status = 200) =>
  Response.json(v, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
// Connect to a verified user session on your server before enabling persistence.
async function owner(): Promise<string | null> {
  return null;
}
export async function GET() {
  const user = await owner();
  if (!user)
    return json({ error: "Please sign in to open your planner." }, 401);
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
  const user = await owner();
  if (!user) return json({ error: "Please sign in to save changes." }, 401);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({ error: "Use your Freethink planner to make changes." }, 403);
  const parsed = z
    .object({ version: z.number().int().nonnegative(), data })
    .safeParse(await req.json().catch(() => null));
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
  const user = await owner();
  if (!user)
    return json({ error: "Sign in to the site to delete saved data." }, 401);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({ error: "Use the planner to delete data." }, 403);
  const body = (await req.json().catch(() => null)) as {
    confirm?: string;
  } | null;
  if (body?.confirm !== "erase-my-planners")
    return json({ error: "Confirm the deletion." }, 400);
  await env.DB!.batch([
    env
      .DB!.prepare("DELETE FROM profiles WHERE json_extract(key,'$[0]')=?")
      .bind(user),
    env.DB!.prepare("DELETE FROM planners WHERE user=?").bind(user),
  ]);
  return json({ deleted: true });
}
