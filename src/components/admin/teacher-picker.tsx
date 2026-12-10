"use client";

// 문제 목록을 한 교사의 것으로 좁히려고 교사를 고르는 창.
// 이름이나 이메일로 찾고, 문제 화면에서 학교를 골라 두었으면 그 학교 교사만 보인다.

import { useState } from "react";

import { SearchBox } from "@/components/admin/search-box";
import { EmptyState, LoadError, LoadingState } from "@/components/states";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useFindAdminTeachers } from "@/api/generated";
import type { AdminResponseTeacher } from "@/api/generated/model";

const PICK_SIZE = 10;

export function TeacherPicker({
  open,
  onOpenChange,
  schoolId,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schoolId?: number;
  onPick: (teacher: AdminResponseTeacher) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>교사 고르기</DialogTitle>
          <DialogDescription>고른 교사가 만든 문제만 보여요.</DialogDescription>
        </DialogHeader>
        {/* 열 때마다 새로 그려 지난번 검색어가 남지 않게 한다. */}
        {open ? <PickerBody schoolId={schoolId} onPick={onPick} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({
  schoolId,
  onPick,
}: {
  schoolId?: number;
  onPick: (teacher: AdminResponseTeacher) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const list = useFindAdminTeachers({ schoolId, keyword: keyword || undefined, size: PICK_SIZE });
  const rows = list.data?.data.content ?? [];
  const more = (list.data?.data.pageInfo?.totalElements ?? 0) - rows.length;

  return (
    <div className="grid min-w-0 gap-3">
      <SearchBox label="교사 찾기" placeholder="이름이나 이메일로 찾기" onSearch={setKeyword} />

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <LoadError error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState>찾는 교사가 없어요. 이름이나 이메일을 다시 확인해 주세요.</EmptyState>
      ) : (
        <ul className="m-0 grid max-h-80 list-none gap-1.5 overflow-y-auto p-0">
          {rows.map((teacher) => (
            <li key={teacher.userId}>
              <button
                type="button"
                onClick={() => onPick(teacher)}
                className="grid w-full gap-0.5 rounded-md border border-border px-3.5 py-2.5 text-left transition-colors hover:border-primary focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span className="font-bold">{teacher.name}</span>
                <span className="text-sm break-all text-muted-foreground">
                  {[teacher.email, teacher.schoolName].filter(Boolean).join(", ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {more > 0 ? (
        <p className="text-sm text-muted-foreground">
          {more}명이 더 있어요. 이름이나 이메일을 더 적어 좁혀 주세요.
        </p>
      ) : null}
    </div>
  );
}
