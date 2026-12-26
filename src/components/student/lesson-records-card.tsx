// "차시별 기록" 카드. 최신 차시부터 이름과 내 점수를 보이고, 풀 차례인 차시는 바로 풀러 가게 한다.

import { useId } from "react";
import Link from "next/link";

import {
  HIDDEN_SCORE_LABEL,
  isGoodScore,
  isScoreHidden,
} from "@/components/student/score-label";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { StudentChip } from "@/components/student/student-chip";
import { LoadingState } from "@/components/states";
import type {
  StudentReportResponseOpenLesson,
  StudentReportResponseScore,
} from "@/api/generated/model";

export function LessonRecordsCard({
  classroomId,
  lessons,
  scores,
  openLesson,
  loading,
}: {
  classroomId: number;
  /** 차시 목록. 못 받았으면 비어 있고, 그때는 점수에 있는 차시만 번호로 보인다. */
  lessons: { lessonNumber?: number; title?: string }[];
  scores: StudentReportResponseScore[];
  openLesson?: StudentReportResponseOpenLesson | null;
  loading: boolean;
}) {
  const titleId = useId();
  const titles = new Map(lessons.map((lesson) => [lesson.lessonNumber, lesson.title]));
  const scoreOf = new Map(scores.map((score) => [score.lessonNumber, score]));
  const numbers = [...new Set([...titles.keys(), ...scoreOf.keys()])]
    .filter((number) => number != null)
    .sort((a, b) => b - a);

  return (
    <StudentCard as="section" aria-labelledby={titleId}>
      <StudentCardTitle id={titleId} size={16} className="mb-2.5">
        차시별 기록
      </StudentCardTitle>

      {loading ? (
        <LoadingState className="st-text-14 text-st-ink-muted" />
      ) : numbers.length === 0 ? (
        <p className="st-text-12-5 text-st-ink-muted">
          문제를 풀면 차시마다 기록이 여기에 쌓여요.
        </p>
      ) : (
        <ul className="st-text-14 divide-y divide-st-divider">
          {numbers.map((number) => {
            const title = titles.get(number);
            const name = title ? `${number}차시 · ${title}` : `${number}차시`;
            const score = scoreOf.get(number);
            const solving = number === openLesson?.lessonNumber && openLesson.phase !== "DONE";

            return (
              <li key={number} className="flex items-center justify-between gap-2 py-2.5">
                {solving ? (
                  <>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2 shrink-0 rounded-full bg-st-sprout" aria-hidden />
                      <span className="font-bold text-st-ink">{name}</span>
                    </span>
                    <Link
                      href={`/lessons/${classroomId}/${number}`}
                      aria-label={`${number}차시 진행 중`}
                      className="st-text-11 rounded-full bg-st-sprout px-2.5 py-1 font-bold whitespace-nowrap text-white"
                    >
                      진행 중
                    </Link>
                  </>
                ) : (
                  <>
                    <span className="min-w-0 font-semibold text-st-ink">{name}</span>
                    {score ? <ScoreChip score={score} /> : null}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </StudentCard>
  );
}

function ScoreChip({ score }: { score: StudentReportResponseScore }) {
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
