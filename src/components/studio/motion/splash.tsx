"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { useAnimate } from "motion/react";
import { useReducedMotion } from "@/components/interaction/preferences";
import { useStudioBoot } from "./provider";
/** Decorative cold-load identity, never a measurement of work or a readiness delay. */
export function SplashScreen() {
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  const { finish } = useStudioBoot();
  const finished = useRef(false);
  useEffect(() => {
    const element = scope.current as HTMLDivElement;
    if (!element) return;
    const done = (animateShell = true) => {
      if (finished.current) return;
      finished.current = true;
      element.hidden = true;
      finish(animateShell);
    };
    const skip = () => {
      control?.stop();
      done(false);
    };
    let control: ReturnType<typeof animate> | undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      control = animate(element, { opacity: [1, 0] }, { duration: 0.15 });
      void control.then(() => done()).catch(() => {});
    } else {
      control = animate([
        [
          ".splash-mark",
          { opacity: [0, 1] },
          { duration: 0.12, ease: "easeOut" },
        ],
        [".splash-title", { opacity: [0, 1] }, { at: 0, duration: 0.12 }],
        [
          element,
          { opacity: [1, 0] },
          { at: 0.22, duration: 0.18, ease: "easeOut" },
        ],
      ]);
      void control.then(() => done()).catch(() => {});
    }
    document.addEventListener("pointerdown", skip, { once: true });
    document.addEventListener("focusin", skip, { once: true });
    return () => {
      control?.stop();
      document.removeEventListener("pointerdown", skip);
      document.removeEventListener("focusin", skip);
    };
  }, [animate, scope, finish, reduce]);
  return (
    <div
      ref={scope}
      className="startup-splash studio-splash"
      data-startup-splash=""
      aria-hidden="true"
    >
      <div className="splash-grid" />
      <div className="splash-emblem">
        <Image
          src="/brand-ir.svg"
          width={44}
          height={44}
          alt=""
          unoptimized
          className="splash-mark"
        />
        <p className="splash-title">
          iRRELEVANT <span>OS</span>
        </p>
        <p className="sr-only">Build your position.</p>
        <div className="loading-rail splash-track">
          <span className="splash-fill" />
        </div>
        <p className="splash-kicker">INITIALIZING WORKSPACE…</p>
      </div>
    </div>
  );
}
