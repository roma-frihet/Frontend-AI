"use client";

// 학생 마이페이지 — 내 정보, 참여한 수업, 비밀번호 바꾸기, 로그아웃.
//
// 학교·학번·이름은 학생이 고칠 수 없다(학번은 로그인 계정 자체다). 잘못됐으면 선생님께 말하게 한다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, KeyRound, LogOut, UserRound } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { BackLink } from "@/components/back-link";
import { EmptyState, LOADING_TEXT, LoadError, SkeletonBlock } from "@/components/states";
import { Mascot } from "@/components/student/mascot";
import { NewPasswordForm } from "@/components/student/new-password-form";
import { StudentHeader } from "@/components/student/student-header";
import { Callout, Panel } from "@/components/surface";
import { useSignOut } from "@/components/teacher/use-sign-out";
import { useFindMyClassrooms, useFindMyStudentProfile } from "@/api/generated";
import type { StudentProfileResponseMine } from "@/api/generated/model";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function StudentMyPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  // 로그인하지 않았으면 볼 것이 없다.
  useEffect(() => {
    void getSupabaseClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!data.session) router.replace("/login");
        else setReady(true);
      });
  }, [router]);

  const mine = useFindMyStudentProfile({ query: { enabled: ready } });
  const profile = mine.data?.data.profile;
  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const memberships = classrooms.data?.data ?? [];

  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);
  const { signOut, signingOut } = useSignOut("/login");

  if (!ready) return null;

  return (
    <div className="flex flex-1 flex-col">
      <StudentHeader />

      <main className="relative mx-auto grid w-full max-w-(--container-page) gap-gap px-4 py-6">
        {/* 내 정보와 참여한 수업이 각자 알리면 로딩 안내가 둘이 되므로 화면에서 하나로만 알린다. */}
        {mine.isPending || classrooms.isPending ? (
          <div role="status" aria-label={LOADING_TEXT} className="sr-only" />
        ) : null}
        <div className="grid gap-1">
          <BackLink href="/" className="-ml-0.5">
            홈
          </BackLink>
          <h1 className="text-2xl font-extrabold">마이페이지</h1>
        </div>

        <Mascot pose="rest" className="absolute top-32 right-36 hidden w-64 lg:block" />
        <div className="grid max-w-lg gap-gap">
          <Panel>
            <div className="flex items-center gap-2.5">
              <UserRound className="size-5 text-accent-deep" aria-hidden />
              <h2 className="text-lg font-bold">내 정보</h2>
            </div>
            {mine.isError ? (
              <LoadError error={mine.error} onRetry={() => void mine.refetch()} />
            ) : (
              <>
                {infoRows(profile, mine.isPending)}
                <p className="text-sm text-muted-foreground">
                  학교나 학번, 이름이 잘못됐으면 선생님께 말해 주세요.
                </p>
              </>
            )}
          </Panel>

          <Panel>
            <div className="flex items-center gap-2.5">
              <BookOpen className="size-5 text-primary-deep" aria-hidden />
              <h2 className="text-lg font-bold">참여한 수업</h2>
            </div>
            {classrooms.isPending ? (
              <div className="grid gap-2">
                <SkeletonBlock className="h-14 w-full" />
                <SkeletonBlock className="h-14 w-full" />
              </div>
            ) : classrooms.isError ? (
              <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
            ) : memberships.length === 0 ? (
              <EmptyState action={{ href: "/", label: "수업 참여하러 가기" }}>
                선생님께 받은 수업 코드를 넣으면 여기에 수업이 생겨요.
              </EmptyState>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {memberships.map((membership) => (
                  <li
                    key={membership.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border-2 border-border bg-secondary px-4 py-3"
                  >
                    <span className="font-bold">
                      {membership.grade}학년 {membership.subjectName} {membership.classNo}반
                    </span>
                    {membership.joinedAt ? (
                      <span className="text-sm text-muted-foreground">
                        {new Date(membership.joinedAt).toLocaleDateString("ko-KR", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                        에 참여
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel>
            <div className="flex items-center gap-2.5">
              <KeyRound className="size-5 text-accent-deep" aria-hidden />
              <h2 className="text-lg font-bold">비밀번호</h2>
            </div>
            {changing ? (
              <NewPasswordForm
                submitLabel="비밀번호 바꾸기"
                onCancel={() => setChanging(false)}
                onDone={() => {
                  setChanging(false);
                  setChanged(true);
                }}
              />
            ) : (
              <>
                {changed ? (
                  <Callout tone="success" role="status">
                    <p>비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 써 주세요.</p>
                  </Callout>
                ) : null}
                <AppButton
                  variant="outline"
                  className="w-fit"
                  onClick={() => {
                    setChanged(false);
                    setChanging(true);
                  }}
                >
                  비밀번호 바꾸기
                </AppButton>
              </>
            )}
          </Panel>

          <AppButton
            variant="outline"
            className="w-fit"
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            <LogOut className="size-4" aria-hidden />
            로그아웃
          </AppButton>
        </div>
      </main>
    </div>
  );
}

type Profile = StudentProfileResponseMine["profile"];

// 값이 오기 전에는 "–" 대신 같은 높이의 스켈레톤을 둔다. "–"는 값이 정말 없을 때만 쓴다.
function infoRows(profile: Profile | undefined, loading: boolean) {
  return (
    <dl className="m-0 grid gap-3">
      <Row label="학교" value={profile?.schoolName} loading={loading} />
      <Row
        label="학번"
        value={
          profile
            ? `${profile.studentNumber} (${profile.grade}학년 ${profile.classNumber}반 ${profile.seatNumber}번)`
            : null
        }
        loading={loading}
      />
      <Row label="이름" value={profile?.name} loading={loading} />
    </dl>
  );
}

function Row({ label, value, loading }: { label: string; value?: string | null; loading: boolean }) {
  return (
    <div className="grid gap-0.5">
      <dt aria-hidden={loading || undefined} className="text-sm text-muted-foreground">
        {label}
      </dt>
      <dd className="m-0 font-bold">{loading ? <SkeletonBlock className="h-6 w-40" /> : (value ?? "–")}</dd>
    </div>
  );
}
