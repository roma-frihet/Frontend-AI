"use client";

// 홈 맨 위의 얇은 수업 참여 카드와, 버튼을 누르면 가운데에 뜨는 코드 입력 창.
//
// 입력 칸 하나짜리라 아래 시트보다 가운데 창이 낫다. 아래 시트는 키보드가 뜨면 한 번 더 밀려 올라가 덜컥거린다.
//
// 수업 중에 선생님이 코드를 부르면 바로 찾아야 하고 코드는 5분 뒤 만료된다. 그래서 맨 위에 두되,
// 한 학기에 몇 번 안 쓰는 기능이라 입력 칸은 숨기고 문구와 버튼 한 줄만 보인다.

import { useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";

import { cn } from "cn";

import {
  JOIN_CODE_LENGTH,
  normalizeJoinCode,
  useJoinClassroom,
} from "@/components/student/join-classroom-card";
import { Mascot } from "@/components/student/mascot";
import { StudentButton } from "@/components/student/student-button";
import { StudentCard } from "@/components/student/student-card";
import { StudentIcon } from "@/components/student/student-icon";
import { ErrorText } from "@/components/states";
import { STUDENT_SCOPE } from "@/components/student/student-scope";
import { useVisibleCenter } from "@/lib/use-visible-center";

export function JoinClassroomDialog() {
  const [open, setOpen] = useState(false);
  // 키보드에 가리지 않게 키보드를 뺀 보이는 영역의 가운데에 둔다.
  const center = useVisibleCenter(open);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <StudentCard className="mt-3 flex items-center justify-between gap-3 py-2.5">
        <span className="st-text-14 flex items-center gap-1.5 font-semibold text-st-ink-soft">
          <StudentIcon name="join" />
          선생님께 수업 코드를 받았나요?
        </span>
        <DialogPrimitive.Trigger className="st-btn st-text-13 h-9 shrink-0 rounded-st-field px-3.5 font-bold text-white">
          참여하기
        </DialogPrimitive.Trigger>
      </StudentCard>
      <DialogPrimitive.Portal>
        {/* body 끝에 그려져 학생 화면 범위 밖이라 범위 클래스를 직접 붙인다. */}
        <DialogPrimitive.Backdrop
          className={`${STUDENT_SCOPE} fixed inset-0 z-50 bg-black/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0`}
        />
        <DialogPrimitive.Popup
          className={`${STUDENT_SCOPE} fixed inset-x-4 top-1/2 z-50 mx-auto max-w-st-col -translate-y-1/2 rounded-st-sheet border border-st-line bg-st-cream px-5 pt-12 pb-5 text-center shadow-2xl transition-[opacity,scale,top] duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none`}
          style={center == null ? undefined : { top: center }}
        >
          {/* 창 위로 머리를 내민 봄이. */}
          <div className="absolute -top-10 left-1/2 size-20 -translate-x-1/2" aria-hidden>
            <Mascot wave className="size-full" />
          </div>
          <DialogPrimitive.Close
            aria-label="닫기"
            className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full text-st-ink-muted hover:bg-black/5"
          >
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>
          <DialogPrimitive.Title className="st-text-19 font-extrabold text-st-ink">
            수업 코드를 입력해 주세요
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="st-text-13 mt-1 text-st-ink-muted">
            선생님이 알려 준 영문·숫자 6자리 코드예요.
          </DialogPrimitive.Description>
          <JoinCodeForm onJoined={() => setOpen(false)} />
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** 한 칸에 한 글자씩 보이는 6자리 코드 입력. 실제 입력은 칸 위에 투명하게 덮인 입력 칸 하나가 받는다. */
function JoinCodeForm({ onJoined }: { onJoined: () => void }) {
  const { code, setCode, error, submitting, onSubmit } = useJoinClassroom(onJoined);
  const [focused, setFocused] = useState(true);

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4">
      <div className="relative grid grid-cols-6 gap-2">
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
              )}
            >
              {code[index] ?? ""}
            </div>
          );
        })}
        <label className="sr-only" htmlFor="join-code-boxes">
          수업 코드
        </label>
        <input
          id="join-code-boxes"
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(event) => setCode(normalizeJoinCode(event.target.value))}
          className="absolute inset-0 text-transparent caret-transparent opacity-0"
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
        {submitting ? "참여하는 중…" : "참여하기"}
      </StudentButton>
    </form>
  );
}
