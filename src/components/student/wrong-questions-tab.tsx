"use client";

// 틀린 문제 모음.
//
// 마감된 차시의 것만 내려온다. 마감 전 차시의 틀린 문제는 오지 않는다 —
// 마감 전에 정답을 공개하지 않는다는 규칙과 같은 이유다.

import { ResultBadge } from "@/components/student/result-badge";
import { LoadError, LoadingState } from "@/components/states";
import { StudentCard } from "@/components/student/student-card";
import { LessonName } from "@/components/lesson-name";
import { useFindMyWrongQuestions } from "@/api/generated";

export function WrongQuestionsTab({ classroomId }: { classroomId: number }) {
  const wrong = useFindMyWrongQuestions(classroomId);
  const questions = wrong.data?.data ?? [];

  if (wrong.isPending) {
    return (
      <StudentCard>
        <LoadingState className="st-text-14 text-st-ink-muted" />
      </StudentCard>
    );
  }

  if (wrong.isLoadingError) {
    return (
      <StudentCard>
        <LoadError error={wrong.error} onRetry={() => void wrong.refetch()} />
      </StudentCard>
    );
  }

  if (questions.length === 0) {
    return (
      <StudentCard>
        <p className="st-text-12-5 text-st-ink-muted">
          아직 틀린 문제가 없어요. 수업이 끝나면 틀린 문제가 여기에 모여요.
        </p>
      </StudentCard>
    );
  }

  return (
    <ul className="grid gap-2.5">
      {questions.map((question) => (
        <li key={`${question.lessonNumber}-${question.questionIndex}`}>
          <StudentCard className="st-text-14 grid gap-2.5 text-st-ink">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="st-text-12-5 font-bold text-st-ink-muted">
                <LessonName number={question.lessonNumber} title={question.lessonTitle} />
              </span>
              <ResultBadge result={question.result} />
            </div>

            <p className="font-bold whitespace-pre-wrap">
              {(question.questionIndex ?? 0) + 1}. {question.content}
            </p>

            {question.correctAnswer ? (
              <div className="grid gap-1">
                <span className="st-text-12-5 font-bold text-st-ink-muted">정답</span>
                <p className="font-bold text-st-sprout-deep">{question.correctAnswer}</p>
              </div>
            ) : null}

            {question.explanation ? (
              <div className="grid gap-1">
                <span className="st-text-12-5 font-bold text-st-ink-muted">해설</span>
                <p className="whitespace-pre-wrap">{question.explanation}</p>
              </div>
            ) : null}
          </StudentCard>
        </li>
      ))}
    </ul>
  );
}
