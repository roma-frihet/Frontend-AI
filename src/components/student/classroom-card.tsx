import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { panelClass } from "@/components/surface";
import { cn } from "@/lib/utils";

// 홈의 반 카드. 카드 어디를 눌러도 반 화면(`/classrooms/[id]`)으로 간다.
// 열린 차시가 있으면 "n차시 풀기" 버튼으로 바로 풀이 화면에 간다.
// 링크를 중첩할 수 없어서 제목 링크를 카드 전체로 늘리고(after), 버튼은 그 위(z-10)에 둔다.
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
    <div className={cn(panelClass({ interactive: true }), "relative h-full content-start gap-2")}>
      <Link
        href={`/classrooms/${classroomId}`}
        className="text-2xl font-extrabold after:absolute after:inset-0 after:rounded-lg after:content-['']"
      >
        {grade}학년 {subjectName}
      </Link>
      <span className="text-muted-foreground" data-testid="classroom-card-class-no">
        {classNo}반
      </span>
      {openLessonNumber != null ? (
        <Link
          href={`/lessons/${classroomId}/${openLessonNumber}`}
          className={cn(
            buttonVariants(),
            "relative z-10 mt-2 h-11 w-fit rounded-md px-5 text-base font-bold hover:bg-primary-deep",
          )}
        >
          {openLessonNumber}차시 풀기
        </Link>
      ) : null}
    </div>
  );
}
