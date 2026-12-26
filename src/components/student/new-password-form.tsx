"use client";

// 학생이 새 비밀번호를 정하는 입력. 임시 비밀번호로 들어왔을 때(/password)와
// 마이페이지에서 스스로 바꿀 때 같은 입력을 쓴다. 바꾸면 서버가 mustChangePassword를 내린다.

import { useLayoutEffect, useRef, useState } from "react";

import { AppField, AppInput } from "@/components/app-field";
import { ErrorText } from "@/components/states";
import { StudentButton } from "@/components/student/student-button";
import { changeMyPassword } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { MIN_PASSWORD_LENGTH } from "@/lib/student-login";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

export function NewPasswordForm({
  submitLabel,
  onDone,
  onCancel,
}: {
  submitLabel: string;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생에게 보이지 않게 숨을 때 지운다.
  useResetOnLeave(() => {
    setPassword("");
    setPasswordAgain("");
    setError(null);
  });

  // 떠난 뒤에 온 응답이 완료 문구를 띄우거나 화면을 옮기지 않게 한다.
  const shown = useRef(false);
  useLayoutEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password !== passwordAgain) {
      setError("비밀번호가 서로 달라요.");
      return;
    }

    setSubmitting(true);
    try {
      await changeMyPassword({ password });
      if (shown.current) onDone();
    } catch (caught) {
      if (!shown.current) return;
      setError(
        caught instanceof ApiError
          ? caught.message
          : "비밀번호를 바꾸지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="grid gap-5" onSubmit={onSubmit} noValidate>
      <AppField label="새 비밀번호" htmlFor="password">
        <AppInput
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder={`${MIN_PASSWORD_LENGTH}자 이상`}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </AppField>
      <AppField label="새 비밀번호 확인" htmlFor="password-again">
        <AppInput
          id="password-again"
          type="password"
          autoComplete="new-password"
          placeholder="한 번 더 입력"
          value={passwordAgain}
          onChange={(event) => setPasswordAgain(event.target.value)}
        />
      </AppField>

      <ErrorText error={error} />

      <div className={onCancel ? "flex justify-end gap-2" : "grid"}>
        {onCancel ? (
          <StudentButton tone="plain" onClick={onCancel}>
            취소
          </StudentButton>
        ) : null}
        <StudentButton
          type="submit"
          size={onCancel ? "inline" : "submit"}
          disabled={password.length < MIN_PASSWORD_LENGTH || submitting}
        >
          {submitting ? "바꾸는 중…" : submitLabel}
        </StudentButton>
      </div>
    </form>
  );
}
