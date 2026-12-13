import Link from "next/link";

import { Chip, panelClass } from "@/components/surface";
import { cn } from "@/lib/utils";

// 홈의 반 카드. 누르면 반 화면(`/classrooms/[id]`)으로 간다.
// 열린 차시가 있을 때만 "지금 n차시" 칩을 달아 지금 풀 수업이 있다는 것을 알린다.
export function ClassroomCard({
  classroomId,
  grade,
  subjectName,
  classNo,
  openLessonNumber,
}: {
  classroomId?: number;
  grade?: number;
  subjectName?: string;
  classNo?: number;
  openLessonNumber?: number | null;
}) {
  return (
    <Link
      href={`/classrooms/${classroomId}`}
      className={cn(panelClass({ interactive: true }), "h-full content-start gap-2")}
    >
      <span className="text-2xl font-extrabold">
        {grade}학년 {subjectName}
      </span>
      <span className="text-muted-foreground" data-testid="classroom-card-class-no">
        {classNo}반
      </span>
      {openLessonNumber != null ? (
        <Chip tone="bg-success-soft text-success">지금 {openLessonNumber}차시</Chip>
      ) : null}
    </Link>
  );
}
