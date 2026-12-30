"use client";

// "지금 열린 문제" 카드. 열린 차시마다 한 묶음씩 보이고, 풀 차례면 바로 풀러 가는 버튼이 있다.

import { useId } from "react";
import { useRouter } from "next/navigation";

import { StudentButton } from "@/components/student/student-button";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { StudentChip } from "@/components/student/student-chip";
import type { StudentReportResponseOpenLessonPhase } from "@/api/generated/model";

export type OpenLesson = {
  classroomId: number;
  /** 여러 반을 함께 보일 때만 넘긴다 */
  classroomLabel?: string;
  lessonNumber: number;
  title?: string;
  phase?: StudentReportResponseOpenLessonPhase;
};

export function OpenLessonCard({
  lessons,
  notice,
}: {
  lessons: OpenLesson[];
  /** 아직 다 읽지 못했을 때의 안내. 있으면 "풀 문제가 없어요"라고 하지 않는다. */
  notice?: React.ReactNode;
}) {
  const router = useRouter();
  const titleId = useId();

  return (
    <StudentCard as="section" aria-labelledby={titleId}>
      <StudentCardTitle id={titleId} icon="✏️">
        지금 열린 문제
      </StudentCardTitle>

      {lessons.length === 0 ? (
        notice ? null : (
          <p className="st-text-12-5 mt-1 text-st-ink-muted">
            지금은 풀 문제가 없어요. 선생님이 열어 주면 여기에 보여요.
          </p>
        )
      ) : (
        <ul className="divide-y divide-st-divider">
          {lessons.map((lesson) => (
            <li key={lesson.classroomId} className="py-3.5 first:pt-0 last:pb-0">
              {lesson.classroomLabel ? (
                <p className="st-text-12-5 mt-1 text-st-ink-muted">{lesson.classroomLabel}</p>
              ) : null}
              <div className="mt-1 flex items-center gap-2">
                <span className="st-text-14 min-w-0 font-semibold text-st-ink-soft">
                  {`${lesson.lessonNumber}차시${lesson.title ? ` | ${lesson.title}` : ""}`}
                </span>
                <StudentChip>진행 중</StudentChip>
              </div>
              {lesson.phase === "DONE" ? (
                <p className="st-text-12-5 mt-2 text-st-ink-muted">다 풀었어요.</p>
              ) : (
                <StudentButton
                  size="block"
                  className="mt-3"
                  onClick={() =>
                    router.push(`/lessons/${lesson.classroomId}/${lesson.lessonNumber}`)
                  }
                >
                  {lesson.phase === "IN_QUESTION" ? "이어서 풀기" : "문제 풀기"}
                </StudentButton>
              )}
            </li>
          ))}
        </ul>
      )}
      {notice ? <div className="mt-1">{notice}</div> : null}
    </StudentCard>
  );
}
