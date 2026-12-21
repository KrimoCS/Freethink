"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  FileUp,
  BookOpen,
  Plus,
  Settings2,
  Mic,
  Menu,
  X,
  LoaderCircle,
  CircleUserRound,
  Pause,
  Play,
  Square,
} from "lucide-react";
import type { Course } from "../lib/freethink/model";
import { Demo } from "./demo";
import { morphMenu, type MenuAnchor } from "./atmosphere";
import { readFiles, formats } from "../lib/freethink/files";
export type Page = "Home" | "Classes" | "Deadlines" | "Drafts" | "Study guides";
export type Mode = "Syllabus" | "Study material";
export type Entry = { mode: Mode; text: string; name: string };
export function Dialog({
  title,
  children,
  close,
  wide = false,
  anchor,
  pending = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  anchor?: MenuAnchor;
  pending?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const from = anchor?.button ?? document.activeElement;
    el.showModal();
    if (anchor) morphMenu(el, anchor.bounds);
    return () => {
      el.close();
      if (from instanceof HTMLElement && from.isConnected)
        from.focus({ preventScroll: true });
    };
  }, [anchor]);

  function dismiss() {
    const el = ref.current;
    if (pending || el?.classList.contains("folding")) return;
    if (!anchor || !el) return close();
    const target = anchor.button.getBoundingClientRect();
    const exit = morphMenu(el, target.width ? target : anchor.bounds, true);
    if (!exit) return close();
    el.classList.add("folding");
    exit.onfinish = close;
  }
  return (
    <dialog
      ref={ref}
      className={anchor ? "accountMenu" : wide ? "wide" : ""}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (!anchor || event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dismiss();
      }}
      aria-label={title}
    >
      <div className="dialog-title">
        <h2>{title}</h2>
        <button
          className="icon"
          type="button"
          onClick={dismiss}
          aria-label="Close"
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export const Dot = ({ color }: { color?: string }) => (
  <i className="dot" style={{ backgroundColor: color }} />
);
export function Header({
  page,
  go,
  courses,
  open,
  choose,
  paused,
  toggle,
  logged,
  disabled,
}: {
  logged: boolean;
  disabled: boolean;
  page: Page;
  go: (p: Page) => void;
  courses: Course[];
  open: (
    s: "add" | "calendar" | "settings" | "signup" | "login",
    anchor?: MenuAnchor,
  ) => void;
  choose: (id: string) => void;
  paused: boolean;
  toggle: () => void;
}) {
  const [menu, setMenu] = useState(false),
    [classes, setClasses] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const classButton = useRef<HTMLButtonElement>(null);
  const classPanel = useRef<HTMLDivElement>(null);
  const [keepClasses, setKeepClasses] = useState(false);
  useLayoutEffect(() => {
    const panel = classPanel.current;
    const trigger = classButton.current;
    if (!panel || !trigger) return;
    const animation = morphMenu(panel, trigger.getBoundingClientRect(), !classes);
    if (classes) setKeepClasses(true);
    else if (animation) animation.onfinish = () => setKeepClasses(false);
    else setKeepClasses(false);
  }, [classes]);
  const shut = () => {
    setMenu(false);
    setClasses(false);
  };
  function account(type: "login" | "signup", button: HTMLButtonElement) {
    const bounds = button.getBoundingClientRect();
    const mobile = ref.current?.querySelector<HTMLButtonElement>(".mobile");
    shut();
    open(type, { button: menu && mobile ? mobile : button, bounds });
  }
  useEffect(() => {
    function out(e: Event) {
      if (!ref.current?.contains(e.target as Node)) shut();
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (classes) {
          classButton.current?.focus();
          setClasses(false);
        } else if (menu) {
          ref.current?.querySelector<HTMLButtonElement>(".mobile")?.focus();
          setMenu(false);
        }
      }
    }
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [classes, menu]);
  useEffect(() => {
    if (menu)
      ref.current?.querySelector<HTMLButtonElement>("nav button")?.focus();
  }, [menu]);
  function nav(p: Page) {
    shut();
    go(p);
  }
  return (
    <header ref={ref}>
      <button
        className="brand"
        onClick={() => nav("Home")}
        aria-label="Freethink home"
      >
        <img src="/epiphany.svg" alt="" />
        Freethink
      </button>
      <div className={"links " + (menu ? "shown" : "")}>
        <nav aria-label="Main">
          <div className="relative">
            <button
              ref={classButton}
              className={"nav " + (page === "Classes" ? "on" : "")}
              aria-expanded={classes}
              aria-controls={classes ? "class-options" : undefined}
              onClick={() => setClasses(!classes)}
            >
              Classes
              <ChevronDown />
            </button>
            {(classes || keepClasses) && (
              <div
                id="class-options"
                ref={classPanel}
                className="popup classes"
                inert={!classes}
              >
                <div className="classOptions">
                  <button
                    onClick={() => {
                      shut();
                      choose("");
                    }}
                  >
                    <BookOpen />
                    All classes
                  </button>
                  {courses.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        shut();
                        choose(c.id);
                      }}
                    >
                      <Dot color={c.color} />
                      <span>{c.name}</span>
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      shut();
                      open("add");
                    }}
                  >
                    <Plus />
                    Add class
                  </button>
                  <hr />
                  <button
                    onClick={() => {
                      shut();
                      open("settings");
                    }}
                  >
                    <Settings2 />
                    Planner settings
                  </button>
                </div>
              </div>
            )}
          </div>
          {(["Deadlines", "Drafts", "Study guides"] as Page[]).map((p) => (
            <button
              className={"nav " + (page === p ? "on" : "")}
              key={p}
              onClick={() => nav(p)}
            >
              {p === "Study guides" ? "Study" : p}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button
            className="pill calendar"
            onClick={() => {
              shut();
              open("calendar");
            }}
          >
            <CalendarDays />
            Apple Calendar
          </button>
          {logged ? (
            <>
              <button
                className="pill dark"
                onClick={() => {
                  shut();
                  open("add");
                }}
              >
                Add class
              </button>
              <button
                className="icon user"
                aria-label="Your profile"
                title="Your profile"
                disabled={disabled}
                onClick={() => {
                  shut();
                  open("login");
                }}
              >
                <CircleUserRound />
              </button>
            </>
          ) : (
            <>
              <button
                className="nav log"
                disabled={disabled}
                aria-haspopup="dialog"
                onClick={(e) => account("login", e.currentTarget)}
              >
                Log in
              </button>
              <button
                className="pill dark"
                disabled={disabled}
                aria-haspopup="dialog"
                onClick={(e) => account("signup", e.currentTarget)}
              >
                Sign up
              </button>
            </>
          )}
        </div>
      </div>
      <button
        aria-label={menu ? "Close menu" : "Open menu"}
        className="mobile icon"
        aria-expanded={menu}
        onClick={() => {
          setMenu(!menu);
          setClasses(false);
        }}
      >
        {menu ? <X /> : <Menu />}
      </button>
      {page === "Home" && (
        <button
          className="motion"
          aria-label={paused ? "Play background" : "Pause background"}
          title={paused ? "Play background" : "Pause background"}
          onClick={toggle}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      )}
    </header>
  );
}
export { Sky } from "./atmosphere";
export function Home({
  start,
  entry,
  change,
  busy,
  restricted,
}: {
  restricted: boolean;
  start: (v: Entry) => void;
  entry: Entry;
  change: (v: Entry) => void;
  busy: boolean;
}) {
  const input = useRef<HTMLInputElement>(null),
    area = useRef<HTMLTextAreaElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false),
    [drop, setDrop] = useState(false),
    [progress, setProgress] = useState(""),
    [error, setError] = useState("");
  const [listening, setListening] = useState(false),
    [consent, ask] = useState(false);
  const active = useRef(true);
  const voice = useRef<any>(null);
  const { text, mode } = entry;
  const study = mode === "Study material";
  useEffect(() => {
    active.current = true;
    function hide(e: Event) {
      if (!menu.current?.contains(e.target as Node)) setDrop(false);
    }
    document.addEventListener("pointerdown", hide);
    return () => {
      active.current = false;
      document.removeEventListener("pointerdown", hide);
      if (voice.current) {
        voice.current.onresult = null;
        voice.current.abort();
      }
    };
  }, []);
  function dictation() {
    ask(false);
    if (listening) {
      voice.current?.stop();
      return;
    }
    setError("");
    const Recognizer =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!Recognizer) {
      setError(
        "Dictation is unavailable in this browser. Paste text or choose Upload.",
      );
      return;
    }
    const r = (voice.current = new Recognizer());
    r.lang = "en-US";
    r.continuous = false;
    r.onresult = (e: any) =>
      change({
        ...entry,
        text: [text, e.results[0][0].transcript].filter(Boolean).join("\n"),
      });
    r.onend = () => setListening(false);
    r.onerror = () =>
      setError(
        "Couldn’t hear you. Check microphone access, or paste text here.",
      );
    try {
      r.start();
      setListening(true);
    } catch {
      setError("Microphone unavailable. Try pasting text here.");
    }
  }
  async function importFiles(files: File[]) {
    if (!files.length || progress || busy) return;
    setError("");
    setProgress("Reading…");
    try {
      const content = await readFiles(files, setProgress);
      const next = {
        ...entry,
        text: [text, content].filter(Boolean).join("\n\n"),
        name: files[0].name.replace(/\.[^.]+$/, ""),
      };
      if (active.current) {
        change(next);
        start(next);
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Couldn’t read that file. Paste the text instead.",
      );
    } finally {
      setProgress("");
    }
  }
  function submit() {
    if (text.trim() && !progress && !busy) start(entry);
  }
  return (
    <main id="planner" tabIndex={-1} className="welcome">
      <div className="center">
        <h1>
          {study ? (
            <>
              Study with <em>Freethink</em>
            </>
          ) : (
            <>
              Your semester, <em>sorted</em>
            </>
          )}
        </h1>
        <p>
          {study
            ? "Turn your class notes into practice questions, a study guide and flashcards."
            : "Turn your syllabus into deadlines, rough drafts, and study guides."}
        </p>
        <section
          className={"composer " + (hover ? "hover" : "")}
          aria-label="Import class material"
          onDragOver={(e) => {
            e.preventDefault();
            setHover(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setHover(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setHover(false);
            void importFiles(Array.from(e.dataTransfer.files));
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setDrop(false);
          }}
        >
          <textarea
            aria-label={study ? "Study material" : "Syllabus"}
            ref={area}
            disabled={!!progress || listening}
            placeholder={
              hover
                ? "Drop your file to open it"
                : progress ||
                  (listening
                    ? "Listening…"
                    : study
                      ? "Paste your notes or drop a file here…"
                      : "Paste your syllabus or drop a file here…")
            }
            value={text}
            onChange={(e) => {
              setError("");
              change({ ...entry, text: e.target.value });
            }}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                void importFiles(Array.from(e.clipboardData.files));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                submit();
              }
            }}
          />
          <div className="bar">
            <input
              type="file"
              hidden
              multiple={study}
              accept={formats}
              ref={input}
              onChange={(e) => {
                void importFiles(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
            <button
              className={"upload pill " + (text.trim() ? "" : "dark")}
              disabled={!!progress || busy || listening}
              title="Upload a PDF, document, image or text file"
              aria-label="Upload file"
              onClick={() => input.current?.click()}
            >
              <FileUp />
              <span>Upload</span>
            </button>
            <div className="spacer" role="status">
              {progress}
            </div>
            <div className="relative" ref={menu}>
              <button
                className="mode"
                aria-label={mode + ", change import type"}
                disabled={!!progress || listening}
                aria-expanded={drop}
                onClick={() => setDrop(!drop)}
              >
                {study ? (
                  <>
                    <span className="modeFull">Study material</span>
                    <span className="modeShort">Study</span>
                  </>
                ) : (
                  mode
                )}{" "}
                <ChevronDown />
              </button>
              {drop && (
                <div className="popup modeList">
                  {(["Syllabus", "Study material"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        change({ ...entry, mode: m });
                        setDrop(false);
                        area.current?.focus();
                      }}
                    >
                      {m === "Syllabus" ? <FileText /> : <BookOpen />}
                      {m}
                      {m === mode && <Check />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {progress ? (
              <LoaderCircle className="spin" />
            ) : text.trim() && !listening ? (
              <button
                className="dark pill scan"
                disabled={busy}
                onClick={submit}
              >
                {study ? "Start studying" : "Scan"}
              </button>
            ) : restricted ? null : (
              <button
                className={"icon mic " + (listening ? "active" : "")}
                onClick={() => (listening ? dictation() : ask(true))}
                aria-label={listening ? "Stop dictation" : "Dictate text"}
                title="Dictate text"
              >
                {listening ? <Square /> : <Mic />}
              </button>
            )}
          </div>
        </section>
        {error && (
          <div role="alert" className="message">
            {error}
          </div>
        )}
      </div>
      <Demo />
      {consent && (
        <Dialog title="Use your microphone?" close={() => ask(false)}>
          <div className="fields">
            <p>
              Your browser may send audio to its speech service for
              transcription. Freethink receives the text and does not store the
              audio. Only dictate information you’re comfortable sharing with
              that service.
            </p>
            <p>
              You can stop recording at any time, or paste your text instead.
            </p>
          </div>
          <div className="dialog-actions">
            <button type="button" className="pill" onClick={() => ask(false)}>
              Cancel
            </button>
            <button type="button" className="pill dark" onClick={dictation}>
              Start dictation
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
export function Blank({
  title,
  desc,
  action,
  label,
}: {
  title: string;
  desc: string;
  action: () => void;
  label: string;
}) {
  return (
    <div className="blank">
      <img src="/epiphany.svg" width="43" height="43" alt="" />
      <h2>{title}</h2>
      <p>{desc}</p>
      <button className="dark pill" onClick={action}>
        {label}
      </button>
    </div>
  );
}
