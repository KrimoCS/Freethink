import type { Planner } from "./model";
export async function getPlanner(): Promise<{
  data: Planner;
  version: number;
}> {
  const res = await fetch("/api/workspace", { cache: "no-store" });
  if (!res.ok)
    throw new Error("Couldn’t open the planner. Please refresh to try again.");
  return res.json();
}
export async function storePlanner(data: Planner, version: number) {
  const res = await fetch("/api/workspace", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data, version }),
  });
  const result = (await res.json()) as { version: number; error?: string };
  if (!res.ok)
    throw new Error(result.error || "Couldn’t save your work. Try again.");
  return result.version as number;
}
import type { Sealed } from "./profile";
export const hosted = true;
async function profileRequest(input: Record<string, unknown>) {
  const res = await fetch("/api/profiles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const result = (await res.json()) as {
    record: Sealed | null;
    version: number;
    error?: string;
  };
  if (!res.ok)
    throw new Error(
      result.error || "Could not access your profile. Try again.",
    );
  return result;
}
export async function readProfile(lookup: string) {
  return (await profileRequest({ action: "read", lookup })).record;
}
export async function writeProfile(lookup: string, data: Sealed) {
  return (await profileRequest({ action: "write", lookup, ...data })).version;
}
export async function deleteProfile(
  lookup: string,
  version: number,
  salt: string,
) {
  await profileRequest({ action: "delete", lookup, version, salt });
}
export async function eraseAll() {
  const result = await fetch("/api/workspace", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: "erase-my-planners" }),
  });
  if (!result.ok || !((await result.json()) as { deleted?: boolean }).deleted)
    throw new Error(
      "Could not delete your data. Please check your site session and try again.",
    );
}
