"use client";

// 선생님께 받은 6자리 수업 코드로 반에 연결한다.
//
// 승인 절차는 없다. 코드가 맞으면 바로 연결된다. 코드는 5분 뒤 만료된다.
// 반이 없으면 홈에 큰 카드로, 반이 있으면 홈 맨 위 카드의 참여하기가 여는 가운데 창(join-classroom-dialog)에 둔다.

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { AppInput } from "@/components/app-field";
import { StudentButton } from "@/components/student/student-button";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { useStudentToast } from "@/components/student/student-toast";
import { ErrorText } from "@/components/states";
import { getFindMyClassroomsQueryKey, joinClassroom } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

export const JOIN_CODE_LENGTH = 6;

/** 입력한 글자를 수업 코드 모양으로 맞춘다. 코드는 영문 대문자와 숫자뿐이라 한글 등 다른 글자는 받지 않는다. */
export const normalizeJoinCode = (value: string) =>
  value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, JOIN_CODE_LENGTH);

export const JOIN_CODE_HINT = "선생님이 알려 준 6자리 수업 코드를 입력해 주세요.";

/** 수업 코드 입력 상태와 제출. 카드의 입력 칸과 홈의 코드 입력 창이 함께 쓴다. */
export function useJoinClassroom(onJoined?: () => void) {
  const queryClient = useQueryClient();
  const showToast = useStudentToast();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 적던 코드와 오류를 다음 학생에게 남기지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setCode("");
    setError(null);
  });

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const joinCode = code.trim();
    if (joinCode.length !== JOIN_CODE_LENGTH) {
      showToast(`수업 코드 ${JOIN_CODE_LENGTH}자리를 입력해 주세요.`);
      return;
    }

    setSubmitting(true);
    try {
      await joinClassroom({ joinCode });
      showToast(`'${joinCode}' 수업에 참여했어요!`);
      setCode("");
      onJoined?.();
      // 목록이 늦게 와도 버튼이 잠겨 있지 않게 기다리지 않는다.
      void queryClient.invalidateQueries({
        queryKey: getFindMyClassroomsQueryKey(),
      });
    } catch (caught) {
      if (!shown.current) return;
      // 서버 detail은 학생에게 그대로 보여 줘도 되는 문장이다.
      setError(
        caught instanceof ApiError
          ? caught.message
          : "참여하지 못했어요. 코드를 다시 확인해 주세요.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return { code, setCode, error, submitting, onSubmit };
}

export function JoinClassroomForm({
  autoFocus = false,
  onJoined,
  placeholder = "예: 7K3QPA",
  className = "mt-2.5",
}: {
  autoFocus?: boolean;
  onJoined?: () => void;
  placeholder?: string;
  className?: string;
}) {
  const { code, setCode, error, submitting, onSubmit } = useJoinClassroom(onJoined);

  return (
    <>
      <form className={`${className} flex items-center gap-2`} onSubmit={onSubmit} noValidate>
        <label className="sr-only" htmlFor="join-code">
          수업 코드
        </label>
        <AppInput
          id="join-code"
          className="min-w-0 flex-1 tracking-wider uppercase"
          autoComplete="off"
          maxLength={JOIN_CODE_LENGTH}
          placeholder={placeholder}
          autoFocus={autoFocus}
          value={code}
          onChange={(event) => setCode(normalizeJoinCode(event.target.value))}
        />
        <StudentButton type="submit" className="shrink-0" disabled={submitting}>
          참여하기
        </StudentButton>
      </form>

      {error ? (
        <div className="mt-2">
          <ErrorText error={error} />
        </div>
      ) : null}
    </>
  );
}

export function JoinClassroomCard() {
  return (
    <StudentCard>
      <StudentCardTitle icon="join">수업 참여하기</StudentCardTitle>
      <p className="st-text-12-5 mt-0.5 text-st-ink-muted">{JOIN_CODE_HINT}</p>
      <JoinClassroomForm />
    </StudentCard>
  );
}
