"use client";

// 마이페이지에서 학년·반·번호를 고치는 입력. 학교와 이름은 고칠 수 없다.
// 저장하면 내 정보를 다시 읽어 화면의 학번이 바뀐다.

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { AppField } from "@/components/app-field";
import { ErrorText } from "@/components/states";
import { StudentButton } from "@/components/student/student-button";
import { StudentSelect } from "@/components/student/student-select";
import { getFindMyStudentProfileQueryKey, useUpdateMyStudentProfile } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import {
  STUDENT_CLASS_NUMBER_MAX,
  STUDENT_GRADE_MAX,
  STUDENT_SEAT_NUMBER_MAX,
} from "@/lib/student-login";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";

const numberItems = (max: number, unit: string) =>
  Array.from({ length: max }, (_, i) => ({ value: String(i + 1), label: `${i + 1}${unit}` }));

const GRADE_ITEMS = numberItems(STUDENT_GRADE_MAX, "학년");
const CLASS_ITEMS = numberItems(STUDENT_CLASS_NUMBER_MAX, "반");
const SEAT_ITEMS = numberItems(STUDENT_SEAT_NUMBER_MAX, "번");

type Current = { grade?: number; classNumber?: number; seatNumber?: number };

export function ProfileNumberForm({
  current,
  onDone,
  onCancel,
}: {
  current: Current;
  onDone: () => void;
  onCancel: () => void;
}) {
  const queryClient = useQueryClient();
  const update = useUpdateMyStudentProfile();

  const [grade, setGrade] = useState(String(current.grade ?? ""));
  const [classNumber, setClassNumber] = useState(String(current.classNumber ?? ""));
  const [seatNumber, setSeatNumber] = useState(String(current.seatNumber ?? ""));
  const [error, setError] = useState<string | null>(null);

  // 떠난 화면은 숨은 채 상태가 남는다. 떠난 뒤에 온 응답이 화면을 바꾸지 않게 한다.
  const shown = useResetOnLeave(() => {
    setGrade(String(current.grade ?? ""));
    setClassNumber(String(current.classNumber ?? ""));
    setSeatNumber(String(current.seatNumber ?? ""));
    setError(null);
  });

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    try {
      await update.mutateAsync({
        data: {
          grade: Number(grade),
          classNumber: Number(classNumber),
          seatNumber: Number(seatNumber),
        },
      });
      await queryClient.invalidateQueries({ queryKey: getFindMyStudentProfileQueryKey() });
      if (shown.current) onDone();
    } catch (caught) {
      if (!shown.current) return;
      setError(
        caught instanceof ApiError
          ? caught.message
          : "학번을 고치지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    }
  };

  return (
    <form className="mt-3 grid gap-4" onSubmit={onSubmit} noValidate>
      <div className="grid grid-cols-3 gap-2">
        <AppField label="학년" htmlFor="my-grade">
          <StudentSelect
            id="my-grade"
            items={GRADE_ITEMS}
            value={grade}
            onValueChange={setGrade}
            placeholder="학년"
          />
        </AppField>
        <AppField label="반" htmlFor="my-class">
          <StudentSelect
            id="my-class"
            items={CLASS_ITEMS}
            value={classNumber}
            onValueChange={setClassNumber}
            placeholder="반"
          />
        </AppField>
        <AppField label="번호" htmlFor="my-seat">
          <StudentSelect
            id="my-seat"
            items={SEAT_ITEMS}
            value={seatNumber}
            onValueChange={setSeatNumber}
            placeholder="번호"
          />
        </AppField>
      </div>

      <ErrorText error={error} />

      <div className="flex justify-end gap-2">
        <StudentButton tone="plain" onClick={onCancel}>
          취소
        </StudentButton>
        <StudentButton type="submit" size="inline" disabled={update.isPending}>
          {update.isPending ? "저장하는 중…" : "저장하기"}
        </StudentButton>
      </div>
    </form>
  );
}
