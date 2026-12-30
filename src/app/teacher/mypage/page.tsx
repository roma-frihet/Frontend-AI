"use client";

// 교사 마이페이지 — 내 정보만 둔다.
//
// 반 만들기·합류 코드는 학급 관리로 옮겼다. 수업 중에 쓰는 것이라 반 화면에 있어야 찾는다.

import { useState } from "react";
import { LogOut, Pencil, UserRound } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { AppField, AppInput } from "@/components/app-field";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { useRun } from "@/components/teacher/use-run";
import { useSignOut } from "@/components/teacher/use-sign-out";
import { ErrorText, LoadError, LoadingSkeleton, SkeletonBlock } from "@/components/states";
import { Panel } from "@/components/surface";
import { saveTeacherProfile, useFindMyPage } from "@/api/generated";
import type { TeacherResponseMyPage } from "@/api/generated/model";

export default function TeacherMyPage() {
  const mypage = useFindMyPage();
  const profile = mypage.data?.data.profile;
  const { run, busy, error } = useRun();

  const [editingProfile, setEditingProfile] = useState(false);
  const [name, setName] = useState("");
  const { signOut, signingOut } = useSignOut();

  return (
    <TeacherShell title="마이페이지">
      <div className="grid max-w-lg gap-gap">
        <Panel>
          <div className="flex items-center gap-2.5">
            <UserRound className="size-5 text-accent-deep" aria-hidden />
            <h2 className="text-lg font-bold">내 정보</h2>
          </div>
          {editingProfile ? (
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  await saveTeacherProfile({
                    schoolId: profile?.schoolId ?? null,
                    name: name.trim(),
                  });
                  setEditingProfile(false);
                });
              }}
            >
              <AppField label="이름" htmlFor="name">
                <AppInput
                  id="name"
                  maxLength={50}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </AppField>
              <Row label="학교" value={profile?.schoolName} />
              <div className="flex justify-end gap-2">
                <AppButton
                  type="button"
                  variant="outline"
                  onClick={() => setEditingProfile(false)}
                >
                  취소
                </AppButton>
                <AppButton type="submit" disabled={!name.trim() || busy}>
                  저장
                </AppButton>
              </div>
            </form>
          ) : (
            <>
              {/* 값이 오기 전에는 "–" 대신 같은 높이의 스켈레톤을 둔다. "–"는 값이 정말 없을 때만 쓴다. */}
              {mypage.isLoadingError ? (
                <LoadError error={mypage.error} onRetry={() => void mypage.refetch()} />
              ) : mypage.isPending ? (
                <LoadingSkeleton>{infoRows(undefined, true)}</LoadingSkeleton>
              ) : (
                infoRows(profile, false)
              )}
              <div className="flex flex-wrap gap-2">
                <AppButton
                  variant="outline"
                  // 학교를 모르는 채 저장하면 학교가 비워진다.
                  disabled={!mypage.data}
                  onClick={() => {
                    setName(profile?.name ?? "");
                    setEditingProfile(true);
                  }}
                >
                  <Pencil className="size-4" aria-hidden />
                  이름 수정
                </AppButton>
                <AppButton variant="ghost" disabled={signingOut} onClick={() => void signOut()}>
                  <LogOut className="size-4" aria-hidden />
                  로그아웃
                </AppButton>
              </div>
            </>
          )}
        </Panel>

        <ErrorText error={error} />
      </div>
    </TeacherShell>
  );
}

type Profile = TeacherResponseMyPage["profile"];

function infoRows(profile: Profile | undefined, loading: boolean) {
  return (
    <dl className="grid gap-3">
      <Row label="이름" value={profile?.name} loading={loading} />
      <Row label="학교" value={profile?.schoolName} loading={loading} />
    </dl>
  );
}

function Row({ label, value, loading = false }: { label: string; value?: string | null; loading?: boolean }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="m-0 font-bold">{loading ? <SkeletonBlock className="h-6 w-40" /> : (value ?? "–")}</dd>
    </div>
  );
}
