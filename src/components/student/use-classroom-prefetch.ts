"use client";

// 학생 반 화면의 데이터를 미리 읽어 둔다. 탭을 처음 눌러도 로딩 없이 바로 보이게 하려는 용도다.
// 선읽기는 실패해도 던지지 않는다. 탭을 열면 각 화면의 훅이 다시 시도하고 오류를 보인다.

import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import {
  getFindMyLessonsQueryOptions,
  getFindMyReportQueryOptions,
  getFindMyWrongQuestionsQueryOptions,
} from "@/api/generated";

/** 홈의 반 카드에서 쓴다. 반 화면이 가장 먼저 그리는 리포트를 미리 받는다. */
export const prefetchClassroomReport = (queryClient: QueryClient, classroomId: number) =>
  queryClient.prefetchQuery(getFindMyReportQueryOptions(classroomId));

/** 반 화면에서 쓴다. 지난 차시와 틀린 문제 탭의 데이터를 `enabled`가 참이 되면 한 번 받는다. */
export function useClassroomTabPrefetch(classroomId: number | null, enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled || classroomId == null) return;
    void queryClient.prefetchQuery(getFindMyLessonsQueryOptions(classroomId));
    void queryClient.prefetchQuery(getFindMyWrongQuestionsQueryOptions(classroomId));
  }, [queryClient, classroomId, enabled]);
}
