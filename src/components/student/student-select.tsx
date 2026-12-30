"use client";

// 학생 화면의 선택 칸. 목록은 body 끝에 그려져 학생 범위 밖이라 범위 클래스를 직접 붙인다.

import { AppSelect } from "@/components/app-select";
import { STUDENT_SCOPE } from "@/components/student/student-scope";
import { cn } from "cn";

export function StudentSelect({
  className,
  ...props
}: Omit<React.ComponentProps<typeof AppSelect>, "contentClassName">) {
  return (
    <AppSelect
      // ui/select의 기본 높이(32px)가 data 속성으로 걸려 있어 같은 조건으로 덮어야 입력 칸과 같은 44px이 된다.
      className={cn("data-[size=default]:h-11", className)}
      contentClassName={STUDENT_SCOPE}
      {...props}
    />
  );
}
