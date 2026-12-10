// 관리자 문제 목록. 교사 목록에서 ?teacher=로 짚어 들어올 수 있어 Suspense 안에서 그린다.

import { Suspense } from "react";

import { Questions } from "@/components/admin/questions";

// 관리자 가드는 로그인 확인 중이거나 다른 계정이면 이 페이지 대신 안내를 그린다. 그래서 instant 검사에서 뺀다.
export const instant = false;

export default function AdminQuestionsPage() {
  return (
    <Suspense fallback={null}>
      <Questions />
    </Suspense>
  );
}
