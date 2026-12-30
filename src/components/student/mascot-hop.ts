// 마스코트가 폴짝 뛰고 머리 위 꽃에서 색색의 점이 퍼진다. 1초 안에 처음 모습으로 돌아온다.
//
// 부위마다 시간이 달라 CSS 클래스 대신 브라우저의 animate()로 한꺼번에 시작한다.
// 다시 누르면 앞의 움직임을 지우고 처음부터 해서 점이 쌓이지 않는다.

import type { MascotColor } from "@/components/student/mascot-context";
import { prefersReducedMotion } from "@/lib/reduced-motion";

const HOP_MS = 760;
const DOT_MS = 700;
const DOT_COUNT = 14;
/** 점은 뛰어오르는 순간에 나온다. */
const DOT_DELAY_MS = 150;

const MIXED = ["fill-st-sprout", "fill-st-blue", "fill-st-flower", "fill-st-knot", "fill-st-leaf"];
const DOTS: Record<MascotColor, string[]> = {
  basic: ["fill-st-dot-basic", "fill-st-body-basic"],
  mint: ["fill-st-dot-mint", "fill-st-body-mint"],
  peach: ["fill-st-dot-peach", "fill-st-body-peach"],
  sky: ["fill-st-dot-sky", "fill-st-body-sky"],
};

/** 부위 이름은 mascot.tsx의 data-part다. origin은 그림 좌표로 적은 움직임의 축이다. */
const PARTS: { part: string; origin?: string; frames: Keyframe[] }[] = [
  {
    part: "hop",
    frames: [
      { transform: "translateY(0)", offset: 0 },
      { transform: "translateY(0)", offset: 0.16, easing: "cubic-bezier(.2,.7,.4,1)" },
      { transform: "translateY(-20px)", offset: 0.42, easing: "cubic-bezier(.6,0,.9,.5)" },
      { transform: "translateY(0)", offset: 0.64 },
      { transform: "translateY(0)", offset: 1 },
    ],
  },
  {
    part: "squash",
    origin: "60px 108px",
    frames: [
      { transform: "scale(1,1)", offset: 0, easing: "ease-out" },
      { transform: "scale(1.1,.86)", offset: 0.14, easing: "ease-out" },
      { transform: "scale(.92,1.1)", offset: 0.26, easing: "ease-in-out" },
      { transform: "scale(1,1)", offset: 0.42, easing: "ease-in" },
      { transform: "scale(.95,1.06)", offset: 0.62, easing: "ease-out" },
      { transform: "scale(1.11,.87)", offset: 0.71, easing: "ease-in-out" },
      { transform: "scale(.97,1.035)", offset: 0.84, easing: "ease-in-out" },
      { transform: "scale(1,1)", offset: 1 },
    ],
  },
  // 새싹과 팔은 몸보다 조금 늦게 따라온다.
  {
    part: "sprig",
    origin: "60px 29px",
    frames: [
      { transform: "rotate(0)", offset: 0 },
      { transform: "rotate(10deg)", offset: 0.18 },
      { transform: "rotate(-16deg)", offset: 0.36 },
      { transform: "rotate(8deg)", offset: 0.56 },
      { transform: "rotate(-14deg)", offset: 0.74 },
      { transform: "rotate(7deg)", offset: 0.88 },
      { transform: "rotate(0)", offset: 1 },
    ],
  },
  {
    part: "arm-left",
    origin: "26px 72px",
    frames: [
      { transform: "rotate(0)", offset: 0 },
      { transform: "rotate(-14deg)", offset: 0.16 },
      { transform: "rotate(20deg)", offset: 0.42 },
      { transform: "rotate(-10deg)", offset: 0.72 },
      { transform: "rotate(0)", offset: 1 },
    ],
  },
  {
    part: "arm-right",
    origin: "94px 74px",
    frames: [
      { transform: "rotate(0)", offset: 0 },
      { transform: "rotate(12deg)", offset: 0.16 },
      { transform: "rotate(-62deg)", offset: 0.42 },
      { transform: "rotate(8deg)", offset: 0.72 },
      { transform: "rotate(0)", offset: 1 },
    ],
  },
  {
    part: "shadow",
    origin: "60px 110px",
    frames: [
      { opacity: 0, transform: "scale(1)", offset: 0 },
      { opacity: 0.16, transform: "scale(1.05)", offset: 0.15 },
      { opacity: 0.08, transform: "scale(.6)", offset: 0.42 },
      { opacity: 0.18, transform: "scale(1.1)", offset: 0.7 },
      { opacity: 0, transform: "scale(1)", offset: 1 },
    ],
  },
  // 공중에서는 웃는 눈이 된다.
  { part: "eyes-open", frames: swapEyes(1, 0) },
  { part: "eyes-happy", frames: swapEyes(0, 1) },
];

function swapEyes(rest: number, air: number): Keyframe[] {
  return [
    { opacity: rest, offset: 0, easing: "step-end" },
    { opacity: air, offset: 0.2, easing: "step-end" },
    { opacity: rest, offset: 0.8, easing: "step-end" },
    { opacity: rest, offset: 1 },
  ];
}

const running = new WeakMap<SVGSVGElement, Animation[]>();

/** color를 넘기면 그 색의 점이 퍼진다. */
export function hopMascot(mascot: SVGSVGElement | null, color?: MascotColor) {
  const dots = mascot?.querySelector('[data-part="dots"]');
  if (!mascot || !dots || prefersReducedMotion()) return;

  running.get(mascot)?.forEach((animation) => animation.cancel());
  dots.replaceChildren();

  const animations: Animation[] = [];
  for (const { part, origin, frames } of PARTS) {
    const element = mascot.querySelector<SVGGElement>(`[data-part="${part}"]`);
    if (!element) continue;
    if (origin) element.style.transformOrigin = origin;
    animations.push(element.animate(frames, { duration: HOP_MS }));
  }

  const palette = color ? DOTS[color] : MIXED;
  for (let index = 0; index < DOT_COUNT; index += 1) {
    const dot = makeDot(index, palette[index % palette.length]);
    dots.append(dot);
    animations.push(
      dot.animate(flight(index), { duration: DOT_MS, delay: DOT_DELAY_MS + (index % 4) * 18 }),
    );
  }

  running.set(mascot, animations);
  Promise.all(animations.map((animation) => animation.finished)).then(
    () => dots.replaceChildren(),
    // 다시 눌러 취소됐다. 점은 새로 시작할 때 이미 지웠다.
    () => {},
  );
}

/** 넷 중 하나는 둥근 점, 나머지는 작은 네모 점 */
function makeDot(index: number, fill: string) {
  const round = index % 4 === 0;
  const radius = round ? 4.2 : 1.9 + (index % 3) * 0.45;
  const dot = document.createElementNS("http://www.w3.org/2000/svg", round ? "circle" : "rect");
  const shape = round
    ? { r: radius }
    : { x: -radius, y: -radius, width: radius * 2, height: radius * 2, rx: 0.5 };
  for (const [name, value] of Object.entries(shape)) dot.setAttribute(name, String(value));
  dot.setAttribute("class", fill);
  dot.setAttribute("opacity", "0");
  return dot;
}

/** 꽃에서 부채꼴로 나와 포물선으로 떨어지며 사라지는 길 */
function flight(index: number): Keyframe[] {
  const angle = ((-168 + (156 * index) / (DOT_COUNT - 1) + (((index * 37) % 11) - 5)) * Math.PI) / 180;
  const distance = 36 + ((index * 29) % 20);
  return Array.from({ length: 9 }, (_, step) => {
    const time = step / 8;
    const spread = 1 - (1 - time) ** 2.4;
    const x = 70 + Math.cos(angle) * distance * spread;
    const y = -10 + Math.sin(angle) * distance * 0.8 * spread + 34 * time * time;
    return {
      transform: `translate(${x}px, ${y}px) scale(${time < 0.12 ? 0.5 : 1 - 0.35 * time})`,
      opacity: time < 0.6 ? 1 : Math.max(0, 1 - (time - 0.6) / 0.4),
    };
  });
}
