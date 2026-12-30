"use client";

// 화면을 그리다 오류가 났을 때. 교사와 관리자 화면이 쓴다. 학생 화면은 (student)/error.tsx가 맡는다.

import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppButton } from "@/components/app-button";
import { AuthShell } from "@/components/auth/auth-shell";
import { firstScreen } from "@/lib/first-screen";

export default function ErrorScreen({ retry }: { error: unknown; retry: () => void }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();

  return (
    <AuthShell
      title="화면을 불러오지 못했어요"
      description="다시 시도해 주세요. 계속 안 되면 처음 화면으로 가 주세요."
    >
      <div className="grid gap-2">
        <AppButton
          block
          onClick={() => {
            // 받아 둔 자료 때문에 난 오류면 그대로 다시 그려도 또 난다.
            queryClient.clear();
            retry();
          }}
        >
          다시 시도
        </AppButton>
        {/* 화면에 남은 상태까지 버리려고 새로 불러온다. */}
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
