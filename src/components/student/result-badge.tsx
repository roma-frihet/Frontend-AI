// 문제 하나의 채점 결과 뱃지.
// NONE은 "아무 답도 내지 않음"이다. 틀린 것과 구분해서 보여 준다.

import { cn } from "cn";

type Result = "RIGHT" | "WRONG" | "NONE";

const LABEL: Record<Result, string> = {
  RIGHT: "정답",
  WRONG: "오답",
  NONE: "응답 안 함",
};

const TONE: Record<Result, string> = {
  RIGHT: "bg-st-sprout-light text-st-sprout-deep",
  WRONG: "bg-destructive-soft text-destructive",
  NONE: "bg-st-track text-st-ink-muted",
};

export function ResultBadge({
  result,
  className,
}: {
  result?: Result;
  className?: string;
}) {
  if (!result) return null;

  return (
    <span
      className={cn(
        "st-text-12 shrink-0 rounded-full px-2 py-0.5 font-bold whitespace-nowrap",
        TONE[result],
        className,
      )}
    >
      {LABEL[result]}
    </span>
  );
}
