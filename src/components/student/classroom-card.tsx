import Link from "next/link";

import { studentCardClass } from "@/components/student/student-card";
import { StudentChip } from "@/components/student/student-chip";
import { cn } from "cn";

// 수업 목록의 반 카드. 누르면 반 화면(`/classrooms/[id]`)으로 간다.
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
      className={cn(studentCardClass("lg"), "flex flex-col items-start gap-1")}
    >
      <span className="st-text-18 font-extrabold text-st-ink">
        {grade}학년 {subjectName}
      </span>
      <span className="st-text-12-5 text-st-ink-muted" data-testid="classroom-card-class-no">
        {classNo}반
      </span>
      {openLessonNumber != null ? <StudentChip>지금 {openLessonNumber}차시</StudentChip> : null}
    </Link>
  );
}
