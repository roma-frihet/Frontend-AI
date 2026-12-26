"use client";

// 홈의 "지금 열린 문제"와 "최근 정답 확인"에 쓸 반 리포트를 모아 읽는다.
//
// 모든 반을 읽지 않는다. 열린 차시가 있는 반과 가장 최근 학년도의 반이면 두 카드를 채울 수 있다.

import { useQueries } from "@tanstack/react-query";

import type { OpenLesson } from "@/components/student/open-lesson-card";
import { getFindMyReportQueryOptions } from "@/api/generated";
import type { ClassroomMembershipResponseResult } from "@/api/generated/model";

/** 카드를 다 채우지 못한 까닭. 다 읽었으면 null이다. */
export type ReportsProblem = "loading" | { error: unknown; retry: () => void } | null;

export function useHomeReports(memberships: ClassroomMembershipResponseResult[], ready: boolean) {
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
      getFindMyReportQueryOptions(item.classroomId!, { query: { enabled: ready } }),
    ),
  });
  const reports = targets.map((membership, index) => ({
    membership,
    result: results[index],
    data: results[index].data?.data,
  }));

  const problemOf = (items: typeof reports): ReportsProblem => {
    const failed = items.filter(({ result }) => result.isLoadingError);
    if (failed.length > 0) {
      return {
        error: failed[0].result.error,
        retry: () => failed.forEach(({ result }) => void result.refetch()),
      };
    }
    return items.some(({ result }) => result.isPending) ? "loading" : null;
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
    recentProblem: problemOf(first ? [first] : []),
  };
}
