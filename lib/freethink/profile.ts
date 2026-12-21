import type { Planner } from "./model";
export type Sealed = {
  salt: string;
  nonce: string;
  sealed: string;
  version: number;
};
export type Profile = {
  label: string;
  lookup: string;
  salt: string;
  key: CryptoKey;
};
const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) =>
  new Uint8Array((s.match(/../g) || []).map((v) => parseInt(v, 16)));
const random = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
function b64(data: Uint8Array) {
  let s = "";
  for (let i = 0; i < data.length; i += 8192)
    s += String.fromCharCode(...data.subarray(i, i + 8192));
  return btoa(s);
}
export function identifier(value: string, phone: boolean) {
  if (value.length > 254 || /[\x00-\x1f\x7f]/.test(value))
    throw new Error(
      phone ? "Enter a valid phone number." : "Enter a valid email address.",
    );
  if (phone) {
    if (!/^\+?[0-9\s().-]+$/.test(value.trim()))
      throw new Error("Enter a phone number with a country code.");
    const digits = value.replace(/\D/g, "");
    const code =
      !value.trim().startsWith("+") && digits.length === 10
        ? "1" + digits
        : digits;
    if (
      !/^[1-9]\d{7,14}$/.test(code) ||
      (!value.trim().startsWith("+") && digits.length !== 10)
    )
      throw new Error("Enter a US number or include + and your country code.");
    return "+" + code;
  }
  // Validate independently of the browser's email input, before deriving a lookup.
  const email = value.trim();
  const [local, domain, extra] = email.split("@");
  if (
    extra !== undefined ||
    !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) ||
    !domain?.includes(".") ||
    !domain.split(".").every((part) =>
      /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(part),
    )
  )
    throw new Error("Enter a valid email address.");
  return email.toLowerCase();
}
// Copy only planner fields. Browser data must never supply account attributes.
export function newProfilePlanner(
  plan: Planner,
  copy: boolean,
  acceptance: NonNullable<Planner["acceptance"]>,
): Planner {
  return {
    courses: copy ? plan.courses : [],
    items: copy ? plan.items : [],
    timezone: plan.timezone,
    paused: plan.paused,
    acceptance,
  };
}
export async function profileId(label: string) {
  if (!crypto.subtle)
    throw new Error("Please open Freethink over HTTPS to access profiles.");
  return hex(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        encoder.encode("freethink-profile-v1:" + label),
      ),
    ),
  );
}
export async function profileKey(
  label: string,
  password: string,
  salt = random(16),
): Promise<Profile> {
  const lookup = await profileId(label);
  const input = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt: unhex(salt) },
    input,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { label, lookup, salt, key };
}
export async function seal(
  p: Profile,
  data: Planner,
  version: number,
): Promise<Sealed> {
  const nonce = random(12);
  const bytes = encoder.encode(JSON.stringify(data));
  if (bytes.byteLength > 1349900)
    throw new Error(
      "This profile is full. Shorten your course materials before saving.",
    );
  const sealed = b64(
    new Uint8Array(
      await crypto.subtle.encrypt(
        {
          name: "AES-GCM",
          iv: unhex(nonce),
          additionalData: encoder.encode(p.lookup),
        },
        p.key,
        bytes,
      ),
    ),
  );
  return { nonce, sealed, salt: p.salt, version };
}
export async function unseal(p: Profile, data: Sealed): Promise<Planner> {
  const plaintext = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: unhex(data.nonce),
      additionalData: encoder.encode(p.lookup),
    },
    p.key,
    Uint8Array.from(atob(data.sealed), (c) => c.charCodeAt(0)),
  );
  return JSON.parse(new TextDecoder().decode(plaintext));
}
