"use client";

// "지금 열린 문제" 카드. 열린 차시마다 한 줄씩 보이고, 풀 차례면 오른쪽에 바로 풀러 가는 버튼이 있다.
//
// 다 푼 차시는 할 일이 없어 보이지 않는다. 처음에는 몇 개만 보인 뒤 나머지는 더 보기로 편다.

import { useId, useState } from "react";
import { useRouter } from "next/navigation";

import { StudentButton } from "@/components/student/student-button";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { TextButton } from "@/components/text-action";
import type { StudentReportResponseOpenLessonPhase } from "@/api/generated/model";

const INITIAL_COUNT = 3;

export type OpenLesson = {
  classroomId: number;
  /** 여러 반을 함께 보일 때만 넘긴다 */
  classroomLabel?: string;
  lessonNumber: number;
  title?: string;
  phase?: StudentReportResponseOpenLessonPhase;
  /** 다음에 풀 문제 순서. 0보다 크면 풀다 나간 것이다. */
  nextIndex?: number;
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
  const [showAll, setShowAll] = useState(false);
  const todo = lessons.filter((lesson) => lesson.phase !== "DONE");
  const shown = showAll ? todo : todo.slice(0, INITIAL_COUNT);
  const hiddenCount = todo.length - shown.length;

  return (
    <StudentCard as="section" aria-labelledby={titleId}>
      <StudentCardTitle id={titleId} icon="solve">
        지금 열린 문제
      </StudentCardTitle>

      {todo.length === 0 ? (
        notice ? null : (
          <p className="st-text-12-5 mt-1 text-st-ink-muted">
            {lessons.length > 0
              ? "열린 문제를 다 풀었어요. 잘했어요!"
              : "지금은 풀 문제가 없어요. 선생님이 열어 주면 여기에 보여요."}
          </p>
        )
      ) : (
        <ul className="divide-y divide-st-divider">
          {shown.map((lesson) => (
            <li
              key={lesson.classroomId}
              className="flex items-center gap-3 py-3 first:pt-1 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                {lesson.classroomLabel ? (
                  <p className="st-text-12-5 truncate text-st-ink-muted">{lesson.classroomLabel}</p>
                ) : null}
                <p className="st-text-14 truncate font-semibold text-st-ink-soft">
                  {`${lesson.lessonNumber}차시${lesson.title ? ` · ${lesson.title}` : ""}`}
                </p>
              </div>
              <StudentButton
                className="shrink-0"
                onClick={() => router.push(`/lessons/${lesson.classroomId}/${lesson.lessonNumber}`)}
              >
                {lesson.phase === "IN_QUESTION" || (lesson.nextIndex ?? 0) > 0
                  ? "이어서 풀기"
                  : "문제 풀기"}
              </StudentButton>
            </li>
          ))}
        </ul>
      )}
      {hiddenCount > 0 ? (
        <TextButton size="sm" className="mt-3" onClick={() => setShowAll(true)}>
          {`열린 문제 ${hiddenCount}개 더 보기`}
        </TextButton>
      ) : null}
      {notice ? <div className="mt-1">{notice}</div> : null}
    </StudentCard>
  );
}
