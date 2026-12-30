"use client";

// 학번(학년·반·번호)과 이름을 받는 묶음.
// 회원가입과 "가입 정보만 따로 저장"하는 화면이 같은 입력을 쓴다.

import { AppField, AppInput } from "@/components/app-field";
import { StudentSelect } from "@/components/student/student-select";
import { Callout } from "@/components/surface";
import {
  STUDENT_CLASS_NUMBER_MAX,
  STUDENT_SEAT_NUMBER_MAX,
  formatStudentNumber,
} from "@/lib/student-login";

const numberItems = (max: number, unit: string) =>
  Array.from({ length: max }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1}${unit}`,
  }));

const CLASS_ITEMS = numberItems(STUDENT_CLASS_NUMBER_MAX, "반");
const SEAT_ITEMS = numberItems(STUDENT_SEAT_NUMBER_MAX, "번");

export type StudentNumberValue = {
  grade: string;
  classNumber: string;
  seatNumber: string;
  name: string;
};

export const isStudentNumberFilled = (value: StudentNumberValue) =>
  Boolean(value.grade && value.classNumber && value.seatNumber && value.name.trim());

export function StudentNumberFields({
  value,
  onChange,
  maxGrade,
}: {
  value: StudentNumberValue;
  onChange: (next: StudentNumberValue) => void;
  /** 고른 학교의 마지막 학년(gradeMaxFor) */
  maxGrade: number;
}) {
  const set = (patch: Partial<StudentNumberValue>) =>
    onChange({ ...value, ...patch });

  const filled = value.grade && value.classNumber && value.seatNumber;

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-3 gap-2">
        <AppField label="학년" htmlFor="grade">
          <StudentSelect
            id="grade"
            items={numberItems(maxGrade, "학년")}
            value={value.grade}
            onValueChange={(grade) => set({ grade })}
            placeholder="학년"
          />
        </AppField>
        <AppField label="반" htmlFor="class">
          <StudentSelect
            id="class"
            items={CLASS_ITEMS}
            value={value.classNumber}
            onValueChange={(classNumber) => set({ classNumber })}
            placeholder="반"
          />
        </AppField>
        <AppField label="번호" htmlFor="seat">
          <StudentSelect
            id="seat"
            items={SEAT_ITEMS}
            value={value.seatNumber}
            onValueChange={(seatNumber) => set({ seatNumber })}
            placeholder="번호"
          />
        </AppField>
      </div>

      <AppField label="이름" htmlFor="name">
        <AppInput
          id="name"
          autoComplete="name"
          placeholder="예: 김하늘"
          maxLength={50}
          value={value.name}
          onChange={(event) => set({ name: event.target.value })}
        />
      </AppField>

      {filled ? (
        <Callout className="flex flex-wrap items-baseline gap-2.5">
          <span className="text-sm text-muted-foreground">학번</span>
          <b className="text-xl tracking-wide text-primary-deep tabular-nums">
            {formatStudentNumber({
              grade: Number(value.grade),
              classNumber: Number(value.classNumber),
              seatNumber: Number(value.seatNumber),
            })}
          </b>
          <span className="text-sm text-muted-foreground">
            {`${value.grade}학년 ${value.classNumber}반 ${value.seatNumber}번`}
          </span>
        </Callout>
      ) : null}

      <p className="text-sm text-muted-foreground">
        학번이 맞는지 한 번 더 확인해 주세요.
      </p>
    </div>
  );
}
