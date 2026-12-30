"use client";

// 합류 코드 — 수업 시작할 때 띄워 두는 용도다. 반 상세 머리에 붙는다.
//
// 승인 절차는 없다. 코드를 아는 사람은 그대로 들어온다. 대신 5분 뒤 만료되고,
// 다시 발급하면 이전 코드는 즉시 무효가 된다. 그래서 남은 시간을 함께 보여 준다.

import Link from "next/link";

import { AppButton } from "@/components/app-button";
import { useJoinCode } from "@/components/teacher/use-join-code";
import { closeJoinCode, issueJoinCode } from "@/api/generated";
import type { ClassroomResponseResult } from "@/api/generated/model";

export function JoinCodeCard({
  classroom,
  busy,
  onRun,
}: {
  classroom: ClassroomResponseResult;
  busy: boolean;
  onRun: (task: () => Promise<unknown>) => void;
}) {
  const { code, leftText } = useJoinCode(classroom);
  const id = classroom.id ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
      <span className="text-sm font-bold text-muted-foreground">수업 코드</span>
      {code ? (
        <>
          <strong className="text-2xl font-extrabold tracking-widest text-primary-deep tabular-nums">
            {code}
          </strong>
          <span className="text-sm text-muted-foreground tabular-nums">
            {leftText} 남음
          </span>
          <Link
            href={`/teacher/classrooms/${id}/code`}
            className="inline-flex h-9 items-center rounded-md border border-border px-3 font-medium transition-colors hover:bg-secondary"
          >
            크게 보기
          </Link>
          <AppButton
            variant="outline"
            className="h-9 px-3"
            disabled={busy}
            onClick={() => onRun(() => closeJoinCode(id))}
          >
            코드 닫기
          </AppButton>
        </>
      ) : (
        <AppButton
          className="h-9 px-3"
          disabled={busy}
          onClick={() => onRun(() => issueJoinCode(id))}
        >
          코드 발급
        </AppButton>
      )}
    </div>
  );
}
