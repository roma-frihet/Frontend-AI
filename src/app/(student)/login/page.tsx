"use client";

// 학생 로그인. 학교 + 학번(학년·반·번호) + 비밀번호로 들어온다.
//
// 로그인 자체는 Supabase Auth가 하고, 우리 서버는 토큰만 받는다.
// 로그인 직후 가입 정보가 비어 있으면(profile === null) 가입 정보 화면으로 보내야 한다.
// 임시 비밀번호로 들어온 경우(mustChangePassword)는 비밀번호 변경 화면으로 보낸다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppField, AppInput } from "@/components/app-field";
import { SchoolPicker, type PickedSchool } from "@/components/auth/school-picker";
import { useMascot } from "@/components/student/mascot-context";
import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";
import { StudentSelect } from "@/components/student/student-select";
import { TextLink } from "@/components/text-action";
import { findMyStudentProfile } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  STUDENT_CLASS_NUMBER_MAX,
  STUDENT_SEAT_NUMBER_MAX,
  gradeMaxFor,
  recallLastSchool,
  rememberLastSchool,
  toStudentLoginEmail,
} from "@/lib/student-login";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

// "3" 대신 "3학년"처럼 단위를 붙여 보여 준다.
const numberItems = (max: number, unit: string) =>
  Array.from({ length: max }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1}${unit}`,
  }));

const CLASS_ITEMS = numberItems(STUDENT_CLASS_NUMBER_MAX, "반");
const SEAT_ITEMS = numberItems(STUDENT_SEAT_NUMBER_MAX, "번");

export default function StudentLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { reset: resetMascot } = useMascot();
  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [grade, setGrade] = useState("");
  const [classNumber, setClassNumber] = useState("");
  const [seatNumber, setSeatNumber] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 지난번에 고른 학교를 미리 골라 둔다. 저장소는 브라우저에만 있어 그린 뒤에 읽는다.
  useEffect(() => {
    const remembered = recallLastSchool();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 브라우저 저장소는 그린 뒤에만 읽을 수 있다
    if (remembered) setSchool((current) => current ?? remembered);
  }, []);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생에게 보이지 않게 숨을 때 지운다. 학교는 남긴다.
  const shown = useResetOnLeave(() => {
    setGrade("");
    setClassNumber("");
    setSeatNumber("");
    setPassword("");
    setError(null);
  });

  const maxGrade = gradeMaxFor(school?.kind);
  const canSubmit =
    school && grade && classNumber && seatNumber && password && !submitting;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const email = toStudentLoginEmail({
        schoolId: school!.id,
        grade: Number(grade),
        classNumber: Number(classNumber),
        seatNumber: Number(seatNumber),
      });

      const { error: signInError } = await getSupabaseClient().auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        if (!shown.current) return;
        // 관리자가 정지한 계정은 Supabase가 user_banned로 막는다. 정지 사유는 보여 주지 않는다.
        // 그 밖에는 계정 없음과 비밀번호 틀림을 구분해 주지 않는다. 학생에게도 그렇게 보여 준다.
        setError(
          signInError.code === "user_banned"
            ? "이용이 정지된 계정이에요. 선생님께 문의해 주세요."
            : "학번이나 비밀번호가 맞지 않아요.",
        );
        return;
      }

      // 세션이 끊겨 로그아웃 없이 온 경우에도 앞 학생의 자료와 꾸민 모습을 남기지 않는다.
      // 새 학생의 자료를 받기 전에 비운다.
      queryClient.clear();
      resetMascot();
      rememberLastSchool(school!);

      // 가입이 2단계라, 계정만 있고 가입 정보가 없는 상태가 있을 수 있다.
      const { data: profile } = await findMyStudentProfile();

      if (!profile.profile) {
        router.replace("/signup/profile");
        return;
      }
      if (profile.profile.mustChangePassword) {
        router.replace("/password");
        return;
      }

      router.replace("/");
    } catch (caught) {
      if (!shown.current) return;
      setError(
        caught instanceof ApiError
          ? caught.message
          : "로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StudentAuthShell title="로그인">
      <form className="grid gap-5" onSubmit={onSubmit} noValidate>
        <AppField label="학교">
          <SchoolPicker
            includeClosed
            value={school}
            onChange={(next) => {
              setSchool(next);
              if (Number(grade) > gradeMaxFor(next?.kind)) setGrade("");
            }}
          />
        </AppField>

        <div className="grid grid-cols-3 gap-2">
          <AppField label="학년" htmlFor="grade">
            <StudentSelect
              id="grade"
              items={numberItems(maxGrade, "학년")}
              value={grade}
              onValueChange={setGrade}
              placeholder="학년"
            />
          </AppField>
          <AppField label="반" htmlFor="class">
            <StudentSelect
              id="class"
              items={CLASS_ITEMS}
              value={classNumber}
              onValueChange={setClassNumber}
              placeholder="반"
            />
          </AppField>
          <AppField label="번호" htmlFor="seat">
            <StudentSelect
              id="seat"
              items={SEAT_ITEMS}
              value={seatNumber}
              onValueChange={setSeatNumber}
              placeholder="번호"
            />
          </AppField>
        </div>

        <AppField label="비밀번호" htmlFor="password">
          <AppInput
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </AppField>

        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <StudentButton type="submit" size="submit" disabled={!canSubmit}>
          {submitting ? "로그인하는 중…" : "로그인"}
        </StudentButton>

        <p className="text-center text-sm text-muted-foreground">
          비밀번호를 잊어버렸나요? 선생님께 말씀해 주세요.
        </p>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        계정이 없나요?{" "}
        <TextLink href="/signup">
          회원가입
        </TextLink>
      </p>
    </StudentAuthShell>
  );
}
