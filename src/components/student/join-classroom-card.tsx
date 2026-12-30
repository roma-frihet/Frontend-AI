"use client";

// 선생님께 받은 6자리 수업 코드로 반에 연결한다.
//
// 승인 절차는 없다. 코드가 맞으면 바로 연결된다. 코드는 5분 뒤 만료된다.
// 반이 없으면 홈에 큰 카드로, 반이 있으면 홈 맨 위 카드의 참여하기가 여는 가운데 창(join-classroom-dialog)에 둔다.

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { cn } from "cn";

import { StudentButton } from "@/components/student/student-button";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { useStudentToast } from "@/components/student/student-toast";
import { ErrorText } from "@/components/states";
import { getFindMyClassroomsQueryKey, joinClassroom } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { prefersReducedMotion } from "@/lib/reduced-motion";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

export const JOIN_CODE_LENGTH = 6;

/** 참여하면 칸이 하나씩 이만큼 늦게 튄다. 칸과 마스코트가 다 뛸 때까지 창을 닫지 않는다. */
const BOUNCE_STEP_MS = 40;
const CELEBRATE_MS = 700;

/** 입력한 글자를 수업 코드 모양으로 맞춘다. 코드는 영문 대문자와 숫자뿐이라 한글 등 다른 글자는 받지 않는다. */
export const normalizeJoinCode = (value: string) =>
  value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, JOIN_CODE_LENGTH);

export const JOIN_CODE_HINT = "선생님이 알려 준 6자리 수업 코드를 입력해 주세요.";

/** 수업 코드 입력 상태와 제출. */
function useJoinClassroom(onJoined?: () => void, onAccepted?: () => void) {
  const queryClient = useQueryClient();
  const showToast = useStudentToast();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** 참여한 뒤 칸이 튀는 동안 */
  const [joined, setJoined] = useState(false);

  // 떠난 화면은 숨은 채 상태가 남는다. 적던 코드와 오류를 다음 학생에게 남기지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setCode("");
    setError(null);
    setJoined(false);
  });

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || code.length !== JOIN_CODE_LENGTH) return;
    setError(null);

    setSubmitting(true);
    try {
      await joinClassroom({ joinCode: code });
      showToast(`'${code}' 수업에 참여했어요!`);
      onAccepted?.();
      if (!prefersReducedMotion()) {
        setJoined(true);
        await new Promise((resolve) => setTimeout(resolve, CELEBRATE_MS));
        setJoined(false);
      }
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

  return { code, setCode, error, submitting, joined, onSubmit };
}

/**
 * 한 칸에 한 글자씩 보이는 6자리 코드 입력. 실제 입력은 칸 위에 투명하게 덮인 입력 칸 하나가 받는다.
 * 틀리면 칸이 흔들리고, 참여하면 칸이 차례로 튄다.
 */
export function JoinCodeForm({
  autoFocus = false,
  onAccepted,
  onJoined,
}: {
  autoFocus?: boolean;
  /** 서버가 코드를 받아 준 순간. 이때부터 칸이 튄다 */
  onAccepted?: () => void;
  /** 칸이 다 튄 뒤 */
  onJoined?: () => void;
}) {
  const { code, setCode, error, submitting, joined, onSubmit } = useJoinClassroom(
    onJoined,
    onAccepted,
  );
  const [focused, setFocused] = useState(autoFocus);

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4">
      <div
        className={cn(
          "relative grid grid-cols-6 gap-2",
          error && "animate-st-shake motion-reduce:animate-none",
        )}
      >
        {Array.from({ length: JOIN_CODE_LENGTH }, (_, index) => {
          const active = focused && index === Math.min(code.length, JOIN_CODE_LENGTH - 1);
          return (
            <div
              key={index}
              aria-hidden
              className={cn(
                "st-text-20 flex h-14 items-center justify-center rounded-st-field border-2 bg-white font-extrabold text-st-ink transition",
                active
                  ? "border-st-sprout"
                  : code[index]
                    ? "border-st-sprout-light"
                    : "border-st-choice-line",
                joined && "animate-st-bounce motion-reduce:animate-none",
              )}
              style={joined ? { animationDelay: `${index * BOUNCE_STEP_MS}ms` } : undefined}
            >
              {code[index] ? (
                <span key={code[index]} className="animate-st-letter motion-reduce:animate-none">
                  {code[index]}
                </span>
              ) : null}
            </div>
          );
        })}
        <label className="sr-only" htmlFor="join-code">
          수업 코드
        </label>
        <input
          id="join-code"
          autoFocus={autoFocus}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => setCode(normalizeJoinCode(event.target.value))}
          // 커서가 보이지 않으므로 늘 끝에 둔다. 가운데 칸을 눌러도 마지막 글자부터 지워진다.
          onSelect={({ currentTarget: input }) => {
            const end = input.value.length;
            if (input.selectionStart === input.selectionEnd && input.selectionEnd !== end)
              input.setSelectionRange(end, end);
          }}
          className="absolute inset-0 text-base text-transparent caret-transparent opacity-0"
        />
      </div>

      {error ? (
        <div className="mt-3">
          <ErrorText error={error} />
        </div>
      ) : null}

      <StudentButton
        type="submit"
        size="submit"
        className="mt-5"
        disabled={code.length !== JOIN_CODE_LENGTH || submitting}
      >
        {joined ? "참여했어요!" : submitting ? "참여하는 중…" : "참여하기"}
      </StudentButton>
    </form>
  );
}

export function JoinClassroomCard() {
  return (
    <StudentCard>
      <StudentCardTitle icon="join">수업 참여하기</StudentCardTitle>
      <p className="st-text-12-5 mt-0.5 text-st-ink-muted">{JOIN_CODE_HINT}</p>
      <JoinCodeForm />
    </StudentCard>
  );
}
