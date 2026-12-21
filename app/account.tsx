"use client";
import { useState, type ChangeEvent, type FocusEvent } from "react";
import { Eye, EyeOff, Mail, Phone, LockKeyhole } from "lucide-react";
import { Dialog } from "./ui";
import type { MenuAnchor } from "./atmosphere";
import {
  identifier,
  profileId,
  profileKey,
  seal,
  unseal,
  type Profile,
} from "../lib/freethink/profile";
import { readProfile, writeProfile, hosted } from "../lib/freethink/storage";
import { empty, type Planner } from "../lib/freethink/model";
import {
  checkSignup,
  MIN_PASSWORD,
  passwordTooShort,
} from "../lib/freethink/consent";

type Field = "username" | "password" | "confirm";

function shake(input: HTMLInputElement) {
  const box = input.closest(".password") ?? input;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced && !input.closest(".shell.play")) return;
  // Keep the eye button with the password input. Never remount a focused field.
  box.animate?.(
    [0, -5, 4, -3, 2, -1, 0].map((x) => ({
      transform: `translateX(${x}px)`,
      easing: "ease-in-out",
    })),
    350,
  );
}

export function Account({
  current,
  anchor,
  initial,
  close,
  plan,
  enter,
  leave,
  remove,
}: {
  current: Profile | null;
  anchor?: MenuAnchor;
  initial: boolean;
  close: () => void;
  plan: Planner;
  enter: (p: Profile, data: Planner, v: number) => void;
  leave: () => void;
  remove: () => Promise<void>;
}) {
  const [signup, register] = useState(initial),
    [phone, method] = useState(false),
    [value, set] = useState(""),
    [password, pass] = useState(""),
    [again, confirm] = useState("");
  const [show, reveal] = useState(false),
    [error, alert] = useState(""),
    [pending, wait] = useState(false),
    [copy, transfer] = useState(false);
  const [agreed, agree] = useState(false),
    [acknowledged, ack] = useState(false),
    [deleting, ask] = useState(false);
  const [issues, setIssues] = useState<Partial<Record<Field, string>>>({});

  function problem(input: HTMLInputElement) {
    if (input.name === "username") {
      if (input.validity.typeMismatch) return "Enter a valid email address.";
      try {
        identifier(input.value, phone);
      } catch (e) {
        return (e as Error).message;
      }
    } else if (input.name === "password") {
      if (signup && passwordTooShort(input.value))
        return `Use at least ${MIN_PASSWORD} characters.`;
      if (!input.value) return "Enter your password.";
    } else if (input.value !== password) {
      return "Passwords don’t match.";
    }
    return "";
  }

  function validate(input: HTMLInputElement, focus = false) {
    const message = problem(input);
    if (!message) return true;
    setIssues((prev) => ({ ...prev, [input.name]: message }));
    if (focus) input.focus();
    shake(input);
    return false;
  }

  function leaveField({ currentTarget, relatedTarget }: FocusEvent<HTMLDivElement>) {
    // Show/hide belongs to the password field. Submit validates separately.
    if (currentTarget.contains(relatedTarget) || relatedTarget instanceof HTMLButtonElement)
      return;
    const input = currentTarget.querySelector("input");
    if (input?.value) validate(input);
  }

  function field(name: Field, change: (value: string) => void) {
    return {
      name,
      id: "auth-" + name,
      "aria-invalid": !!issues[name],
      "aria-describedby": issues[name] ? "error-" + name : undefined,
      onChange({ currentTarget }: ChangeEvent<HTMLInputElement>) {
        change(currentTarget.value);
        alert("");
        setIssues((prev) => {
          const next = { ...prev };
          delete next[name];
          if (name === "password") delete next.confirm;
          return next;
        });
      },
    };
  }

  function label(name: Field, text: string) {
    return (
      <div className="authLabel">
        <label htmlFor={"auth-" + name}>{text}</label>
        <small className="warn" id={"error-" + name} role="alert">
          {issues[name]}
        </small>
      </div>
    );
  }

  function switchTo(create: boolean, mobile: boolean) {
    method(mobile);
    register(create);
    agree(false);
    ack(false);
    transfer(false);
    pass("");
    confirm("");
    alert("");
    setIssues({});
    reveal(false);
    if (phone !== mobile) set("");
  }
  async function submit(form: HTMLFormElement) {
    if (pending) return;
    alert("");
    // Catch field errors before native validation can swallow the submit event.
    for (const input of form.querySelectorAll<HTMLInputElement>(".authField input")) {
      if (!validate(input, true)) return;
    }
    if (!form.reportValidity()) return;
    wait(true);
    try {
      const label = identifier(value, phone);
      if (signup) {
        const acceptance = checkSignup(password, again, agreed, acknowledged);
        const account = await profileKey(label, password);
        const data = {
          ...(copy
            ? plan
            : { ...empty, paused: plan.paused, timezone: plan.timezone }),
          acceptance,
        };
        const v = await writeProfile(
          account.lookup,
          await seal(account, data, 0),
        );
        enter(account, data, v);
      } else {
        const saved = await readProfile(await profileId(label));
        const account = await profileKey(label, password, saved?.salt);
        const data = saved && (await unseal(account, saved).catch(() => null));
        if (!saved || !data)
          throw new Error("Check your login and password, then try again.");
        enter(account, data, saved.version);
      }
    } catch (e) {
      alert((e as Error).message || "Please try again.");
    } finally {
      wait(false);
    }
  }
  if (current)
    return (
      <Dialog
        title="Your profile"
        close={() => {
          if (!pending) close();
        }}
      >
        <div className="fields">
          <div className="actions">
            <LockKeyhole />
            <strong className="grow">{current.label}</strong>
          </div>
          <p>
            Logging out closes this profile and returns you to the original
            planner. Your profile stays saved{" "}
            {hosted ? "in this private site" : "in this browser"}.
          </p>
          {plan.acceptance && (
            <small>
              You accepted the terms and acknowledged the privacy notice on{" "}
              {new Date(plan.acceptance.acceptedAt).toLocaleDateString()}.
            </small>
          )}
          {deleting ? (
            <p className="warn">
              Permanently delete this profile, its classes, drafts and login?
              Other planners will stay intact.
            </p>
          ) : (
            <button
              className="text-button dangerIcon"
              onClick={() => ask(true)}
            >
              Delete profile
            </button>
          )}
          {error && (
            <div className="warn" role="alert">
              {error}
            </div>
          )}
        </div>
        <div className="dialog-actions">
          {deleting ? (
            <>
              <button
                className="pill"
                disabled={pending}
                onClick={() => ask(false)}
              >
                Keep profile
              </button>
              <button
                className="pill danger"
                disabled={pending}
                onClick={async () => {
                  wait(true);
                  try {
                    await remove();
                  } catch (e) {
                    alert((e as Error).message);
                    wait(false);
                  }
                }}
              >
                Delete permanently
              </button>
            </>
          ) : (
            <>
              <button className="pill" onClick={close}>
                Cancel
              </button>
              <button className="pill dark" onClick={leave}>
                Log out
              </button>
            </>
          )}
        </div>
      </Dialog>
    );
  return (
    <Dialog
      title={signup ? "Sign up" : "Log in"}
      anchor={anchor}
      pending={pending}
      close={close}
    >
      <form
        method="post"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        <div className="fields signupFields">
          <p>
            {hosted
              ? "Freethink profiles are private to your signed-in ChatGPT account."
              : "Profiles are saved only in this browser. Clearing site data removes them."}{" "}
            Refreshing closes your profile.
          </p>
          <div className="tabs methods">
            <button
              type="button"
              disabled={pending}
              className={phone ? "" : "active"}
              onClick={() => switchTo(signup, false)}
            >
              <Mail />
              Email
            </button>
            <button
              type="button"
              disabled={pending}
              className={phone ? "active" : ""}
              onClick={() => switchTo(signup, true)}
            >
              <Phone />
              Phone
            </button>
          </div>
          <div className="authField" onBlur={leaveField}>
            {label("username", phone ? "Phone number" : "Email address")}
            <input
              {...field("username", set)}
              type={phone ? "tel" : "email"}
              autoComplete="username"
              maxLength={254}
              placeholder={phone ? "+1 202 555 0144" : "you@example.com"}
              required
              value={value}
            />
          </div>
          {phone && (
            <small>
              Enter a US number or include + and your country code. No texts are
              sent.
            </small>
          )}
          <div className="authField" onBlur={leaveField}>
            {label("password", "Password")}
            <span className="password">
              <input
                {...field("password", pass)}
                type={show ? "text" : "password"}
                autoComplete={signup ? "new-password" : "current-password"}
                minLength={signup ? MIN_PASSWORD : undefined}
                value={password}
                maxLength={512}
                required
                placeholder={
                  signup
                    ? "At least " + MIN_PASSWORD + " characters"
                    : "Your password"
                }
              />
              <button
                type="button"
                className="icon"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => reveal(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </div>
          {signup && (
            <>
              <div className="authField" onBlur={leaveField}>
                {label("confirm", "Confirm password")}
                <input
                  {...field("confirm", confirm)}
                  type={show ? "text" : "password"}
                  minLength={MIN_PASSWORD}
                  autoComplete="new-password"
                  required
                  value={again}
                />
              </div>
              <small>
                Use a unique password. Freethink can’t reset it or verify your
                email or phone.
              </small>
              {!!plan.courses.length && (
                <label className="line">
                  <input
                    type="checkbox"
                    checked={copy}
                    onChange={(e) => transfer(e.target.checked)}
                  />
                  Copy my current classes into this profile
                </label>
              )}
              <div className="acknowledge">
                <input
                  id="agreeTerms"
                  aria-label="I agree to the Terms of Service"
                  type="checkbox"
                  required
                  checked={agreed}
                  onChange={(e) => agree(e.target.checked)}
                />
                <div>
                  <label htmlFor="agreeTerms">I agree to the </label>
                  <a href="#terms">Terms of Service</a>.
                </div>
              </div>
              <div className="acknowledge">
                <input
                  id="readPolicy"
                  aria-label="I’ve read the Privacy Policy"
                  type="checkbox"
                  required
                  checked={acknowledged}
                  onChange={(e) => ack(e.target.checked)}
                />
                <div>
                  <label htmlFor="readPolicy">I’ve read the </label>
                  <a href="#privacy">Privacy Policy</a>.
                </div>
              </div>
              <small>
                Free to use. No card, trials or fees.{" "}
                <a href="#refunds">Refund Policy</a>
              </small>
            </>
          )}
          {error && (
            <div className="warn" role="alert">
              {error}
            </div>
          )}
          <button className="pill dark authSubmit" disabled={pending}>
            {pending
              ? "Opening planner…"
              : signup
                ? "Create account"
                : "Log in"}
          </button>
          <div className="alternate">
            {signup ? "Already signed up?" : "New to Freethink?"}{" "}
            <button
              type="button"
              disabled={pending}
              onClick={() => switchTo(!signup, phone)}
            >
              {signup ? "Log in" : "Sign up"}
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
