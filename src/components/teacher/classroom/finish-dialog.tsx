"use client";

// 마감은 되돌릴 수 없다. 마감해야 학생이 정답과 해설을 본다. 그래서 한 번 더 묻는다.

import { AppButton } from "@/components/app-button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { finishLesson } from "@/api/generated";

export function FinishDialog({
  classroomId,
  lessonNumber,
  label,
  busy,
  onClose,
  onRun,
}: {
  classroomId: number;
  /** null이면 닫혀 있다. */
  lessonNumber: number | null;
  label: string;
  busy: boolean;
  onClose: () => void;
  onRun: (task: () => Promise<unknown>) => void;
}) {
  return (
    <Dialog open={lessonNumber != null} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}를 마감할까요?</DialogTitle>
          <DialogDescription>
            마감하면 학생이 채점 결과와 정답, 해설, 내 점수와 반 평균을 볼 수 있어요. 마감한 뒤에는 다시 열 수 없어요.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<AppButton variant="outline">취소</AppButton>} />
          <AppButton
            className="bg-destructive hover:bg-destructive/90"
            disabled={busy}
            onClick={() => {
              const number = lessonNumber ?? 0;
              onClose();
              onRun(() => finishLesson(classroomId, number));
            }}
          >
            마감하기
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 마감 버튼 자리. 되돌릴 수 없어서 자주 누르는 열기·닫기와 줄을 나눠 반대쪽(왼쪽)에 둔다. */
export function FinishRow({ busy, onFinish }: { busy: boolean; onFinish: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
      <AppButton
        variant="outline"
        className="h-9 px-3 text-destructive hover:bg-destructive-soft"
        disabled={busy}
        onClick={onFinish}
      >
        마감
      </AppButton>
      <span className="text-sm text-muted-foreground">
        수업이 끝나면 마감해 주세요. 학생이 정답과 해설을 볼 수 있어요.
      </span>
    </div>
  );
}
