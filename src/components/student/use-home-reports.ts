"use client";

// 홈의 "지금 열린 문제"와 "최근 정답 확인"에 쓸 반 리포트를 모아 읽는다.
//
// 모든 반을 읽지 않는다. 열린 차시가 있는 반과 가장 최근 학년도의 반이면 두 카드를 채울 수 있다.

import { useEffect } from "react";
import { useQueries, useQueryClient } from "@tanstack/react-query";

import type { OpenLesson } from "@/components/student/open-lesson-card";
import { getFindMyReportQueryKey, getFindMyReportQueryOptions } from "@/api/generated";
import type { ClassroomMembershipResponseResult } from "@/api/generated/model";

/** 카드를 다 채우지 못한 까닭. 다 읽었으면 null이다. */
export type ReportsProblem = "loading" | { error: unknown; retry: () => void } | null;

export function useHomeReports(
  memberships: ClassroomMembershipResponseResult[],
  /** 반 목록을 받은 시각. 리포트와 어느 쪽이 새것인지 견준다. */
  membershipsUpdatedAt: number,
  ready: boolean,
) {
  const queryClient = useQueryClient();
  // 서버가 학년도 내림차순으로 주므로 첫 반의 학년도가 가장 최근이다.
  const latestYear = memberships[0]?.schoolYear;
  // id는 음수일 수도 있어 양수로 거르지 않는다.
  const targets = memberships.filter(
    (item) =>
      item.classroomId != null &&
      (item.openLessonNumber != null || item.schoolYear === latestYear),
  );

  const results = useQueries({
    queries: targets.map((item) =>
      getFindMyReportQueryOptions(item.classroomId!, {
        query: { enabled: ready, refetchOnWindowFocus: "always" },
      }),
    ),
  });
  const reports = targets.map((membership, index) => {
    const result = results[index];
    const data = result.data?.data;
    // 열린 차시가 반 목록과 다르고 리포트가 더 오래됐으면 옛 리포트다. 다시 받을 때까지 쓰지 않는다.
    // 리포트가 더 새것이면 목록을 받은 뒤에 차시가 닫힌 것이라 리포트를 믿는다.
    const outdated =
      data != null &&
      result.dataUpdatedAt < membershipsUpdatedAt &&
      (membership.openLessonNumber ?? null) !== (data.openLesson?.lessonNumber ?? null);
    // 이 목록을 받은 뒤 이미 한 번 실패했으면 다음 목록을 받을 때까지 저절로 다시 읽지 않는다.
    const refetchFailed = outdated && result.errorUpdatedAt >= membershipsUpdatedAt;
    return { membership, result, data: outdated ? undefined : data, outdated, refetchFailed };
  });

  const outdatedIds = reports
    .filter(({ outdated, refetchFailed, result }) => outdated && !refetchFailed && !result.isFetching)
    .map(({ membership }) => membership.classroomId)
    .join();
  useEffect(() => {
    // 로그인을 확인하기 전에는 조회가 꺼져 있어 다시 읽으라는 요청이 버려진다.
    if (!ready || !outdatedIds) return;
    for (const id of outdatedIds.split(",")) {
      void queryClient.refetchQueries({ queryKey: getFindMyReportQueryKey(Number(id)) });
    }
  }, [queryClient, ready, outdatedIds]);

  const problemOf = (items: typeof reports): ReportsProblem => {
    const failed = items.filter(
      // 목록을 받을 때마다 다시 읽는 동안에도 안내가 깜빡이지 않게 성공할 때까지 오류로 둔다.
      ({ result, outdated }) => result.isLoadingError || (outdated && result.isRefetchError),
    );
    if (failed.length > 0) {
      return {
        error: failed[0].result.error,
        retry: () => failed.forEach(({ result }) => void result.refetch()),
      };
    }
    return items.some(({ result, outdated }) => result.isPending || outdated) ? "loading" : null;
  };

  const opened = reports.filter(({ membership }) => membership.openLessonNumber != null);
  const openLessons = opened.flatMap(({ membership, data }): OpenLesson[] => {
    // 반 목록을 받은 뒤 닫힌 차시는 리포트에 없다.
    const lesson = data?.openLesson;
    if (lesson?.lessonNumber == null) return [];
    return [
      {
        classroomId: membership.classroomId!,
        classroomLabel:
          memberships.length > 1
            ? `${membership.grade}학년 ${membership.subjectName} ${membership.classNo}반`
            : undefined,
        lessonNumber: lesson.lessonNumber,
        title: lesson.title,
        phase: lesson.phase,
        nextIndex: lesson.nextIndex,
      },
    ];
  });

  // 서버 순서대로 보며 점수가 있는 첫 반을 쓴다. 앞 반을 아직 못 읽었으면 뒤 반의 점수로 대신하지 않는다.
  const latest = reports.filter(({ membership }) => membership.schoolYear === latestYear);
  const first = latest.find(({ data }) => !data || data.latestScore != null);

  return {
    openLessons,
    openProblem: problemOf(opened),
    recentReport: first?.data,
    /** 가장 최근 학년도의 반 리포트. 새로 공개된 결과를 찾을 때 쓴다. */
    latestReports: latest.flatMap(({ membership, data }) => (data ? [{ membership, data }] : [])),
    recentProblem: problemOf(first ? [first] : []),
  };
}
