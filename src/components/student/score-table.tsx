// 차시별 내 정답 수와 반 평균.
//
// 미응시는 0점이 아니다. 서버가 correctCount를 null로 구분해 주므로 그대로 구분해 보여 준다.

import type { StudentReportResponseOpenLesson, StudentReportResponseScore } from "@/api/generated/model";
import { HIDDEN_SCORE_LABEL, isPendingOpenLesson, isScoreHidden } from "@/components/student/score-label";

export function ScoreTable({
  scores,
  openLesson,
}: {
  scores: StudentReportResponseScore[];
  openLesson?: StudentReportResponseOpenLesson | null;
}) {
  return (
    <table className="st-text-14 w-full text-left text-st-ink">
      <thead>
        <tr className="st-text-12-5 border-b border-st-divider text-st-ink-muted">
          <th scope="col" className="py-2 font-medium">차시</th>
          <th scope="col" className="py-2 text-right font-medium">내 정답</th>
          <th scope="col" className="py-2 text-right font-medium">반 평균</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((score) => (
          <tr key={score.lessonNumber} className="border-b border-st-divider last:border-0">
            <td className="py-2.5 font-semibold">{score.lessonNumber}차시</td>
            <td className="py-2.5 text-right font-bold tabular-nums">
              {isPendingOpenLesson(score, openLesson)
                ? "풀 차례"
                : isScoreHidden(score)
                  ? HIDDEN_SCORE_LABEL
                  : score.correctCount == null
                    ? "응답 안 함"
                    : `${score.correctCount} / ${score.questionCount}`}
            </td>
            <td className="py-2.5 text-right tabular-nums text-st-blue">
              {isPendingOpenLesson(score, openLesson)
                ? "–"
                : isScoreHidden(score)
                  ? HIDDEN_SCORE_LABEL
                  : score.classAverageCorrect == null
                    ? "–"
                    : score.classAverageCorrect.toFixed(1)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
