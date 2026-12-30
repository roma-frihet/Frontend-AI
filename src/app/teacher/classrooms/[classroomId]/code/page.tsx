// 수업 코드 크게 보기 — 칠판에 띄우는 발표용 화면이라 사이드바 없이 그린다.

import { Suspense } from "react";

import { JoinCodeBoard } from "@/components/teacher/classroom/join-code-board";

export default function JoinCodePage({
  params,
}: PageProps<"/teacher/classrooms/[classroomId]/code">) {
  return (
    <Suspense fallback={null}>
      <JoinCodeBoard params={params} />
    </Suspense>
  );
}
