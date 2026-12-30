"use client";

// 홈의 "새 결과가 나왔어요" 카드. 공개된 결과를 아직 확인하지 않았을 때만 보인다.
//
// 결과 보기나 닫기를 누르면 확인한 것으로 적는다. 화면에 한 번 그려졌다고 지우면 스쳐 지나간 학생이 놓친다.
// 지난 결과는 수업 탭의 반 화면에서 언제든 다시 본다.

import { useId } from "react";
import { useRouter } from "next/navigation";

import { ScoreSummary } from "@/components/student/recent-score-card";
import { StudentButton } from "@/components/student/student-button";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { TextButton } from "@/components/text-action";
import type { StudentReportResponseScore } from "@/api/generated/model";

export function NewResultCard({
  classroomId,
  classroomLabel,
  score,
  onSeen,
}: {
  classroomId: number;
  /** 여러 반을 함께 보일 때만 넘긴다 */
  classroomLabel?: string;
  score: StudentReportResponseScore;
  onSeen: () => void;
}) {
  const router = useRouter();
  const titleId = useId();

  return (
    <StudentCard as="section" aria-labelledby={titleId} data-testid="new-result-card">
      <div className="flex items-center justify-between">
        <StudentCardTitle id={titleId} icon="result">
          새 결과가 나왔어요
        </StudentCardTitle>
        <TextButton tone="muted" size="sm" onClick={onSeen}>
          닫기
        </TextButton>
      </div>
      <p className="st-text-12-5 mt-0.5 text-st-ink-muted">
        {`${classroomLabel ? `${classroomLabel} · ` : ""}${score.lessonNumber}차시`}
      </p>
      <ScoreSummary score={score} />
      <StudentButton
        size="block"
        className="mt-3"
        onClick={() => {
          onSeen();
          router.push(`/classrooms/${classroomId}`);
        }}
      >
        자세히 보기
      </StudentButton>
    </StudentCard>
  );
}
