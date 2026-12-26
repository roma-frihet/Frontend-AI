"use client";

// 지난 차시 — 마감된 차시의 문제, 내 답, 정답과 해설을 읽기 전용으로 본다.
//
// 마감(FINISHED)한 차시만 결과가 열린다. 마감 전에는 정답을 공개하지 않는다는 규칙과 같다.
// 다시 푸는 것이 아니다.

import { useState } from "react";

import { BackLink } from "@/components/back-link";
import { QuestionImage, useImageRefresh } from "@/components/question-image";
import { ResultBadge } from "@/components/student/result-badge";
import { MascotNote } from "@/components/student/mascot";
import { LoadingSkeleton, SkeletonBlock } from "@/components/states";
import { Panel, panelClass } from "@/components/surface";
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
      // 차시 목록 한 줄(번호와 제목, 오른쪽 "결과 보기")과 같은 자리
      <LoadingSkeleton className="grid gap-4">
        {[0, 1, 2].map((i) => (
          <Panel key={i} className="flex items-center justify-between">
            <span className="grid gap-1.5">
              <SkeletonBlock className="h-6 w-16" />
              <SkeletonBlock className="h-5 w-40" />
            </span>
            <SkeletonBlock className="h-5 w-16" />
          </Panel>
        ))}
      </LoadingSkeleton>
    );
  }

  if (finished.length === 0) {
    return (
      <Panel>
        <MascotNote pose="water">
          <p className="text-muted-foreground">
            수업이 끝나면 정답과 해설을 여기에서 볼 수 있어요.
          </p>
        </MascotNote>
      </Panel>
    );
  }

  return (
    <ul className="m-0 grid list-none gap-4 p-0">
      {finished.map((lesson) => (
        <li key={lesson.lessonNumber}>
          <button
            type="button"
            onClick={() => setOpenLessonNumber(lesson.lessonNumber ?? null)}
            className={cn(panelClass({ interactive: true }), "flex w-full items-center justify-between")}
          >
            <span className="grid gap-0.5">
              <span className="font-bold">{lesson.lessonNumber}차시</span>
              <span className="text-sm text-muted-foreground">{lesson.title}</span>
            </span>
            <span className="text-sm font-medium text-primary-deep">결과 보기</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function LessonResult({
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
    <div className="grid gap-gap">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <BackLink onClick={onBack}>차시 목록</BackLink>
        {data ? (
          <p className="flex items-baseline gap-1.5">
            {data.correctCount == null ? (
              <b className="text-lg font-extrabold text-muted-foreground">응답 안 함</b>
            ) : (
              <>
                <b className="text-2xl font-extrabold tabular-nums text-primary-deep">
                  {data.correctCount}
                </b>
                <span className="text-muted-foreground">/ {data.questionCount}문제</span>
              </>
            )}
          </p>
        ) : null}
      </div>

      {result.isPending ? (
        // 문제 카드(문제 글, 보기 줄)와 같은 자리
        <LoadingSkeleton className="grid gap-gap">
          {[0, 1].map((i) => (
            <Panel key={i}>
              <SkeletonBlock className="h-6 w-3/4" />
              <SkeletonBlock className="h-10 w-full" />
              <SkeletonBlock className="h-10 w-full" />
            </Panel>
          ))}
        </LoadingSkeleton>
      ) : (
        <ul className="m-0 grid list-none gap-gap p-0">
          {data?.questions?.map((question, index) => (
            <li key={question.questionId}>
              <Panel>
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
                    className="mt-3 max-w-xl"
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
                  <ul className="m-0 grid list-none gap-1.5 p-0">
                    {question.options.map((option) => {
                      const mine = option.id === question.selectedOptionId;
                      const answer = option.id === question.correctOptionId;

                      return (
                        <li
                          key={option.id}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-md border-2 px-4 py-2.5",
                            answer
                              ? "border-success bg-success-soft font-bold text-success"
                              : mine
                                ? "border-destructive bg-destructive-soft text-destructive"
                                : "border-muted",
                          )}
                        >
                          {option.content}
                          {mine ? (
                            <span className="text-sm font-medium">내가 고른 답</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ReviewRow label="정답" value={question.correctAnswer} />
                )}

                {question.result === "NONE" ? (
                  <p className="text-sm text-muted-foreground">
                    시간 안에 답하지 못한 문제예요.
                  </p>
                ) : null}

                {question.explanation ? (
                  <ReviewRow label="해설" value={question.explanation} />
                ) : null}
              </Panel>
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
      <span className="text-sm font-bold text-muted-foreground">{label}</span>
      <p className="whitespace-pre-wrap">{value}</p>
    </div>
  );
}
