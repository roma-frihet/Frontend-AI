"use client";

// 계정 정지와 해제. 교사와 학생 모두 userId로 정지하고, 목록의 isSuspended로 상태를 본다.
// 정지해도 이미 받은 토큰은 만료(최대 1시간)될 때까지 쓸 수 있어 확인 창에서 알린다.

import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { TOKEN_GRACE_NOTE } from "@/components/admin/format";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { suspendAccount, unsuspendAccount } from "@/api/generated";

export type SuspensionTarget = { userId: string; name: string; isSuspended: boolean };

/** 목록 한 화면에 정지·해제 창을 하나씩 두고, 줄의 버튼은 open만 부른다. */
export function useSuspension(run: (task: () => Promise<unknown>) => Promise<boolean>, busy: boolean) {
  const [target, setTarget] = useState<SuspensionTarget | null>(null);
  const close = () => setTarget(null);

  const dialogs = (
    <>
      <ReasonDialog
        open={target != null && !target.isSuspended}
        onOpenChange={(open) => !open && close()}
        title={`${target?.name ?? ""} 계정을 정지할까요?`}
        description={`로그인할 수 없게 돼요. ${TOKEN_GRACE_NOTE}`}
        label="정지 사유"
        placeholder="관리자만 보는 메모예요."
        confirmLabel="정지"
        danger
        busy={busy}
        onConfirm={(reason) => {
          const userId = target?.userId;
          close();
          if (userId) void run(() => suspendAccount(userId, { reason }));
        }}
      />
      <ConfirmDialog
        open={target != null && target.isSuspended}
        onOpenChange={(open) => !open && close()}
        title={`${target?.name ?? ""} 계정의 정지를 풀까요?`}
        description="바로 다시 로그인할 수 있어요."
        confirmLabel="정지 풀기"
        busy={busy}
        onConfirm={() => {
          const userId = target?.userId;
          close();
          if (userId) void run(() => unsuspendAccount(userId));
        }}
      />
    </>
  );

  return { open: setTarget, dialogs };
}
