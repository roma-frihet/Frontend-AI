"use client";

// 계정은 있는데 가입 정보가 없는 상태를 메우는 화면.
//
// 가입이 두 단계라 중간에 끊기면 Supabase 계정만 남는다.
// 로그인 직후 GET /student-profiles/me의 profile이 null이면 여기로 보낸다.
//
// 아이디는 로그인한 계정(이메일)에서 읽어 보여 주기만 하고, 학교와 학번과 이름을 직접 받는다.
// 서버는 토큰의 아이디로 저장하므로 아이디는 요청에 담지 않는다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { SchoolPicker, type PickedSchool } from "@/components/auth/school-picker";
import {
  StudentNumberFields,
  isStudentNumberFilled,
  type StudentNumberValue,
} from "@/components/auth/student-number-fields";
import { LoadError, LoadingState } from "@/components/states";
import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";
import { useStudentReady } from "@/components/student/use-student-ready";
import { Callout } from "@/components/surface";
import { createStudentProfile } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { afterStudentSignIn } from "@/lib/pending-join";
import { readSession } from "@/lib/supabase/client";
import { gradeMaxFor, loginIdFromEmail } from "@/lib/student-login";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

const EMPTY_PROFILE: StudentNumberValue = { grade: "", classNumber: "", seatNumber: "", name: "" };

export default function StudentProfilePage() {
  const router = useRouter();
  // 적는 동안 로그인이 끝나면 로그인으로 보낸다.
  useStudentReady();

  const [loginId, setLoginId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  /** 올리면 세션을 다시 읽는다. */
  const [round, setRound] = useState(0);
  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생에게 앞 학생의 아이디와 이름이 보이지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setLoginId(null);
    setLoading(true);
    setLoadError(null);
    setSchool(null);
    setProfile(EMPTY_PROFILE);
    setError(null);
  });

  useEffect(() => {
    const load = async () => {
      let session;
      try {
        session = await readSession();
      } catch (caught) {
        // 연결이 끊겨 확인하지 못했다. 로그인으로 보내지 않고 다시 시도하게 한다.
        if (shown.current) setLoadError(caught);
        return;
      }
      // 응답이 오기 전에 화면을 떠났으면 지워진 자리에 다시 적지 않고 이동도 하지 않는다.
      if (!shown.current) return;
      const email = session?.user.email;
      const id = email ? loginIdFromEmail(email) : null;

      if (!id) {
        // 세션이 없거나 학생 계정이 아니면(교사 등) 여기 올 일이 없다.
        router.replace("/login");
        return;
      }

      setLoginId(id);
      setLoading(false);
    };

    void load();
  }, [router, shown, round]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!school) return;

    setError(null);
    setSubmitting(true);

    try {
      await createStudentProfile({
        schoolId: school.id,
        grade: Number(profile.grade),
        classNumber: Number(profile.classNumber),
        seatNumber: Number(profile.seatNumber),
        name: profile.name.trim(),
      });

      router.replace(afterStudentSignIn());
    } catch (caught) {
      if (!shown.current) return;
      setError(
        caught instanceof ApiError
          ? caught.message
          : "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = school != null && isStudentNumberFilled(profile) && !submitting;

  return (
    <StudentAuthShell
      title="가입 정보를 알려 주세요"
      description="학교와 학번, 이름을 선생님이 알아볼 수 있게 적어 주세요."
    >
      {loadError ? (
        <LoadError
          error={loadError}
          onRetry={() => {
            setLoadError(null);
            setRound(round + 1);
          }}
        />
      ) : loading ? (
        <LoadingState />
      ) : (
        <form className="grid gap-5" onSubmit={onSubmit} noValidate>
          <Callout className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-sm text-muted-foreground">내 아이디</span>
            <b className="text-xl tracking-wide text-primary-deep">{loginId}</b>
          </Callout>

          <SchoolPicker
            value={school}
            onChange={(next) => {
              setSchool(next);
              // 중·고로 바꾸면 4학년 이상은 없는 학년이 된다.
              if (Number(profile.grade) > gradeMaxFor(next?.kind)) {
                setProfile({ ...profile, grade: "" });
              }
            }}
          />

          <StudentNumberFields
            value={profile}
            onChange={setProfile}
            maxGrade={gradeMaxFor(school?.kind)}
          />

          {error ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <StudentButton type="submit" size="submit" disabled={!canSubmit}>
            {submitting ? "저장하는 중…" : "저장하고 시작하기"}
          </StudentButton>
        </form>
      )}
    </StudentAuthShell>
  );
}
