/** 기기에서 동작 줄이기를 켰는지. CSS로 끌 수 없는 움직임을 시작하기 전에 본다. */
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
