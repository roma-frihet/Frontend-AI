"use client";

// 교사·관리자 로그인. 학생과 달리 이메일로 들어온다.
//
// 로그인 자체는 Supabase Auth가 한다. 들어간 뒤 갈 곳은 토큰의 app_metadata.role로 갈린다.
//   admin → 관리자 화면, teacher → 교사 화면, 없음 → 교사 가입 신청 상태
// 학생 계정(학번 주소)은 교사 신청도 할 수 없으므로 여기서 돌려보낸다.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppButton } from "@/components/app-button";
import { AppField, AppInput } from "@/components/app-field";
import { AuthShell } from "@/components/auth/auth-shell";
import { TextLink } from "@/components/text-action";
import { parseStudentLoginEmail } from "@/lib/student-login";
import { getSupabaseClient, homeForRole, sessionRole } from "@/lib/supabase/client";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";
import { signOut } from "@/lib/use-session";

export default function TeacherLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 사람에게 보이지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setEmail("");
    setPassword("");
    setError(null);
  });

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const supabase = getSupabaseClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        if (!shown.current) return;
        // 관리자가 정지한 계정은 Supabase가 user_banned로 막는다. 정지 사유는 보여 주지 않는다.
        setError(
          signInError.code === "user_banned"
            ? "이용이 정지된 계정이에요. 관리자에게 문의해 주세요."
            : "이메일이나 비밀번호가 맞지 않아요.",
        );
        return;
      }

      const role = sessionRole(data.session);

      // 학생 계정으로 교사 화면에 들어오면 서버가 전부 막는다. 여기서 먼저 막아 준다.
      if (!role && parseStudentLoginEmail(email)) {
        await signOut();
        if (shown.current) setError("교사 계정이 아니에요. 학생이라면 학생 로그인을 이용해 주세요.");
        return;
      }

      // 로그아웃 없이 다른 계정으로 들어와도 앞 사람의 자료가 보이지 않게 한다.
      queryClient.clear();
      router.replace(homeForRole(role));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      badge="교사"
      title="로그인"
    >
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

        <AppButton type="submit" block disabled={!email || !password || submitting}>
          {submitting ? "로그인하는 중…" : "로그인"}
        </AppButton>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        처음 오셨나요?{" "}
        <TextLink href="/teacher/signup">교사 계정 만들기</TextLink>
      </p>

      <p className="-mt-3 text-center text-sm text-muted-foreground">
        학생인가요?{" "}
        <TextLink href="/login">
          학생 로그인
        </TextLink>
      </p>
    </AuthShell>
  );
}
