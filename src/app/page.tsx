"use client";

// 학생 홈. 역할 선택 화면 없이 `/`가 곧 학생의 홈이고, 내 반 목록이다.
//
// 반을 누르면 반 화면(`/classrooms/[id]`)에서 리포트를 본다.
// 아직 어느 반에도 들어가지 않았으면 수업 코드 입력이 먼저다.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { JoinClassroomCard } from "@/components/student/join-classroom-card";
import { StudentHeader } from "@/components/student/student-header";
import { LoadError, LoadingState } from "@/components/states";
import { panelClass } from "@/components/surface";
import { useFindMyClassrooms } from "@/api/generated";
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
          <JoinClassroomCard />
        ) : (
          <>
            {joining ? (
              <JoinClassroomCard onJoined={() => setJoining(false)} />
            ) : null}

            <h1 className="text-2xl font-extrabold">내 수업</h1>

            <ul className="m-0 grid list-none gap-gap p-0 sm:grid-cols-2 lg:grid-cols-3">
              {memberships.map((membership) => (
                <li key={membership.id}>
                  <Link
                    href={`/classrooms/${membership.classroomId}`}
                    className={panelClass({ interactive: true })}
                  >
                    {`${membership.grade}학년 ${membership.subjectName} ${membership.classNo}반`}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
