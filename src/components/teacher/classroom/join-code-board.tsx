"use client";

// 수업 코드 크게 보기 — 학생들이 함께 보고 적도록 칠판에 띄운다.
//
// 다른 기기에서 코드를 닫거나 새로 발급해도 칠판에 옛 코드가 남지 않게 3초마다 다시 받는다.
// 닫으면 열기 전에 보던 반 상세로 돌아간다(router.back). 바로 열었다면 반 상세로 보낸다.

import { use } from "react";
import { useRouter } from "next/navigation";

import { AppButton } from "@/components/app-button";
import { classroomHref } from "@/components/teacher/classroom/use-classroom-query";
import { useJoinCode } from "@/components/teacher/use-join-code";
import { useRun } from "@/components/teacher/use-run";
import { ErrorText, LoadError, LoadingState } from "@/components/states";
import { Panel } from "@/components/surface";
import { issueJoinCode, useFindClassrooms } from "@/api/generated";

const REFRESH_MS = 3000;

export function JoinCodeBoard({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId: raw } = use(params);
  const classroomId = Number(raw);
  const router = useRouter();

  const classrooms = useFindClassrooms({ query: { refetchInterval: REFRESH_MS } });
  const classroom = classrooms.data?.data.find((room) => room.id === classroomId);
  const { code, leftText } = useJoinCode(classroom);
  const { run, busy, error } = useRun();

  const close = () => {
    if (window.history.length > 1) router.back();
    else router.push(classroomHref(classroomId, {}));
  };

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] gap-5 bg-background px-4 py-6 sm:px-9 sm:py-7">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold sm:text-4xl">
          {classroom
            ? `${classroom.grade}학년 ${classroom.classNo}반 ${classroom.subjectName}`
            : "수업 코드"}
        </h1>
        <AppButton variant="outline" onClick={close}>
          반으로 돌아가기
        </AppButton>
      </header>

      <Panel as="section" aria-label="수업 코드" className="content-center justify-items-center gap-6 text-center">
        {classrooms.isPending ? (
          <LoadingState />
        ) : !classrooms.data ? (
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        ) : !classroom ? (
          <p className="text-xl text-muted-foreground">지워졌거나 다른 선생님의 반이에요.</p>
        ) : code ? (
          <>
            <p className="text-2xl font-bold text-muted-foreground sm:text-3xl">
              홈의 참여하기를 누르고 수업 코드를 입력해 주세요
            </p>
            <strong className="text-5xl leading-none font-extrabold tracking-wide text-primary-deep tabular-nums sm:text-8xl sm:tracking-widest lg:text-9xl">
              {code}
            </strong>
            <p className="text-3xl font-bold tabular-nums sm:text-4xl">{leftText} 남음</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-bold sm:text-3xl">지금 쓸 수 있는 수업 코드가 없어요</p>
            <AppButton disabled={busy} onClick={() => void run(() => issueJoinCode(classroomId))}>
              새 코드 발급
            </AppButton>
            <ErrorText error={error} />
          </>
        )}
      </Panel>
    </div>
  );
}
