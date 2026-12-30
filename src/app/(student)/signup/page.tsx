"use client";

// 학생 회원가입. 학교 → 학번과 이름 → 비밀번호 순으로 받는다.
//
// 가입은 두 단계다. Supabase에 계정을 만드는 것과, 우리 서버에 가입 정보를 저장하는 것은
// 별개 요청이다. 계정만 만들어지고 끊기면 로그인했을 때 profile이 null로 내려오므로,
// 그때는 /signup/profile에서 정보만 다시 받는다.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppField, AppInput } from "@/components/app-field";
import { SchoolPicker, type PickedSchool } from "@/components/auth/school-picker";
import { Stepper } from "@/components/auth/stepper";
import { useMascot } from "@/components/student/mascot-context";
import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";
import { TextLink } from "@/components/text-action";
import { Callout } from "@/components/surface";
import {
  StudentNumberFields,
  isStudentNumberFilled,
  type StudentNumberValue,
} from "@/components/auth/student-number-fields";
import { createStudentProfile } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  MIN_PASSWORD_LENGTH,
  gradeMaxFor,
  rememberLastSchool,
  toStudentLoginEmail,
} from "@/lib/student-login";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

const STEPS = ["학교", "학번과 이름", "비밀번호"] as const;

// Supabase가 가입을 거절하는 이유는 여러 가지인데, 전부 "이미 가입된 학번"으로 뭉치면
// 학생도 선생님도 엉뚱한 곳을 고치게 된다. 실제로 설정 때문에 막힌 적이 있다.
const signUpMessage = (code?: string): string => {
  switch (code) {
    case "user_already_exists":
    case "email_exists":
      return "이미 가입된 학번이에요. 번호를 확인하거나 로그인해 주세요.";
    case "weak_password":
      return `비밀번호가 너무 짧아요. ${MIN_PASSWORD_LENGTH}자 이상으로 다시 만들어 주세요.`;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "지금은 가입이 밀려 있어요. 잠시 뒤에 다시 눌러 주세요.";
    default:
      // 학번·비밀번호를 고쳐도 풀리지 않는 종류다. 학생이 혼자 해결할 수 없으니 그렇게 말한다.
      return "지금은 가입할 수 없어요. 선생님께 말씀해 주세요.";
  }
};

const EMPTY_PROFILE: StudentNumberValue = { grade: "", classNumber: "", seatNumber: "", name: "" };

export default function StudentSignupPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { reset: resetMascot } = useMascot();

  const [step, setStep] = useState(1);
  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생이 처음부터 시작하게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setStep(1);
    setSchool(null);
    setProfile(EMPTY_PROFILE);
    setPassword("");
    setPasswordAgain("");
    setError(null);
  });

  const canGoNext =
    step === 1
      ? school != null
      : step === 2
        ? isStudentNumberFilled(profile)
        : password.length >= MIN_PASSWORD_LENGTH && !submitting;

  const signUp = async () => {
    if (!school) return;
    const email = toStudentLoginEmail({
      schoolId: school.id,
      grade: Number(profile.grade),
      classNumber: Number(profile.classNumber),
      seatNumber: Number(profile.seatNumber),
    });

    const supabase = getSupabaseClient();
    const { error: signUpError } = await supabase.auth.signUp({ email, password });

    if (signUpError) {
      // 원인 코드는 화면에 쓰지 않지만, 남겨 두지 않으면 설정 문제를 추적할 길이 없다.
      console.error("signUp 실패", signUpError.code, signUpError.message);
      if (shown.current) setError(signUpMessage(signUpError.code));
      return;
    }

    // 가입하면 바로 로그인된다. 앞 학생의 자료와 꾸민 모습을 남기지 않는다.
    queryClient.clear();
    resetMascot();
    // 다음 로그인에서 미리 골라 주고, 여기서 끊겨 가입 정보 화면으로 가더라도 학교 이름을 보여 주려고 지금 기억한다.
    rememberLastSchool(school);

    // 계정이 생겼으니 토큰이 붙는다. 이제 서버에 가입 정보를 저장한다.
    await createStudentProfile({
      schoolId: school.id,
      grade: Number(profile.grade),
      classNumber: Number(profile.classNumber),
      seatNumber: Number(profile.seatNumber),
      name: profile.name.trim(),
    });

    router.replace("/");
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (step < 3) {
      setStep(step + 1);
      return;
    }

    if (password !== passwordAgain) {
      setError("비밀번호가 서로 달라요.");
      return;
    }

    setSubmitting(true);
    try {
      await signUp();
    } catch (caught) {
      if (!shown.current) return;
      setError(
        caught instanceof ApiError
          ? caught.message
          : "가입하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StudentAuthShell
      title="학생 회원가입"
      description="학교와 학번만 있으면 가입할 수 있어요."
    >
      <Stepper steps={STEPS} current={step} />

      <form className="grid gap-5" onSubmit={onSubmit} noValidate>
        {step === 1 ? (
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
        ) : null}

        {step === 2 ? (
          <StudentNumberFields
            value={profile}
            onChange={setProfile}
            maxGrade={gradeMaxFor(school?.kind)}
          />
        ) : null}

        {step === 3 ? (
          <>
            <Callout>
              <span className="text-sm text-muted-foreground">로그인 정보</span>
              <b className="text-primary-deep">
                {`${school?.name ?? ""} ${profile.grade}학년 ${profile.classNumber}반 ${profile.seatNumber}번 ${profile.name}`}
              </b>
            </Callout>
            <AppField label="비밀번호" htmlFor="password">
              <AppInput
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder={`${MIN_PASSWORD_LENGTH}자 이상`}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </AppField>
            <AppField label="비밀번호 확인" htmlFor="password-again">
              <AppInput
                id="password-again"
                type="password"
                autoComplete="new-password"
                placeholder="한 번 더 입력"
                value={passwordAgain}
                onChange={(event) => setPasswordAgain(event.target.value)}
              />
            </AppField>
          </>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2.5">
          {step > 1 ? (
            <StudentButton
              tone="plain"
              onClick={() => {
                setError(null);
                setStep(step - 1);
              }}
            >
              이전
            </StudentButton>
          ) : null}
          <StudentButton type="submit" disabled={!canGoNext}>
            {step < 3 ? "다음" : submitting ? "가입하는 중…" : "가입하기"}
          </StudentButton>
        </div>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        이미 계정이 있나요?{" "}
        <TextLink href="/login">
          로그인
        </TextLink>
      </p>
    </StudentAuthShell>
  );
}
