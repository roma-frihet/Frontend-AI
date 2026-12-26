// 문제 풀기 화면의 껍데기.
//
// cacheComponents가 켜져 있어 라우트는 정적 껍데기를 먼저 내보낸다.
// 실제 내용은 로그인한 학생의 응시 상태라 미리 만들 수 없으므로 Suspense 안에서 받는다.

import { Suspense } from "react";
import type { Viewport } from "next";

import { SolveLesson } from "@/components/student/solve-lesson";

// 문제와 사진을 두 손가락으로 키워 볼 수 있게, 학생 layout의 확대 제한을 푼다.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: undefined,
};

export default function SolveLessonPage({
  params,
}: PageProps<"/lessons/[classroomId]/[lessonNumber]">) {
  return (
    // 받는 동안에도 하단 탭이 없는 화면이라는 표시를 남겨 배경 언덕이 움직이지 않게 한다.
    <Suspense fallback={<div data-student-no-nav />}>
      <SolveLesson params={params} />
    </Suspense>
  );
}
