"use client";

// 교사 화면의 데이터를 미리 읽어 둔다. 한 번도 받지 않은 화면으로 옮길 때 로딩이 비치는 것을 줄인다.
// 쿼리 키는 화면의 훅과 같아야 하므로 훅과 같은 인자로 `get...QueryOptions`를 부른다.
// 선읽기는 실패해도 던지지 않는다. 화면을 열면 훅이 다시 시도하고 오류를 보인다.

import { useEffect } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { statusIn } from "@/components/teacher/classroom/lessons-tab";
import { studentsParams } from "@/components/teacher/classroom/students-tab";
import {
  getFindClassroomStudentsQueryOptions,
  getFindClassroomSummariesQueryOptions,
  getFindClassroomsQueryOptions,
  getFindLessonsQueryOptions,
  getFindQuestionsQueryOptions,
  getFindQuestionStatsQueryOptions,
} from "@/api/generated";
import type { LessonResponseResult } from "@/api/generated/model";

/** 학급 관리와 반 상세가 처음 그리는 데이터. */
export const prefetchTeacherHome = (queryClient: QueryClient) => {
  void queryClient.prefetchQuery(getFindClassroomSummariesQueryOptions());
  void queryClient.prefetchQuery(getFindClassroomsQueryOptions());
};

/**
 * 차시·문제 준비가 처음 그리는 차시 목록과 첫 차시의 문제. 수업이 없으면 할 것이 없다.
 * 문제는 어느 차시를 열지 알아야 받을 수 있어 목록이 온 뒤에 받는다.
 */
export const prefetchTeacherPrepare = (queryClient: QueryClient, courseId: number | null) => {
  if (courseId == null) return;
  queryClient
    .ensureQueryData(getFindLessonsQueryOptions(courseId))
    .then((response) => {
      const first = response.data[0]?.lessonNumber;
      if (first != null) void queryClient.prefetchQuery(getFindQuestionsQueryOptions(courseId, first));
    })
    .catch(() => undefined);
};

/** 교사 구역에 들어오면 자주 가는 화면의 데이터를 한 번 받는다. 로그인한 교사일 때만 켠다. */
export function useTeacherPrefetch(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (enabled) prefetchTeacherHome(queryClient);
  }, [queryClient, enabled]);
}

/**
 * 반 상세에서 학생 탭과 성적 탭이 처음 부르는 데이터를 받는다.
 * 성적 탭은 이 반에서 연 적 있는 차시마다 통계를 부르므로 차시 목록이 와야 시작한다.
 */
export function useClassroomDetailPrefetch(
  classroomId: number | null,
  courseId: number | null | undefined,
  lessons: LessonResponseResult[] | undefined,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (classroomId == null) return;
    void queryClient.prefetchQuery(
      getFindClassroomStudentsQueryOptions(classroomId, studentsParams("")),
    );
  }, [queryClient, classroomId]);

  // 차시 목록이 새로 와도 연 차시가 같으면 다시 돌지 않게 번호 문자열로 비교한다.
  const opened = (lessons ?? [])
    .filter((lesson) => {
      const status = statusIn(lesson, classroomId ?? undefined)?.status;
      return status && status !== "PLANNED";
    })
    .map((lesson) => lesson.lessonNumber ?? 0)
    .join(",");

  useEffect(() => {
    if (classroomId == null || courseId == null || !opened) return;
    for (const lessonNumber of opened.split(",").map(Number)) {
      void queryClient.prefetchQuery(getFindQuestionStatsQueryOptions(courseId, lessonNumber));
    }
  }, [queryClient, classroomId, courseId, opened]);
}
