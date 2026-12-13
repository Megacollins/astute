"use client";

import { LazyMotion, MotionConfig, domAnimation, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { CALM } from "@/lib/motion";

/** Motion for the missions only. The landing page animates with CSS, so it never downloads this. */
export function MotionShell({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.28, ease: CALM }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/** Opens downwards when the learner asks for it. `instant` skips the motion when they didn't. */
export function Expand({ children, instant, className }: { children: React.ReactNode; instant?: boolean; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <m.div
      initial={instant ? false : reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      className="-mx-px overflow-hidden px-px pb-px"
    >
      <div className={className}>{children}</div>
    </m.div>
  );
}

/** The badge opens from its centre, once, as its section appears. */
export function Unfold({ children, className, delay = 0.2 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  return (
    <m.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9, rotate: -10, clipPath: "circle(8% at 50% 50%)" }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0, clipPath: "circle(72% at 50% 50%)" }}
      transition={{ duration: reduced ? 0.2 : 0.8, ease: CALM, delay: reduced ? 0 : delay }}
    >
      {children}
    </m.div>
  );
}
