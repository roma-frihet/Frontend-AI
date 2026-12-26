"use client";

// 수업 탭. 반이 하나면 바로 그 반을, 둘 이상이면 학년도별 목록을 보여 준다.
//
// 반이 하나일 때 반 주소로 넘기지 않는다. 넘기면 뒤로 가기가 이 화면과 반 화면 사이를 맴돈다.
// 반 화면이 주소의 `?tab=`을 읽으므로 Suspense 안에서 그린다.

import { Suspense } from "react";

import { ClassroomList } from "@/components/student/classroom-list";
import { ClassroomView } from "@/components/student/classroom-report";
import { StudentCard } from "@/components/student/student-card";
import { StudentScreen } from "@/components/student/student-screen";
import { useStudentReady } from "@/components/student/use-student-ready";
import { EmptyState, LoadError, LoadingState } from "@/components/states";
import { useFindMyClassrooms } from "@/api/generated";

export default function ClassroomsPage() {
  return (
    <Suspense fallback={null}>
      <MyClassrooms />
    </Suspense>
  );
}

function MyClassrooms() {
  const ready = useStudentReady();
  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const memberships = classrooms.data?.data ?? [];

  if (!ready) return null;

  // 반을 보여 줄 때는 ClassroomView와 ClassroomList가 저마다 제목을 그린다.
  const hiddenTitle = <h1 className="sr-only">내 수업</h1>;

  return (
    <StudentScreen tab="class">
      {classrooms.isPending ? (
        <StudentCard>
          {hiddenTitle}
          <LoadingState className="st-text-14 text-st-ink-muted" />
        </StudentCard>
      ) : classrooms.isLoadingError ? (
        <StudentCard>
          {hiddenTitle}
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        </StudentCard>
      ) : memberships.length === 0 ? (
        <StudentCard className="st-text-14">
          {hiddenTitle}
          <EmptyState action={{ href: "/", label: "수업 참여하러 가기" }}>
            선생님께 받은 수업 코드를 넣으면 여기에 수업이 생겨요.
          </EmptyState>
        </StudentCard>
      ) : memberships.length === 1 ? (
        <ClassroomView classroomId={memberships[0].classroomId ?? null} />
      ) : (
        <ClassroomList memberships={memberships} />
      )}
    </StudentScreen>
  );
}
