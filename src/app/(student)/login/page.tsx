"use client";

// 학생 로그인. 학생이 정한 아이디와 비밀번호로 들어온다.
//
// 아이디는 `{아이디}@{도메인}` 이메일로 바꿔 Supabase에 보낸다. 로그인 자체는 Supabase Auth가 하고, 우리 서버는 토큰만 받는다.
// 로그인 직후 가입 정보가 비어 있으면(profile === null) 가입 정보 화면으로 보내야 한다.
// 임시 비밀번호로 들어온 경우(mustChangePassword)는 비밀번호 변경 화면으로 보낸다.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppField, AppInput } from "@/components/app-field";
import { useMascot } from "@/components/student/mascot-context";
import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";
import { TextLink } from "@/components/text-action";
import { findMyStudentProfile } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { afterStudentSignIn } from "@/lib/pending-join";
import { getSupabaseClient } from "@/lib/supabase/client";
import { loginIdToEmail } from "@/lib/student-login";
import { signInErrorMessage } from "@/lib/supabase/sign-in-error";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

export default function StudentLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { reset: resetMascot } = useMascot();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생에게 보이지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setLoginId("");
    setPassword("");
    setError(null);
  });

  const canSubmit = loginId.trim() && password && !submitting;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      // 형식이 틀린 아이디도 그대로 보내 Supabase가 거절하게 둔다.
      const email = loginIdToEmail(loginId);

      const { error: signInError } = await getSupabaseClient().auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        if (!shown.current) return;
        // 관리자가 정지한 계정은 Supabase가 user_banned로 막는다. 정지 사유는 보여 주지 않는다.
        // 그 밖에는 계정 없음과 비밀번호 틀림을 구분해 주지 않는다. 학생에게도 그렇게 보여 준다.
        setError(
          signInErrorMessage(signInError, {
            banned: "이용이 정지된 계정이에요. 선생님께 문의해 주세요.",
            invalid: "아이디나 비밀번호가 맞지 않아요.",
          }),
        );
        return;
      }

      // 세션이 끊겨 로그아웃 없이 온 경우에도 앞 학생의 자료와 꾸민 모습을 남기지 않는다.
      // 새 학생의 자료를 받기 전에 비운다.
      queryClient.clear();
      resetMascot();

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

      router.replace(afterStudentSignIn());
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
        <AppField label="아이디" htmlFor="login-id">
          <AppInput
            id="login-id"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={loginId}
            onChange={(event) => setLoginId(event.target.value)}
          />
        </AppField>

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
