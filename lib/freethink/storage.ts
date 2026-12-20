import { empty, type Planner } from "./model";
const key = "freethink.planner.v1";
export async function getPlanner(): Promise<{
  data: Planner;
  version: number;
}> {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : { data: empty, version: 0 };
}
export async function storePlanner(data: Planner, version: number) {
  const current = await getPlanner();
  if (current.version !== version)
    throw new Error("This planner changed in another tab. Please refresh.");
  localStorage.setItem(key, JSON.stringify({ data, version: version + 1 }));
  return version + 1;
}
import type { Sealed } from "./profile";
export const hosted = false;
export async function readProfile(lookup: string): Promise<Sealed | null> {
  const raw = localStorage.getItem("freethink.profile." + lookup);
  return raw ? JSON.parse(raw) : null;
}
export async function writeProfile(lookup: string, data: Sealed) {
  const found = await readProfile(lookup);
  if ((found?.version || 0) !== data.version)
    throw new Error(
      data.version
        ? "Profile changed in another tab. Please refresh."
        : "A profile already uses that login. Choose Log in.",
    );
  const version = data.version + 1;
  localStorage.setItem(
    "freethink.profile." + lookup,
    JSON.stringify({ ...data, version }),
  );
  return version;
}
export async function deleteProfile(
  lookup: string,
  version: number,
  salt: string,
) {
  const found = await readProfile(lookup);
  if (!found || found.version !== version || found.salt !== salt)
    throw new Error("Profile changed. Please log in again.");
  localStorage.removeItem("freethink.profile." + lookup);
}
export async function eraseAll() {
  for (const name of Object.keys(localStorage)) {
    if (name === key || /^freethink\.profile\.[0-9a-f]{64}$/.test(name))
      localStorage.removeItem(name);
  }
}
