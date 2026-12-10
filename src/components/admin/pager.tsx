"use client";

// 목록 아래의 쪽 넘김. 서버가 주는 pageInfo를 그대로 쓴다(page는 0부터).

import type { PageInfo } from "@/api/generated/model";
import { AppButton } from "@/components/app-button";

export function Pager({ info, onPage }: { info?: PageInfo; onPage: (page: number) => void }) {
  const page = info?.page ?? 0;
  const total = info?.totalPages ?? 0;
  if (total <= 1) return null;

  return (
    <nav aria-label="쪽 넘기기" className="flex items-center justify-center gap-3">
      <AppButton variant="outline" disabled={page <= 0} onClick={() => onPage(page - 1)}>
        이전
      </AppButton>
      <span className="text-sm text-muted-foreground tabular-nums">
        {page + 1} / {total}
      </span>
      <AppButton variant="outline" disabled={!info?.hasNext} onClick={() => onPage(page + 1)}>
        다음
      </AppButton>
    </nav>
  );
}
