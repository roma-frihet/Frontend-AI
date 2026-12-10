"use client";

// 관리자 목록(교사, 학생, 문제)을 학교로 거르는 칸.
//
// 학교는 NEIS로 찾지만 저장하지 않는다. 아직 아무도 고른 적 없는 학교(id가 없는 결과)는
// 그 학교 사람이 없다는 뜻이라 고를 수 없게 둔다.
// 고른 학교는 주소(?school=id&schoolName=이름)에 남겨 새로고침해도 유지한다.
// 학교 이름은 id로 다시 찾을 수 없어(검색은 이름으로만 한다) 함께 둔다.

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { AppButton } from "@/components/app-button";
import { SchoolPicker } from "@/components/auth/school-picker";
import { TextButton } from "@/components/text-action";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toId } from "@/lib/id";

/** 주소에 남긴 학교 필터. 바꾸면 다른 쿼리(교사 등)는 그대로 두고 학교만 바꾼다. */
export function useSchoolFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const schoolId = toId(searchParams.get("school")) ?? undefined;
  const schoolName = searchParams.get("schoolName") ?? "";

  const setSchool = (school: { id: number; name: string } | null) => {
    const next = new URLSearchParams(searchParams.toString());
    if (school) {
      next.set("school", String(school.id));
      next.set("schoolName", school.name);
    } else {
      next.delete("school");
      next.delete("schoolName");
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  };

  return { schoolId, schoolName, setSchool };
}

/** 고른 학교 칩과 "학교 고르기" 버튼. 학교를 바꾸면 onChange로 알린다(쪽 번호를 처음으로 돌릴 때). */
export function SchoolFilter({ label, onChange }: { label: string; onChange?: () => void }) {
  const { schoolId, schoolName, setSchool } = useSchoolFilter();
  const [open, setOpen] = useState(false);

  return (
    <>
      {schoolId != null ? (
        <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-soft px-4 font-bold text-primary-deep">
          {schoolName || "고른 학교"}
          <TextButton
            size="sm"
            tone="muted"
            aria-label={`${schoolName || "고른 학교"} 거르기 풀기`}
            onClick={() => {
              setSchool(null);
              onChange?.();
            }}
          >
            모든 학교
          </TextButton>
        </span>
      ) : null}
      <AppButton variant="outline" onClick={() => setOpen(true)}>
        {schoolId != null ? "다른 학교 고르기" : "학교 고르기"}
      </AppButton>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>학교 고르기</DialogTitle>
            <DialogDescription>{label}</DialogDescription>
          </DialogHeader>
          {open ? (
            <SchoolPicker
              value={null}
              register={false}
              onChange={(school) => {
                if (!school) return;
                setOpen(false);
                setSchool(school);
                onChange?.();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
