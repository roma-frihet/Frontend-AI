"use client";

// 관리자 버튼의 흐름 — 서버에 한 번 보내고, 관리자 목록을 전부 새로 받고, 실패하면 이유를 보여 준다.
// 교사를 승인하면 신청 목록과 교사 목록이, 정지하면 교사·학생 목록이 함께 바뀌므로 고르지 않고 다 받는다.

import { useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/lib/api-fetcher";

const ADMIN_API = "/api/v1/admin";

export const refreshAdminData = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({
    predicate: (query) =>
      typeof query.queryKey[0] === "string" && query.queryKey[0].startsWith(ADMIN_API),
  });

export function useAdminRun() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (task: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await task();
      await refreshAdminData(queryClient);
      return true;
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { run, busy, error, setError };
}
