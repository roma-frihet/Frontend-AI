"use client";

// 수업의 학년도 바꾸기. 마이그레이션이 학년도를 채워 둔 수업이나 3월에 올려 쓰는 수업을 바로잡는다.
//
// 고를 수 있는 학년도는 오늘 기준 작년·올해·내년이다. 수업의 현재 값이 그 밖이면 함께 넣는다.
// 같은 학년도·학년·과목의 수업이 이미 있으면 서버가 막고, 안내 문장을 그대로 보여 준다.
//
// 오늘 날짜는 서버 렌더링 때 알 수 없어서(Cache Components), 창이 열릴 때만 마운트되는
// 폼 컴포넌트에서 읽는다.

import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppField } from "@/components/app-field";
import { AppSelect } from "@/components/app-select";
import { useRun } from "@/components/teacher/use-run";
import { ErrorText } from "@/components/states";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { courseLabel, currentSchoolYear, schoolYearLabel } from "@/lib/course-label";
import { updateCourse } from "@/api/generated";
import type { TeacherResponseCourse } from "@/api/generated/model";

export function EditCourseYearDialog({
  course,
  onOpenChange,
}: {
  /** null이면 닫힌 창 */
  course: TeacherResponseCourse | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={course != null} onOpenChange={onOpenChange}>
      <DialogContent>
        {course ? <YearForm course={course} onDone={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function YearForm({ course, onDone }: { course: TeacherResponseCourse; onDone: () => void }) {
  const current = course.schoolYear ?? currentSchoolYear();
  const [schoolYear, setSchoolYear] = useState(String(current));
  const { run, busy, error } = useRun();

  const thisYear = currentSchoolYear();
  const years = [thisYear - 1, thisYear, thisYear + 1];
  if (!years.includes(current)) years.push(current);
  const items = years
    .sort((a, b) => a - b)
    .map((year) => ({ value: String(year), label: schoolYearLabel(year) }));

  const submit = () =>
    run(() => updateCourse(course.id ?? 0, { schoolYear: Number(schoolYear) })).then((ok) => {
      if (ok) onDone();
    });

  return (
    <>
      <DialogHeader>
        <DialogTitle>학년도 바꾸기</DialogTitle>
      </DialogHeader>
      <form
        id="edit-course-year"
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <AppField label={`${courseLabel(course)} 학년도`} htmlFor="edit-course-year-select">
          <AppSelect
            id="edit-course-year-select"
            items={items}
            value={schoolYear}
            onValueChange={setSchoolYear}
            placeholder="학년도"
          />
        </AppField>
        <ErrorText error={error} />
      </form>
      <DialogFooter>
        <DialogClose render={<AppButton variant="outline">취소</AppButton>} />
        <AppButton type="submit" form="edit-course-year" disabled={busy}>
          저장
        </AppButton>
      </DialogFooter>
    </>
  );
}
