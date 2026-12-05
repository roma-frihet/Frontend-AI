"use client";

// 관리자 목록을 학교로 거를 때 학교를 고르는 창. 학교는 NEIS로 찾지만,
// 아직 아무도 고른 적 없는 학교는 우리 쪽 기록이 없으니 고를 수 없게 둔다(저장하지 않는다).

import { SchoolPicker, type PickedSchool } from "@/components/auth/school-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function SchoolFilterDialog({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (school: PickedSchool) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>학교 고르기</DialogTitle>
          <DialogDescription>고른 학교의 문제만 보여요.</DialogDescription>
        </DialogHeader>
        {open ? (
          <SchoolPicker value={null} register={false} onChange={(school) => school && onPick(school)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
