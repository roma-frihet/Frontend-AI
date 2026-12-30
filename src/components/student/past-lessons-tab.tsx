"use client";

// 지난 차시 — 마감된 차시의 문제, 내 답, 정답과 해설을 읽기 전용으로 본다.
//
// 마감(FINISHED)한 차시만 결과가 열린다. 마감 전에는 정답을 공개하지 않는다는 규칙과 같다.
// 다시 푸는 것이 아니다.

import { useState } from "react";

import { BackLink } from "@/components/back-link";
import { QuestionImage, useImageRefresh } from "@/components/question-image";
import { ResultBadge } from "@/components/student/result-badge";
import { LoadError, LoadingState } from "@/components/states";
import { StudentCard, studentCardClass } from "@/components/student/student-card";
import { useFindMyLessonResult, useFindMyLessons } from "@/api/generated";
import { cn } from "cn";

export function PastLessonsTab({ classroomId }: { classroomId: number }) {
  const [openLessonNumber, setOpenLessonNumber] = useState<number | null>(null);

  const lessons = useFindMyLessons(classroomId);
  const finished = (lessons.data?.data ?? []).filter(
    (lesson) => lesson.status === "FINISHED",
  );

  if (openLessonNumber != null) {
    return (
      <LessonResult
        classroomId={classroomId}
        lessonNumber={openLessonNumber}
        onBack={() => setOpenLessonNumber(null)}
      />
    );
  }

  if (lessons.isPending) {
    return (
      <StudentCard>
        <LoadingState className="st-text-14 text-st-ink-muted" />
      </StudentCard>
    );
  }

  if (lessons.isLoadingError) {
    return (
      <StudentCard>
        <LoadError error={lessons.error} onRetry={() => void lessons.refetch()} />
      </StudentCard>
    );
  }

  if (finished.length === 0) {
    return (
      <StudentCard>
        <p className="st-text-12-5 text-st-ink-muted">
          수업이 끝나면 정답과 해설을 여기에서 볼 수 있어요.
        </p>
      </StudentCard>
    );
  }

  return (
    <ul className="grid gap-2.5">
      {finished.map((lesson) => (
        <li key={lesson.lessonNumber}>
          <button
            type="button"
            onClick={() => setOpenLessonNumber(lesson.lessonNumber ?? null)}
            className={cn(
              studentCardClass(),
              "flex w-full items-center justify-between gap-2 text-left",
            )}
          >
            <span className="grid gap-0.5">
              <span className="st-text-14 font-bold text-st-ink">{lesson.lessonNumber}차시</span>
              <span className="st-text-12-5 text-st-ink-muted">{lesson.title}</span>
            </span>
            <span className="st-text-12-5 font-bold whitespace-nowrap text-st-sprout-deep">결과 보기</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function LessonResult({
  classroomId,
  lessonNumber,
  onBack,
}: {
  classroomId: number;
  lessonNumber: number;
  onBack: () => void;
}) {
  const result = useFindMyLessonResult(classroomId, lessonNumber);
  const data = result.data?.data;
  const refreshImages = useImageRefresh(result.refetch);

  return (
    <div className="grid gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <BackLink onClick={onBack}>차시 목록</BackLink>
        {data ? (
          <p className="flex items-baseline gap-1.5">
            {data.correctCount == null ? (
              <b className="st-text-17 font-extrabold text-st-ink-muted">응답 안 함</b>
            ) : (
              <>
                <b className="st-text-20 font-extrabold tabular-nums text-st-sprout-deep">
                  {data.correctCount}
                </b>
                <span className="st-text-14 text-st-ink-muted">/ {data.questionCount}문제</span>
              </>
            )}
          </p>
        ) : null}
      </div>

      {result.isPending ? (
        <StudentCard>
          <LoadingState className="st-text-14 text-st-ink-muted" />
        </StudentCard>
      ) : result.isLoadingError ? (
        <StudentCard>
          <LoadError error={result.error} onRetry={() => void result.refetch()} />
        </StudentCard>
      ) : (
        <ul className="grid gap-2.5">
          {data?.questions?.map((question, index) => (
            <li key={question.questionId}>
              <StudentCard className="st-text-14 grid gap-2.5 text-st-ink">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-bold whitespace-pre-wrap">
                    {index + 1}. {question.content}
                  </p>
                  <ResultBadge result={question.result} />
                </div>
                {question.imageUrl ? (
                  <QuestionImage
                    src={question.imageUrl}
                    alt={`${index + 1}번 문제 사진`}
                    onBroken={refreshImages}
                    className="max-w-xl"
                  />
                ) : null}

                {/* 주관식도 options에 정답 문자열이 들어 있다. 보기로 그리면 안 된다.
                    응답에 문제 유형이 없어 답을 적었는지로 가른다. */}
                {question.answerText != null ? (
                  <div className="grid gap-2">
                    <ReviewRow label="내 답" value={question.answerText} />
                    <ReviewRow label="정답" value={question.correctAnswer} />
                  </div>
                ) : question.options?.length ? (
                  <ul className="grid gap-1.5">
                    {question.options.map((option) => {
                      const mine = option.id === question.selectedOptionId;
                      const answer = option.id === question.correctOptionId;

                      return (
                        <li
                          key={option.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-st-option border-2 px-3.5 py-2.5",
                            answer
                              ? "border-st-sprout bg-st-sprout-light font-bold text-st-sprout-deep"
                              : mine
                                ? "border-destructive bg-destructive-soft text-destructive"
                                : "border-st-choice-line",
                          )}
                        >
                          {option.content}
                          {answer ? <span className="sr-only">정답</span> : null}
                          {mine ? (
                            <span className="st-text-12-5 shrink-0 font-medium">내가 고른 답</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ReviewRow label="정답" value={question.correctAnswer} />
                )}

                {question.result === "NONE" ? (
                  <p className="st-text-12-5 text-st-ink-muted">
                    시간 안에 답하지 못한 문제예요.
                  </p>
                ) : null}

                {question.explanation ? (
                  <ReviewRow label="해설" value={question.explanation} />
                ) : null}
              </StudentCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;

  return (
    <div className="grid gap-1">
      <span className="st-text-12-5 font-bold text-st-ink-muted">{label}</span>
      <p className="whitespace-pre-wrap">{value}</p>
    </div>
  );
}
