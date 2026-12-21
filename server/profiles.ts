import { env } from "cloudflare:workers";
import { z } from "zod";
import { json, owner, storageRequest } from "./policy";

export const dynamic = "force-dynamic";
const lookup = z.string().regex(/^[0-9a-f]{64}$/);
const base = z.object({
  lookup,
  salt: z.string().regex(/^[a-f0-9]{32}$/),
  version: z.number().int().nonnegative(),
});
const record = base.extend({
  nonce: z.string().regex(/^[a-f0-9]{24}$/),
  sealed: z
    .string()
    .min(24)
    .max(1800000)
    .regex(/^[a-zA-Z0-9+/]+={0,2}$/),
});
export async function POST(req: Request) {
  const access = await storageRequest(req, "POST", await owner());
  if (access instanceof Response) return access;
  const { user, body } = access;
  if (!lookup.safeParse(body.lookup).success)
    return json({ error: "Invalid profile." }, 400);
  const key = JSON.stringify([user, body.lookup]);
  if (body.action === "read") {
    const found = await env
      .DB!.prepare(
        "SELECT salt, nonce, sealed, version FROM profiles WHERE key=?",
      )
      .bind(key)
      .first();
    return json({ record: found });
  }
  if (body.action === "delete") {
    const request = base.safeParse(body);
    if (!request.success)
      return json({ error: "Check the selected profile." }, 400);
    const result = await env
      .DB!.prepare("DELETE FROM profiles WHERE key=? AND version=? AND salt=?")
      .bind(key, request.data.version, request.data.salt)
      .run();
    if (!result.meta.changes)
      return json(
        { error: "This profile changed. Log in again before deleting." },
        409,
      );
    return json({ deleted: true });
  }
  const parsed = record.safeParse(body);
  if (!parsed.success || body.action !== "write")
    return json({ error: "Profile data is too large or invalid." }, 400);
  const { version, salt, nonce, sealed } = parsed.data;
  const result =
    version === 0
      ? await env
          .DB!.prepare(
            "INSERT OR IGNORE INTO profiles (key,salt,nonce,sealed,version) VALUES (?,?,?,?,1)",
          )
          .bind(key, salt, nonce, sealed)
          .run()
      : await env
          .DB!.prepare(
            "UPDATE profiles SET version=version+1,nonce=?,sealed=? WHERE key=? AND salt=? AND version=?",
          )
          .bind(nonce, sealed, key, salt, version)
          .run();
  if (!result.meta.changes)
    return json(
      {
        error: version
          ? "Profile updated elsewhere. Copy unsaved work and log in again."
          : "A profile already uses that login. Choose Log in.",
      },
      409,
    );
  return json({ version: version + 1 });
}
