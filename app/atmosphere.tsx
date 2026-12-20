"use client";
import { useEffect, useRef } from "react";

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
