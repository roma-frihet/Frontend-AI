"use client";

// 수업 코드 크게 보기 — 학생들이 함께 보고 적거나 QR을 찍도록 칠판에 띄운다.
// QR은 브라우저 안에서 그린다. 코드를 바깥 서비스로 보내지 않는다.
//
// 다른 기기에서 코드를 닫거나 새로 발급해도 칠판에 옛 코드가 남지 않게 3초마다 다시 받는다.
// 닫으면 열기 전에 보던 반 상세로 돌아간다(router.back). 바로 열었다면 반 상세로 보낸다.

import { use } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";

import { AppButton } from "@/components/app-button";
import { classroomHref } from "@/components/teacher/classroom/use-classroom-query";
import { useJoinCode } from "@/components/teacher/use-join-code";
import { useRun } from "@/components/teacher/use-run";
import { ErrorText, LoadError, LoadingState } from "@/components/states";
import { Panel } from "@/components/surface";
import { issueJoinCode, useFindClassrooms } from "@/api/generated";
import { joinUrl } from "@/lib/pending-join";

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
              휴대폰 카메라로 QR을 비추거나 홈에서 코드를 입력해 주세요
            </p>
            <div className="my-6 flex flex-wrap items-center justify-center gap-x-16 gap-y-12">
              {/* 교실 뒤에서도 읽히게 크게, 칸 수가 가장 적은 오류 보정 단계(L)로 그린다. */}
              <QRCodeSVG
                value={joinUrl(window.location.origin, code)}
                level="L"
                title="수업 참여 QR"
                className="size-72 lg:size-96 2xl:size-128"
              />
              <div className="grid justify-items-center gap-6">
                <strong className="text-5xl leading-none font-extrabold tracking-wide text-primary-deep tabular-nums sm:text-8xl sm:tracking-widest">
                  {code}
                </strong>
                <p className="text-3xl font-bold tabular-nums sm:text-4xl">{leftText} 남음</p>
              </div>
            </div>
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
