/** The one easing used everywhere, matching --ease-calm in globals.css. */
export const CALM = [0.22, 0.61, 0.36, 1] as const;

export const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scroll behaviour that respects the reduced-motion setting (CSS can't reach scripted scrolling). */
export const scrollStyle = (): ScrollBehavior => (prefersReduced() ? "auto" : "smooth");
