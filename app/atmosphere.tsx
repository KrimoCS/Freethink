"use client";
import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";

// Commit the React update between the browser's two workspace snapshots.
export function transitionWorkspace(update: () => void) {
  if (document.startViewTransition) {
    const transition = document.startViewTransition(() => flushSync(update));
    // A second click can skip the animation without cancelling navigation.
    void transition.ready.catch(() => {});
    return;
  }

  // Older browsers can still bring the destination into focus on its first frame.
  flushSync(update);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelector(".workspace")?.animate?.(
    [
      { opacity: 0, filter: reduced ? "blur(4px)" : "blur(8px)" },
      { opacity: 1, filter: "blur(0)" },
    ],
    { duration: reduced ? 175 : 285, easing: "ease-out" },
  );
}

// Delegate across screens and dialogs. CSS handles the lift and hover exit.
export function usePointerLight() {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    function move(e: PointerEvent) {
      if (
        !fine.matches ||
        e.pointerType !== "mouse" ||
        !(e.target instanceof Element)
      )
        return;
      cancelAnimationFrame(frame);
      const surface = e.target.closest<HTMLElement>(
        "button, a.nav, .composer, textarea.source",
      );
      if (!surface || surface.matches(":disabled, .palette button")) return;
      frame = requestAnimationFrame(() => {
        const { left, top, width, height } = surface.getBoundingClientRect();
        if (!width || !height) return;
        const x = Math.round(((e.clientX - left) / width) * 100);
        const y = Math.round(((e.clientY - top) / height) * 100);
        surface.style.setProperty("--light-at", `${x}% ${y}%`);
      });
    }
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);
}

// Keep the moving plane separate from text, controls and their focus rings.
export function Sky({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const plane = ref.current;
    if (!plane || paused) return;
    const allow = matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let frame = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      plane.style.removeProperty("transform");
    };
    const move = (e: PointerEvent) => {
      if (
        !allow.matches ||
        e.pointerType !== "mouse" ||
        document.querySelector("dialog[open]")
      )
        return;
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        plane.style.transform = `perspective(1300px) rotateY(${x * 2}deg) rotateX(${-y * 2}deg) translate3d(${-x * 19}px, ${-y * 16}px, 0)`;
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    allow.addEventListener?.("change", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      allow.removeEventListener?.("change", reset);
      reset();
    };
  }, [paused]);
  return (
    <div aria-hidden="true" className="sky">
      <div ref={ref} className="horizon">
        <div className="tide" />
        <div className="ribbon" />
        <div className="night" />
      </div>
      <div className="paper" />
      <div className="grain" />
    </div>
  );
}
