"use client";

// "최근 정답 확인" 카드 — 최근 차시의 내 점수와 반 평균.
//
// 수업이 끝나기 전에는 점수와 반 평균을 숨긴다. 그때는 %와 막대도 채우지 않는다.

import { useId } from "react";

import {
  HIDDEN_SCORE_LABEL,
  isGoodScore,
  isPendingOpenLesson,
  isScoreHidden,
} from "@/components/student/score-label";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { useCountUp } from "@/components/student/use-count-up";
import type {
  StudentReportResponseOpenLesson,
  StudentReportResponseScore,
} from "@/api/generated/model";

export function RecentScoreCard({
  score,
  openLesson,
  notice,
}: {
  score?: StudentReportResponseScore | null;
  openLesson?: StudentReportResponseOpenLesson | null;
  /** 아직 읽지 못했을 때 점수 대신 보일 안내 */
  notice?: React.ReactNode;
}) {
  const titleId = useId();

  return (
    <StudentCard as="section" aria-labelledby={titleId}>
      <StudentCardTitle id={titleId} icon="score">
        최근 정답 확인
      </StudentCardTitle>
      {notice ? (
        <div className="mt-1">{notice}</div>
      ) : score ? (
        <ScoreSummary score={score} openLesson={openLesson} />
      ) : (
        <p className="st-text-12-5 mt-1 text-st-ink-muted">푼 차시가 여기에 쌓여요.</p>
      )}
    </StudentCard>
  );
}

export function ScoreSummary({
  score,
  openLesson,
}: {
  score: StudentReportResponseScore;
  openLesson?: StudentReportResponseOpenLesson | null;
}) {
  const { correctCount, questionCount, classAverageCorrect } = score;
  const pending = isPendingOpenLesson(score, openLesson);
  const hidden = isScoreHidden(score);
  // 공개된 점수만 숫자로 다룬다.
  const opened = !hidden && correctCount != null ? correctCount : null;
  const percent =
    opened != null && questionCount ? Math.round((opened / questionCount) * 100) : null;

  // 공개된 점수는 화면에 들어올 때 0부터 차오른다. 오르는 동안의 숫자는 눈으로만 보인다.
  const { ref, progress } = useCountUp<HTMLDivElement>(percent != null);
  const rising = percent != null && progress < 1;

  const mine = pending
    ? "풀 차례"
    : hidden
      ? HIDDEN_SCORE_LABEL
      : opened == null
        ? "응답 안 함"
        : `${opened} / ${questionCount}문제`;
  const average = pending
    ? "–"
    : hidden
      ? HIDDEN_SCORE_LABEL
      : classAverageCorrect == null
        ? "–"
        : `${classAverageCorrect.toFixed(1)} / ${questionCount}문제`;

  return (
    <>
      <div className="st-text-14 mt-2 flex items-center justify-between font-bold">
        {rising ? (
          <>
            <span className="sr-only">{`최근 차시 정답: ${mine} ${percent}%`}</span>
            <span aria-hidden className="text-st-ink tabular-nums">
              {`최근 차시 정답: ${Math.round((opened ?? 0) * progress)} / ${questionCount}문제`}
            </span>
            <span aria-hidden className="font-extrabold text-st-sprout tabular-nums">
              {`${Math.round(percent * progress)}%`}
            </span>
          </>
        ) : (
          <>
            <span className="text-st-ink tabular-nums">{`최근 차시 정답: ${mine}`}</span>
            {percent != null ? (
              <span className="font-extrabold text-st-sprout tabular-nums">{`${percent}%`}</span>
            ) : null}
          </>
        )}
      </div>
      <div
        ref={ref}
        data-testid="recent-score-bar"
        className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-st-track"
      >
        <div
          className="h-full rounded-full bg-st-sprout"
          style={{ width: `${(percent ?? 0) * progress}%` }}
        />
      </div>
      <p className="st-text-14 mt-2.5 font-bold text-st-ink">{`반 평균: ${average}`}</p>
      {opened != null && isGoodScore(opened, questionCount) ? (
        <p className="st-text-12-5 mt-0.5 font-medium text-st-ink-muted">
          오늘의 학습도 참 잘했어요!
        </p>
      ) : null}
    </>
  );
}
