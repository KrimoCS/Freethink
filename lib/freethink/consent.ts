export const POLICY_VERSION = "2026-12-19";
export const MIN_PASSWORD = 8;
export const STORAGE_KEY = "freethink.privacy.v1";
const lifetime = 180 * 86400000;
export type Mode = "Syllabus" | "Study material";
export type Choice = { optional: boolean; expires: number; mode?: Mode };
export function passwordTooShort(password: string) {
  return Array.from(password).length < MIN_PASSWORD;
}
export function checkSignup(
  password: string,
  confirm: string,
  terms: boolean,
  privacy: boolean,
) {
  if (passwordTooShort(password))
    throw Error("Choose a password with at least eight characters.");
  if (password !== confirm) throw Error("Passwords don’t match.");
  if (!terms || !privacy)
    throw Error(
      "Accept the terms and acknowledge the privacy notice to sign up.",
    );
  return {
    terms: POLICY_VERSION,
    privacy: POLICY_VERSION,
    acceptedAt: new Date().toISOString(),
  };
}
export function chooseStorage(
  optional: boolean,
  mode: Mode,
  now = Date.now(),
): Choice {
  const expires = now + lifetime;
  return optional ? { optional, expires, mode } : { optional, expires };
}
export function readChoice(storage: Storage, now = Date.now()): Choice | null {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const { expires, optional, mode } = JSON.parse(raw);
    if (
      typeof optional === "boolean" &&
      Number.isFinite(expires) &&
      expires > now &&
      expires <= now + lifetime
    ) {
      return optional && ["Syllabus", "Study material"].includes(mode)
        ? { expires, optional, mode }
        : { expires, optional };
    }
  } catch {}
  storage.removeItem(STORAGE_KEY);
  return null;
}
export function saveMode(storage: Storage, mode: Mode) {
  const choice = readChoice(storage);
  if (choice?.optional)
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...choice, mode }));
}

export const ACCESS_KEY = "freethink.access.v1";
export type AgeBand = "" | "child" | "teen" | "adult";
export type AccessMode = "blocked" | "restricted" | "standard";
export function accessFor(band: AgeBand, guardian: boolean): AccessMode | null {
  if (band === "child") return "blocked";
  if (band === "teen" && guardian) return "restricted";
  return band === "adult" ? "standard" : null;
}
