"use client";

// 노란 새싹 마스코트. 상점에서 고른 색과 장신구를 그대로 입는다.

import { useMascot, type MascotColor } from "@/components/student/mascot-context";
import { cn } from "cn";

const BODY_FILL: Record<MascotColor, string> = {
  basic: "fill-st-body-basic",
  mint: "fill-st-body-mint",
  peach: "fill-st-body-peach",
  sky: "fill-st-body-sky",
};

export function Mascot({ wave = false, className }: { wave?: boolean; className?: string }) {
  const { color, glasses, ribbon } = useMascot();

  const body = {
    className: cn("stroke-st-brand", BODY_FILL[color]),
    strokeWidth: 3,
    "data-testid": "mascot-body",
  };
  const arm = { ...body, strokeLinecap: "round", strokeLinejoin: "round" } as const;

  return (
    <svg
      data-testid="mascot"
      className={cn("overflow-visible", className)}
      viewBox="0 0 120 115"
      fill="none"
      aria-hidden
    >
      {/* 왼팔. 어깨를 축으로 흔든다. */}
      <g
        className={wave ? "animate-st-wave motion-reduce:animate-none" : undefined}
        style={wave ? { transformOrigin: "24px 72px" } : undefined}
      >
        <path d="M24 72C12 68 8 56 15 51C21 47 28 55 31 64" {...arm} />
      </g>
      {/* 오른팔과 몸 */}
      <path d="M96 72C106 76 111 86 105 91C100 95 93 88 90 80" {...arm} />
      <path
        d="M60 28C84 28 100 54 98 84C97 100 84 108 60 108C36 108 23 100 22 84C20 54 36 28 60 28Z"
        {...body}
      />

      {/* 머리 위 새싹과 꽃 */}
      <path
        d="M60 29C60 21 63 14 68 10"
        className="stroke-st-stem"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g className="fill-st-leaf stroke-st-brand" strokeWidth="2">
        <path d="M63 16C57 10 50 10 49 15C48 20 55 21 63 16Z" />
        <path d="M65 14C70 8 78 9 78 14C78 19 71 20 65 14Z" />
      </g>
      <circle cx="72" cy="8" r="4" className="fill-st-flower stroke-st-brand" strokeWidth="1.5" />
      <circle cx="72" cy="8" r="1.5" className="fill-st-pollen" />

      {/* 눈 */}
      <g className="fill-white stroke-st-brand" strokeWidth="2.5">
        <ellipse cx="48" cy="54" rx="13" ry="15" />
        <ellipse cx="72" cy="54" rx="13" ry="15" />
      </g>
      <circle cx="51" cy="55" r="4.2" className="fill-st-pupil" />
      <circle cx="69" cy="55" r="4.2" className="fill-st-pupil" />
      <circle cx="52.5" cy="53" r="1.5" className="fill-white" />
      <circle cx="70.5" cy="53" r="1.5" className="fill-white" />

      {/* 볼과 입 */}
      <ellipse cx="32" cy="69" rx="6" ry="3.5" className="fill-st-cheek opacity-70" />
      <ellipse cx="88" cy="69" rx="6" ry="3.5" className="fill-st-cheek opacity-70" />
      <path
        d="M48 73C52 84 68 84 72 73H48Z"
        className="fill-st-mouth stroke-st-brand"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M53 79C56 76 64 76 67 79C64 81.5 56 81.5 53 79Z" className="fill-st-tongue" />

      {glasses ? (
        <g data-testid="mascot-glasses" className="stroke-st-glasses" strokeWidth="3">
          <circle cx="48" cy="54" r="15.5" className="fill-st-lens" fillOpacity="0.25" />
          <circle cx="72" cy="54" r="15.5" className="fill-st-lens" fillOpacity="0.25" />
          <line x1="63" y1="54" x2="57" y2="54" />
        </g>
      ) : null}
      {ribbon ? (
        <g data-testid="mascot-ribbon" className="stroke-st-brand">
          <path
            d="M36 90Q60 100 84 90L82 97Q60 107 38 97Z"
            className="fill-st-sprout"
            strokeWidth="2"
          />
          <circle cx="60" cy="96" r="4.5" className="fill-st-knot" strokeWidth="1.8" />
        </g>
      ) : null}
    </svg>
  );
}
