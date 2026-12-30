"use client";

// 학생 화면을 그리다 오류가 났을 때.

import { useQueryClient } from "@tanstack/react-query";

import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";

export default function StudentErrorScreen({ retry }: { error: unknown; retry: () => void }) {
  const queryClient = useQueryClient();

  return (
    <StudentAuthShell
      title="화면을 불러오지 못했어요"
      description="다시 시도해 주세요. 계속 안 되면 처음 화면으로 가 주세요."
    >
      <div className="grid gap-2">
        <StudentButton
          size="submit"
          onClick={() => {
            // 받아 둔 자료 때문에 난 오류면 그대로 다시 그려도 또 난다.
            queryClient.clear();
            retry();
          }}
        >
          다시 시도
        </StudentButton>
        {/* 화면에 남은 상태까지 버리려고 새로 불러온다. */}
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
