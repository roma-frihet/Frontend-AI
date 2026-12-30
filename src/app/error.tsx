"use client";

// 화면을 그리다 오류가 났을 때. 교사와 관리자 화면이 쓴다. 학생 화면은 (student)/error.tsx가 맡는다.
//
// Next가 주는 retry 대신 화면을 새로 불러온다. 받아 둔 자료나 화면에 남은 상태 때문에 난 오류도 풀리고,
// retry와 달리 풀이 화면이 쌓아 둔 방문 기록의 표시(use-back-guard)를 지우지 않는다.

import { usePathname } from "next/navigation";

import { AppButton } from "@/components/app-button";
import { AuthShell } from "@/components/auth/auth-shell";
import { firstScreen } from "@/lib/first-screen";

export default function ErrorScreen() {
  const pathname = usePathname();

  return (
    <AuthShell
      title="화면을 불러오지 못했어요"
      description="다시 시도해 주세요. 계속 안 되면 처음 화면으로 가 주세요."
    >
      <div className="grid gap-2">
        <AppButton block onClick={() => window.location.reload()}>
          다시 시도
        </AppButton>
        <AppButton
          block
          variant="outline"
          onClick={() => window.location.assign(firstScreen(pathname))}
        >
          처음 화면으로
        </AppButton>
      </div>
    </AuthShell>
  );
}
