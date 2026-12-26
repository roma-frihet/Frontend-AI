// 학생 화면의 버튼. 초록은 누르면 내려앉고, plain은 이전·취소처럼 덜 중요한 동작에 쓴다.
// ui/button은 누름 효과와 치수가 달라 감싸지 않는다.

import { cn } from "cn";

const SIZE = {
  inline: "st-text-14-5 h-11 rounded-st-field px-4 font-bold",
  block: "st-text-16 h-11.5 w-full rounded-st-button font-extrabold tracking-tight",
  submit: "st-text-15-5 h-12 w-full rounded-st-option font-extrabold",
} as const;

const TONE = {
  sprout: "st-btn text-white",
  plain: "border border-st-close-line bg-white text-st-ink-muted",
} as const;

export function StudentButton({
  size = "inline",
  tone = "sprout",
  type = "button",
  className,
  ...props
}: React.ComponentProps<"button"> & {
  /** inline은 입력 칸 옆, block은 카드 안 가로 전체, submit은 화면을 끝내는 버튼 */
  size?: keyof typeof SIZE;
  tone?: keyof typeof TONE;
}) {
  return (
    <button
      type={type}
      className={cn(
        "whitespace-nowrap disabled:pointer-events-none disabled:opacity-50",
        TONE[tone],
        SIZE[size],
        className,
      )}
      {...props}
    />
  );
}
