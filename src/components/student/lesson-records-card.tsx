"use client";

// "차시별 기록" 카드. 최신 차시부터 이름, 내 점수, 반 평균을 보이고, 마감된 차시를 누르면 정답과 해설을 연다.
//
// 차시 목록, 점수 표, 지난 차시가 따로 있으면 같은 차시가 세 번 나와 화면이 붐빈다. 그래서 이 카드 하나로 모았다.
// 학기가 지나면 수십 차시가 되므로 최근 몇 차시만 보이고 나머지는 더 보기로 편다.

import { useState } from "react";
import { ChevronRight } from "lucide-react";

import {
  HIDDEN_SCORE_LABEL,
  isGoodScore,
  isPendingOpenLesson,
  isScoreHidden,
} from "@/components/student/score-label";
import { StudentCard } from "@/components/student/student-card";
import { StudentChip } from "@/components/student/student-chip";
import { LoadingState } from "@/components/states";
import { TextButton } from "@/components/text-action";
import type {
  StudentReportResponseOpenLesson,
  StudentReportResponseScore,
} from "@/api/generated/model";

/** 처음에 보이는 차시 수 */
const INITIAL_COUNT = 5;
/** 더 보기를 한 번 누를 때 늘어나는 차시 수 */
const MORE_COUNT = 10;

export function LessonRecordsCard({
  lessons,
  scores,
  openLesson,
  loading,
  onSelect,
}: {
  /** 차시 목록. 못 받았으면 비어 있고, 그때는 점수에 있는 차시만 번호로 보인다. */
  lessons: { lessonNumber?: number; title?: string; status?: string }[];
  scores: StudentReportResponseScore[];
  openLesson?: StudentReportResponseOpenLesson | null;
  loading: boolean;
  /** 마감된 차시를 눌렀을 때. 그 차시의 정답과 해설을 연다. */
  onSelect: (lessonNumber: number) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const lessonOf = new Map(lessons.map((lesson) => [lesson.lessonNumber, lesson]));
  const scoreOf = new Map(scores.map((score) => [score.lessonNumber, score]));
  const numbers = [...new Set([...lessonOf.keys(), ...scoreOf.keys()])]
    .filter((number) => number != null)
    .sort((a, b) => b - a);
  const shown = numbers.slice(0, visibleCount);
  const restCount = numbers.length - shown.length;

  return (
    // 탭 이름과 같아서 카드 제목은 보이지 않고 화면 읽기 프로그램에만 알린다.
    <StudentCard as="section" aria-label="차시별 기록">
      {loading ? (
        <LoadingState className="st-text-14 text-st-ink-muted" />
      ) : numbers.length === 0 ? (
        <p className="st-text-12-5 text-st-ink-muted">
          문제를 풀면 차시마다 기록이 여기에 쌓여요.
        </p>
      ) : (
        <ul className="divide-y divide-st-divider">
          {shown.map((number) => {
            const lesson = lessonOf.get(number);
            const score = scoreOf.get(number);
            const name = lesson?.title ? `${number}차시 · ${lesson.title}` : `${number}차시`;
            const average =
              score && !isScoreHidden(score) && score.classAverageCorrect != null
                ? `반 평균 ${score.classAverageCorrect.toFixed(1)}개`
                : null;
            const body = (
              <>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="st-text-14 truncate font-semibold text-st-ink">{name}</span>
                  {average ? <span className="st-text-12 text-st-ink-muted">{average}</span> : null}
                </span>
                <ScoreChip score={score} openLesson={openLesson} />
              </>
            );

            return (
              <li key={number}>
                {lesson?.status === "FINISHED" ? (
                  <button
                    type="button"
                    onClick={() => onSelect(number)}
                    aria-label={`${name} 정답과 해설 보기`}
                    className="flex min-h-12 w-full items-center gap-2 py-2 text-left"
                  >
                    {body}
                    <ChevronRight className="size-4 shrink-0 text-st-ink-muted" aria-hidden />
                  </button>
                ) : (
                  <div className="flex min-h-12 items-center gap-2 py-2">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {restCount > 0 ? (
        <TextButton
          size="sm"
          className="mt-1"
          onClick={() => setVisibleCount((count) => count + MORE_COUNT)}
        >
          {`이전 차시 더 보기 (${restCount}개)`}
        </TextButton>
      ) : numbers.length > INITIAL_COUNT ? (
        <TextButton
          tone="muted"
          size="sm"
          className="mt-1"
          onClick={() => setVisibleCount(INITIAL_COUNT)}
        >
          접기
        </TextButton>
      ) : null}
    </StudentCard>
  );
}

function ScoreChip({
  score,
  openLesson,
}: {
  score?: StudentReportResponseScore;
  openLesson?: StudentReportResponseOpenLesson | null;
}) {
  if (!score) return null;

  if (isPendingOpenLesson(score, openLesson)) {
    return (
      <StudentChip tone="sprout" size={12}>
        풀 차례
      </StudentChip>
    );
  }

  const { correctCount, questionCount } = score;
  if (isScoreHidden(score) || correctCount == null) {
    return (
      <StudentChip tone="neutral" size={12}>
        {isScoreHidden(score) ? HIDDEN_SCORE_LABEL : "응답 안 함"}
      </StudentChip>
    );
  }

  return (
    <StudentChip tone={isGoodScore(correctCount, questionCount) ? "green" : "blue"} size={12}>
      {`${correctCount} / ${questionCount}`}
    </StudentChip>
  );
}
