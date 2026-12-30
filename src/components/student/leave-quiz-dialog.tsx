"use client";

// 문제를 푸는 중에 나가려 할 때 한 번 묻는 창. 나가 있어도 제한 시간은 멈추지 않는다.

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { StudentButton } from "@/components/student/student-button";
import { STUDENT_SCOPE } from "@/components/student/student-scope";

export function LeaveQuizDialog({
  open,
  onStay,
  onLeave,
}: {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? undefined : onStay())}>
      <DialogPrimitive.Portal>
        {/* body 끝에 그려져 학생 화면 범위 밖이라 범위 클래스를 직접 붙인다. */}
        <DialogPrimitive.Backdrop
          className={`${STUDENT_SCOPE} fixed inset-0 z-50 bg-black/40 transition-opacity data-ending-style:opacity-0 data-starting-style:opacity-0`}
        />
        <DialogPrimitive.Popup
          className={`${STUDENT_SCOPE} fixed inset-x-4 top-1/2 z-50 mx-auto max-w-st-col -translate-y-1/2 rounded-st-sheet border border-st-line bg-st-cream p-5 text-center shadow-2xl transition-[opacity,scale] duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none`}
        >
          <DialogPrimitive.Title className="st-text-19 font-extrabold text-st-ink">
            문제를 풀다가 나갈까요?
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="st-text-14 mt-1 text-st-ink-muted">
            나가 있는 동안에도 남은 시간은 계속 흘러요.
          </DialogPrimitive.Description>
          <div className="mt-5 grid grid-cols-2 gap-2">
            <StudentButton size="submit" tone="plain" onClick={onLeave}>
              나가기
            </StudentButton>
            <StudentButton size="submit" onClick={onStay}>
              계속 풀기
            </StudentButton>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
