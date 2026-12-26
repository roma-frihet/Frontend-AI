"use client";

// 학생 홈. 역할 선택 화면 없이 `/`가 곧 학생의 홈이고, 내 반 목록이다.
//
// 반은 학년도 칸으로 묶어 보여 주고, 누르면 반 화면(`/classrooms/[id]`)에서 리포트를 본다.
// 아직 어느 반에도 들어가지 않았으면 수업 코드 입력이 먼저다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { ClassroomCard } from "@/components/student/classroom-card";
import { JoinClassroomCard } from "@/components/student/join-classroom-card";
import { Mascot, MascotBubble, Meadow } from "@/components/student/mascot";
import { StudentHeader } from "@/components/student/student-header";
import { LoadError, LoadingState } from "@/components/states";
import { Panel } from "@/components/surface";
import { useFindMyClassrooms } from "@/api/generated";
import { schoolYearLabel } from "@/lib/course-label";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function StudentHomePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [joining, setJoining] = useState(false);

  // 로그인하지 않았으면 볼 것이 없다.
  useEffect(() => {
    const check = async () => {
      const { data } = await getSupabaseClient().auth.getSession();
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setReady(true);
    };

    void check();
  }, [router]);

  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const memberships = classrooms.data?.data ?? [];

  // 서버가 학년도 내림차순으로 주므로 정렬하지 않고, 이어지는 같은 학년도만 묶는다.
  const years: { schoolYear?: number; items: typeof memberships }[] = [];
  for (const membership of memberships) {
    const last = years[years.length - 1];
    if (last && last.schoolYear === membership.schoolYear) last.items.push(membership);
    else years.push({ schoolYear: membership.schoolYear, items: [membership] });
  }

  const hasOpenLesson = memberships.some((membership) => membership.openLessonNumber != null);

  if (!ready) return null;

  return (
    <div className="flex flex-1 flex-col">
      <StudentHeader>
        {memberships.length > 0 ? (
          <AppButton variant="outline" onClick={() => setJoining((open) => !open)}>
            <KeyRound className="size-4" aria-hidden />
            수업 참여하기
          </AppButton>
        ) : null}
      </StudentHeader>

      <main className="mx-auto grid w-full max-w-(--container-page) gap-gap px-4 py-6">
        {classrooms.isPending ? (
          <LoadingState />
        ) : classrooms.isError ? (
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        ) : memberships.length === 0 ? (
          <JoinClassroomCard welcome />
        ) : (
          <>
            {joining ? (
              <JoinClassroomCard onJoined={() => setJoining(false)} />
            ) : null}

            <Panel className="relative isolate flex min-h-36 items-center justify-between overflow-hidden shadow-none sm:min-h-48">
              <Meadow className="-z-10" />
              <h1 className="rounded-md border-2 border-border bg-card px-4 py-1.5 text-3xl font-extrabold sm:px-5 sm:py-2 sm:text-4xl">
                내 수업
              </h1>
              <div className="flex items-center gap-4 self-end sm:mr-6">
                <MascotBubble className="hidden sm:block">
                  {hasOpenLesson ? "풀 문제가 있어요!" : "오늘도 반가워요!"}
                </MascotBubble>
                <Mascot pose={hasOpenLesson ? "walk" : "jump"} className="-mb-2 w-28 sm:w-36" />
              </div>
            </Panel>

            {years.map((group) => (
              <section
                key={group.schoolYear ?? "none"}
                aria-labelledby={group.schoolYear == null ? undefined : `year-${group.schoolYear}`}
                className="grid gap-3.5"
              >
                {group.schoolYear == null ? null : (
                  <h2 id={`year-${group.schoolYear}`} className="text-2xl font-extrabold">
                    {schoolYearLabel(group.schoolYear)}
                  </h2>
                )}
                <ul className="m-0 grid list-none gap-gap p-0 sm:grid-cols-2 lg:grid-cols-3">
                  {group.items.map((membership) => (
                    <li key={membership.id}>
                      <ClassroomCard
                        classroomId={membership.classroomId}
                        grade={membership.grade}
                        subjectName={membership.subjectName}
                        classNo={membership.classNo}
                        openLessonNumber={membership.openLessonNumber}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
