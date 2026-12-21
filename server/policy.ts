// Replace only with a verified server-side session lookup for a hosted build.
export async function owner(): Promise<string | null> {
  return null;
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });

type Method = "GET" | "PUT" | "DELETE" | "POST";

// The envelope includes up to 1,800,000 bytes of planner or profile data.
async function readBody(req: Request, limit: number) {
  const tooLarge = () => json({ error: "Request too large." }, 413);
  const invalid = () => json({ error: "Invalid JSON request." }, 400);
  const length = req.headers.get("content-length");
  if (length !== null && !/^\d+$/.test(length)) return invalid();
  if (Number(length) > limit) return tooLarge();
  const reader = req.body?.getReader();
  if (!reader) return invalid();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "",
    bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel().catch(() => {});
        return tooLarge();
      }
      text += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(text + decoder.decode());
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : invalid();
  } catch {
    return invalid();
  } finally {
    reader.releaseLock();
  }
}

// Check the entire envelope before any database operation. The adapters
// validate individual field values and nested planner data with Zod.
function validFields(method: Method, body: Record<string, unknown>) {
  const only = (...keys: string[]) =>
    Object.keys(body).length === keys.length &&
    keys.every((key) => Object.hasOwn(body, key));
  if (method === "PUT") return only("version", "data");
  if (method === "DELETE")
    return only("confirm") && body.confirm === "erase-my-planners";
  if (method !== "POST") return false;
  switch (body.action) {
    case "read":
      return only("action", "lookup");
    case "delete":
      return only("action", "lookup", "version", "salt");
    case "write":
      return only("action", "lookup", "version", "salt", "nonce", "sealed");
    default:
      return false;
  }
}

export async function storageRequest(
  req: Request,
  method: Method,
  user: string | null,
) {
  if (typeof user !== "string" || !user.trim())
    return json({ error: "Please sign in to access your planner." }, 401);
  const url = new URL(req.url);
  const path = method === "POST" ? "/api/profiles" : "/api/workspace";
  if (req.method !== method || url.pathname !== path || url.search || url.hash)
    return json({ error: "Invalid storage request." }, 400);

  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  if (
    (site !== null && site !== "same-origin") ||
    (origin !== null && origin !== url.origin) ||
    (method !== "GET" && !origin && !site)
  )
    return json({ error: "Open Freethink to access your planner." }, 403);
  if (method === "GET") return { user, body: {} as Record<string, unknown> };

  const type = req.headers.get("content-type") ?? "";
  const jsonType = /^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i;
  if (!jsonType.test(type))
    return json({ error: "Expected a JSON request." }, 415);
  const body = await readBody(req, method === "DELETE" ? 1024 : 1_804_096);
  if (body instanceof Response) return body;
  if (!validFields(method, body))
    return json({ error: "Invalid storage request." }, 400);
  return { user, body };
}
