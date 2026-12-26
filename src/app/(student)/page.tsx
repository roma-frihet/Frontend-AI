"use client";

// 학생 홈. 역할 선택 화면 없이 `/`가 곧 학생의 홈이고, 내 반 목록이다.
//
// 반은 학년도 칸으로 묶어 보여 주고, 누르면 반 화면(`/classrooms/[id]`)에서 리포트를 본다.
// 아직 어느 반에도 들어가지 않았으면 수업 코드 입력이 먼저다.

import { useState } from "react";
import { KeyRound } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { ClassroomList } from "@/components/student/classroom-list";
import { JoinClassroomCard } from "@/components/student/join-classroom-card";
import { StudentScreen } from "@/components/student/student-screen";
import { useStudentReady } from "@/components/student/use-student-ready";
import { LoadError, LoadingState } from "@/components/states";
import { useFindMyClassrooms } from "@/api/generated";

export default function StudentHomePage() {
  const ready = useStudentReady();
  const [joining, setJoining] = useState(false);

  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const memberships = classrooms.data?.data ?? [];

  if (!ready) return null;

  return (
    <StudentScreen tab="home">
      {classrooms.isPending ? (
        <LoadingState />
      ) : classrooms.isError ? (
        <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
      ) : memberships.length === 0 ? (
        <JoinClassroomCard />
      ) : (
        <>
          <AppButton
            variant="outline"
            className="self-end"
            onClick={() => setJoining((open) => !open)}
          >
            <KeyRound className="size-4" aria-hidden />
            수업 참여하기
          </AppButton>

          {joining ? (
            <JoinClassroomCard onJoined={() => setJoining(false)} />
          ) : null}

          <ClassroomList memberships={memberships} />
        </>
      )}
    </StudentScreen>
  );
}
