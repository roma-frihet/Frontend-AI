"use client";

// 학생 화면을 그리다 오류가 났을 때. 새로 불러오는 까닭은 app/error.tsx에 있다.

import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";

export default function StudentErrorScreen() {
  return (
    <StudentAuthShell
      title="화면을 불러오지 못했어요"
      description="다시 시도해 주세요. 계속 안 되면 처음 화면으로 가 주세요."
    >
      <div className="grid gap-2">
        <StudentButton size="submit" onClick={() => window.location.reload()}>
          다시 시도
        </StudentButton>
        <StudentButton
          size="submit"
          tone="plain"
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 오류가 난 상태를 버린다
          onClick={() => window.location.assign("/")}
        >
          처음 화면으로
        </StudentButton>
      </div>
    </StudentAuthShell>
  );
}
