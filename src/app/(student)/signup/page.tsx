"use client";

// 학생 회원가입. 아이디와 비밀번호 → 학교 → 학번과 이름 순으로 받는다.
//
// 가입은 두 단계다. Supabase에 계정을 만드는 것과, 우리 서버에 가입 정보를 저장하는 것은
// 별개 요청이다. 계정만 만들어지고 끊기면 로그인했을 때 profile이 null로 내려오므로,
// 그때는 /signup/profile에서 정보만 다시 받는다.
// 같은 화면에서 다시 제출하면 계정은 다시 만들지 않고 저장만 다시 보낸다. 그래서 계정이
// 만들어진 뒤에는 1단계의 아이디와 비밀번호를 고칠 수 없게 잠근다. 고쳐도 이미 만든 계정과
// 맞지 않기 때문이다.

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";

import { AppField, AppInput } from "@/components/app-field";
import { SchoolPicker, type PickedSchool } from "@/components/auth/school-picker";
import { Stepper } from "@/components/auth/stepper";
import { useMascot } from "@/components/student/mascot-context";
import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";
import { TextLink } from "@/components/text-action";
import {
  StudentNumberFields,
  isStudentNumberFilled,
  type StudentNumberValue,
} from "@/components/auth/student-number-fields";
import { createStudentProfile } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { afterStudentSignIn } from "@/lib/pending-join";
import { getSupabaseClient } from "@/lib/supabase/client";
import { authErrorReason } from "@/lib/supabase/sign-in-error";
import {
  MIN_PASSWORD_LENGTH,
  gradeMaxFor,
  isValidLoginId,
  loginIdToEmail,
  normalizeLoginId,
} from "@/lib/student-login";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

const STEPS = ["아이디와 비밀번호", "학교", "학번과 이름"] as const;

const LOGIN_ID_TAKEN = "이미 사용 중인 아이디예요. 다른 아이디로 다시 가입해 주세요.";

// Supabase가 가입을 거절하는 이유는 여러 가지인데, 전부 "이미 사용 중인 아이디"로 뭉치면
// 학생도 선생님도 엉뚱한 곳을 고치게 된다. 실제로 설정 때문에 막힌 적이 있다.
const signUpMessage = (error: AuthError): string => {
  if (error.code === "weak_password") {
    return `비밀번호가 너무 짧아요. ${MIN_PASSWORD_LENGTH}자 이상으로 다시 만들어 주세요.`;
  }
  switch (authErrorReason(error)) {
    case "taken":
      return LOGIN_ID_TAKEN;
    case "connection":
      return "인터넷 연결을 확인하고 다시 시도해 주세요.";
    case "unavailable":
      return "지금은 가입할 수 없어요. 잠시 뒤 다시 시도해 주세요.";
    default:
      // 아이디·비밀번호를 고쳐도 풀리지 않는 종류다. 학생이 혼자 해결할 수 없으니 그렇게 말한다.
      return "지금은 가입할 수 없어요. 선생님께 말씀해 주세요.";
  }
};

const EMPTY_PROFILE: StudentNumberValue = { grade: "", classNumber: "", seatNumber: "", name: "" };

export default function StudentSignupPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { reset: resetMascot } = useMascot();

  const [step, setStep] = useState(1);
  const [loginId, setLoginId] = useState("");
  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생이 처음부터 시작하게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setStep(1);
    setLoginId("");
    setSchool(null);
    setProfile(EMPTY_PROFILE);
    setPassword("");
    setPasswordAgain("");
    setError(null);
    setAccountCreated(false);
  });

  const canGoNext =
    step === 1
      ? isValidLoginId(normalizeLoginId(loginId)) &&
        password.length >= MIN_PASSWORD_LENGTH &&
        passwordAgain.length > 0
      : step === 2
        ? school != null
        : isStudentNumberFilled(profile) && !submitting;

  const signUp = async () => {
    if (!school) return;

    const supabase = getSupabaseClient();
    const { error: signUpError } = accountCreated
      ? { error: null }
      : await supabase.auth.signUp({ email: loginIdToEmail(loginId), password });

    if (signUpError) {
      // 원인 코드는 화면에 쓰지 않지만, 남겨 두지 않으면 설정 문제를 추적할 길이 없다.
      console.error("signUp 실패", signUpError.code, signUpError.message);
      if (!shown.current) return;
      setError(signUpMessage(signUpError));
      // 아이디가 겹치면 아이디를 고쳐야 하니 1단계로 돌려보낸다.
      if (authErrorReason(signUpError) === "taken") {
        setStep(1);
      }
      return;
    }

    if (!accountCreated) {
      // 가입하면 바로 로그인된다. 앞 학생의 자료와 꾸민 모습을 남기지 않는다.
      queryClient.clear();
      resetMascot();
      setAccountCreated(true);
    }

    // 계정이 생겼으니 토큰이 붙는다. 이제 서버에 가입 정보를 저장한다.
    // 여기서 실패하면 계정만 남는다. 다시 누르면 저장만 다시 보내고, 화면을 떠나면 로그인 뒤
    // 가입 정보 화면에서 이어서 입력한다.
    try {
      await createStudentProfile({
        schoolId: school.id,
        grade: Number(profile.grade),
        classNumber: Number(profile.classNumber),
        seatNumber: Number(profile.seatNumber),
        name: profile.name.trim(),
      });
    } catch (caught) {
      if (!shown.current) return;
      // SP005도 서버가 보낸 설명을 그대로 쓴다. 계정은 이미 만들어졌으니 "다른 아이디로 다시 가입"을
      // 안내하면 뒤의 안내와 모순된다.
      const reason =
        caught instanceof ApiError ? caught.message : "가입 정보를 저장하지 못했어요.";
      setError(`${reason} 계정은 만들어졌어요. 다시 눌러 저장하거나, 나중에 로그인해서 이어서 입력할 수 있어요.`);
      return;
    }

    router.replace(afterStudentSignIn());
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (step === 1 && password !== passwordAgain) {
      setError("비밀번호가 서로 달라요.");
      return;
    }

    if (step < 3) {
      setStep(step + 1);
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
      description="아이디와 비밀번호를 정해 주세요."
    >
      <Stepper steps={STEPS} current={step} />

      <form className="grid gap-5" onSubmit={onSubmit} noValidate>
        {step === 1 ? (
          <>
            <AppField label="아이디" htmlFor="login-id">
              <AppInput
                id="login-id"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={20}
                disabled={accountCreated}
                placeholder="예: kim_01"
                value={loginId}
                onChange={(event) => setLoginId(event.target.value)}
              />
              <p className="text-sm text-muted-foreground">
                {accountCreated
                  ? "계정을 이미 만들었어요. 아이디와 비밀번호는 바꿀 수 없어요."
                  : "영어 소문자로 시작하고, 소문자·숫자·밑줄(_) 4~20자로 만들어 주세요."}
              </p>
            </AppField>
            <AppField label="비밀번호" htmlFor="password">
              <AppInput
                id="password"
                type="password"
                disabled={accountCreated}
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
                disabled={accountCreated}
                autoComplete="new-password"
                placeholder="한 번 더 입력"
                value={passwordAgain}
                onChange={(event) => setPasswordAgain(event.target.value)}
              />
            </AppField>
          </>
        ) : null}

        {step === 2 ? (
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

        {step === 3 ? (
          <StudentNumberFields
            value={profile}
            onChange={setProfile}
            maxGrade={gradeMaxFor(school?.kind)}
          />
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
