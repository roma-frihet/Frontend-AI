// 학생 화면의 카드. 곡률, 테두리, 그림자, 안쪽 여백은 여기에서만 정한다.

import { cn } from "cn";

import { StudentIcon, type StudentIconName } from "@/components/student/student-icon";

type CardPad = "md" | "lg";

const CARD_PADDING: Record<CardPad, string> = {
  md: "py-3.5",
  lg: "py-4",
};

/** 카드 모양 클래스. Link나 button처럼 StudentCard로 감쌀 수 없는 요소를 카드로 만들 때 쓴다. */
export const studentCardClass = (pad: CardPad = "md") =>
  cn("rounded-st-card border border-st-line bg-white/95 px-4 shadow-st-card", CARD_PADDING[pad]);

export function StudentCard({
  pad = "md",
  as: Tag = "div",
  className,
  ...props
}: React.ComponentProps<"div"> & { pad?: CardPad; as?: "div" | "section" | "li" }) {
  return <Tag className={cn(studentCardClass(pad), className)} {...(props as object)} />;
}

const TITLE_SIZE = {
  15: "st-text-15",
  16: "st-text-16",
  17: "st-text-17",
} as const;

export function StudentCardTitle({
  icon,
  size = 17,
  as: Tag = "h2",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"h2">, "ref"> & {
  /** 제목 앞의 그림. 화면 낭독기는 읽지 않는다. */
  icon?: StudentIconName;
  size?: keyof typeof TITLE_SIZE;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <Tag
      className={cn(
        "flex items-center gap-1.5 font-extrabold text-st-ink",
        TITLE_SIZE[size],
        className,
      )}
      {...props}
    >
      {icon ? <StudentIcon name={icon} /> : null}
      <span>{children}</span>
    </Tag>
  );
}
