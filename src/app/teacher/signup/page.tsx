"use client";

// 교사 계정 만들기. 계정은 Supabase가 만들고, 학교와 이름은 다음 화면(가입 신청)에서 받는다.
// 이메일 확인(Confirm email)은 꺼 두었으므로 가입하면 바로 세션이 생긴다.
// 켜져 있어 세션이 없으면 메일을 확인하고 로그인하라고 안내한다.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppButton } from "@/components/app-button";
import { AppField, AppInput } from "@/components/app-field";
import { AuthShell } from "@/components/auth/auth-shell";
import { ErrorText } from "@/components/states";
import { Callout } from "@/components/surface";
import { TextLink } from "@/components/text-action";
import { MIN_PASSWORD_LENGTH, isStudentLoginEmail } from "@/lib/student-login";
import { getSupabaseClient } from "@/lib/supabase/client";
import { authErrorReason } from "@/lib/supabase/sign-in-error";
import { useSession } from "@/lib/use-session";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TeacherSignupPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useSession();
  // 이 브라우저에 이미 로그인한 계정이 있으면, 새 계정을 만드는 순간 그 계정에서 빠진다.
  const current = session.status === "signed-in" ? (session.email ?? "다른 계정") : null;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkMail, setCheckMail] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 사람에게 보이지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setEmail("");
    setPassword("");
    setConfirm("");
    setError(null);
    setCheckMail(false);
  });

  const trimmed = email.trim();
  const problem = !EMAIL_PATTERN.test(trimmed)
    ? "이메일 주소를 확인해 주세요."
    : password.length < MIN_PASSWORD_LENGTH
      ? `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.`
      : password !== confirm
        ? "비밀번호가 서로 달라요."
        : null;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (problem) {
      setError(problem);
      return;
    }
    if (isStudentLoginEmail(trimmed)) {
      setError("학생 계정으로는 교사 신청을 할 수 없어요.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signUpError } = await getSupabaseClient().auth.signUp({
        email: trimmed,
        password,
      });

      if (signUpError) {
        if (!shown.current) return;
        setError(
          authErrorReason(signUpError) === "taken"
            ? "이미 가입한 이메일이에요. 로그인해 주세요."
            : "계정을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.",
        );
        return;
      }

      if (!data.session) {
        if (shown.current) setCheckMail(true);
        return;
      }

      // 로그인해 둔 계정이 있었다면 그 사람의 자료가 보이지 않게 한다.
      queryClient.clear();
      router.replace("/teacher/apply");
    } finally {
      setSubmitting(false);
    }
  };

  if (checkMail) {
    return (
      <AuthShell badge="교사" title="메일을 확인해 주세요">
        <Callout>
          <p>
            {trimmed}로 보낸 메일의 링크를 누른 뒤 로그인하면 가입 신청을 이어서 할 수 있어요.
          </p>
        </Callout>
        <TextLink href="/teacher/login">로그인으로 가기</TextLink>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      badge="교사"
      title="교사 계정 만들기"
      description="계정을 만든 뒤 학교와 이름을 보내면, 관리자가 확인하고 교사 화면을 열어 드려요."
    >
      {current ? (
        <Callout tone="warning">
          <p>
            지금 {current}으로 로그인돼 있어요. 새 계정을 만들면 이 계정에서는 로그아웃돼요.
          </p>
        </Callout>
      ) : null}

      <form className="grid gap-5" onSubmit={onSubmit} noValidate>
        <AppField label="이메일" htmlFor="email">
          <AppInput
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </AppField>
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
        <AppField label="비밀번호 확인" htmlFor="password-confirm">
          <AppInput
            id="password-confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </AppField>

        <ErrorText error={error} />

        <AppButton type="submit" block disabled={!email || !password || !confirm || submitting}>
          {submitting ? "만드는 중…" : "계정 만들기"}
        </AppButton>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        이미 계정이 있나요? <TextLink href="/teacher/login">로그인</TextLink>
      </p>
    </AuthShell>
  );
}
