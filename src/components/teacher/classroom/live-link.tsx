// 진행 중인 차시를 칠판에 띄우는 링크. 차시 목록과 차시 상세가 함께 쓴다.

import Link from "next/link";
import { MonitorPlay } from "lucide-react";

import { cn } from "cn";

export function LiveLink({
  classroomId,
  lessonNumber,
  className,
}: {
  classroomId: number;
  lessonNumber: number;
  className?: string;
}) {
  return (
    <Link
      href={`/teacher/classrooms/${classroomId}/live?lesson=${lessonNumber}`}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 font-bold text-primary-foreground transition-colors hover:bg-primary-deep",
        className,
      )}
    >
      <MonitorPlay className="size-4" aria-hidden />
      수업 화면 띄우기
    </Link>
  );
}
