"use client";

// 차시의 문제 수만큼 놓인 진행 칸. 낸 문제는 채워지고 지금 문제는 테두리로 구분한다.
// 맞고 틀림은 드러내지 않는다. 시간이 끝나 넘어간 문제도 똑같이 채운다.
// 문제가 많으면 칸이 너무 잘아져 이어진 막대 하나로 바꾼다.

import { useEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/reduced-motion";
import { cn } from "cn";

const MAX_CELLS = 14;
const FILL = "block h-full origin-left rounded-full bg-st-sprout transition-transform duration-500 ease-out motion-reduce:transition-none";

export function QuizProgress({ done, total }: { done: number; total: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const before = useRef(done);

  // 방금 낸 칸만 한 번 통통 튄다. 새로고침이나 이어서 풀기로 들어왔을 때는 움직이지 않는다.
  useEffect(() => {
    const justDone = done === before.current + 1;
    before.current = done;
    if (!justDone || total > MAX_CELLS || prefersReducedMotion()) return;
    ref.current?.children[done - 1]?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.08, 1.7)", offset: 0.4 },
        { transform: "scale(1)" },
      ],
      { duration: 380, delay: 250, easing: "ease-out" },
    );
  }, [done, total]);

  const label = `${total}문제 중 ${done}문제를 냈어요`;

  if (total > MAX_CELLS) {
    return (
      <div role="img" aria-label={label} className="h-2 flex-1 overflow-hidden rounded-full bg-st-track">
        <span className={FILL} style={{ transform: `scaleX(${done / total})` }} />
      </div>
    );
  }
  return (
    <div ref={ref} role="img" aria-label={label} className="flex min-w-0 flex-1 gap-1.5">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            "h-2 min-w-0 flex-1 rounded-full bg-st-track",
            index === done && "ring-2 ring-st-sprout",
          )}
        >
          <span className={cn(FILL, index < done ? "scale-x-100" : "scale-x-0")} />
        </span>
      ))}
    </div>
  );
}
