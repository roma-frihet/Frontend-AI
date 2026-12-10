// 관리자 학생 목록. 고른 학교를 주소(?school=)에 두므로 Suspense 안에서 그린다.

import { Suspense } from "react";

import { Students } from "@/components/admin/students";

// 관리자 가드는 로그인 확인 중이거나 다른 계정이면 이 페이지 대신 안내를 그린다. 그래서 instant 검사에서 뺀다.
export const instant = false;

export default function AdminStudentsPage() {
  return (
    <Suspense fallback={null}>
      <Students />
    </Suspense>
  );
}
