"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";

import { AppLinkButton } from "@/components/app-button";
import { prefetchClassroomReport } from "@/components/student/use-classroom-prefetch";
import { panelClass } from "@/components/surface";
import { cn } from "@/lib/utils";

// 과목마다 같은 색이 나오게 한다. 정해 둔 과목이 아니면 이름의 글자 값으로 하나를 고른다.
const SUBJECT_TONE = ["bg-subject-1", "bg-subject-2", "bg-subject-3", "bg-subject-4"] as const;
const KNOWN_SUBJECT: Record<string, number> = { 과학: 0, 수학: 1, 국어: 2, 영어: 3 };

const subjectTone = (name = "") =>
  SUBJECT_TONE[
    KNOWN_SUBJECT[name] ??
      [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % SUBJECT_TONE.length
  ];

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
  const queryClient = useQueryClient();
  // 올리거나 포커스하면 반 화면의 리포트를 미리 받는다. 풀기 버튼까지 같은 카드 안이라 바깥 div에 단다.
  const prefetch = () => {
    if (classroomId != null) void prefetchClassroomReport(queryClient, classroomId);
  };

  return (
    <div
      onPointerEnter={prefetch}
      onFocusCapture={prefetch}
      className={cn(
        panelClass({ interactive: true }),
        subjectTone(subjectName),
        "relative h-full content-start gap-2 has-[a:first-of-type:focus-visible]:border-ring has-[a:first-of-type:focus-visible]:ring-3 has-[a:first-of-type:focus-visible]:ring-ring/50",
      )}
    >
      <Link
        href={`/classrooms/${classroomId}`}
        className="flex flex-col items-start gap-2 outline-none after:absolute after:inset-0 after:rounded-lg after:content-['']"
      >
        <span className="order-2 font-display text-3xl">
          {grade}학년 {subjectName}
        </span>
        <span
          className="order-1 rounded-full border-2 border-border bg-card px-3 text-sm font-bold"
          data-testid="classroom-card-class-no"
        >
          {classNo}반
        </span>
      </Link>
      {openLessonNumber != null ? (
        <AppLinkButton
          href={`/lessons/${classroomId}/${openLessonNumber}`}
          className="relative z-10 mt-2"
        >
          <span className="sr-only">
            {grade}학년 {subjectName} {classNo}반{" "}
          </span>
          {openLessonNumber}차시 풀기
        </AppLinkButton>
      ) : null}
    </div>
  );
}
