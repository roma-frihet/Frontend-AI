// 학생 화면의 작은 알약 — 진행 중, 점수, 내 학급.

import { cn } from "cn";

const TONE = {
  green: "bg-st-sprout-light text-st-sprout-deep",
  sprout: "bg-st-sprout-light text-st-sprout",
  blue: "bg-st-blue-soft text-st-blue",
  neutral: "bg-st-track text-st-ink-muted",
} as const;

const SIZE = { 11: "st-text-11", 12: "st-text-12" } as const;

export function StudentChip({
  tone = "green",
  size = 11,
  className,
  children,
}: {
  tone?: keyof typeof TONE;
  size?: keyof typeof SIZE;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 font-bold whitespace-nowrap",
        TONE[tone],
        SIZE[size],
        className,
      )}
    >
      {children}
    </span>
  );
}
