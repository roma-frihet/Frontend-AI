"use client";

// 반 만들기. 선생님은 학년도·학년·과목·반 번호를 고른다.
//
// 서버에서는 반이 수업(학년도 + 학년 + 과목)에 속하지만, 그 구분은 화면에 드러내지 않는다.
// 고른 학년도·학년·과목의 수업이 이미 있으면 거기에 반을 붙이고, 없으면 수업부터 만든다.
//
// 반 번호는 1~20. 같은 학년도·학년·과목에 이미 있는 반 번호는 고를 수 없다.

import { useState, useSyncExternalStore } from "react";

import { AppButton } from "@/components/app-button";
import { AppField } from "@/components/app-field";
import { AppSelect } from "@/components/app-select";
import { useRun } from "@/components/teacher/use-run";
import { ErrorText, LOADING_TEXT } from "@/components/states";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { currentSchoolYear, schoolYearLabel } from "@/lib/course-label";
import { createClassroom, createCourse, useFindSubjects } from "@/api/generated";
import type { TeacherResponseCourse } from "@/api/generated/model";

const MAX_CLASS_NO = 20;

const subscribeNever = () => () => {};

type SchoolLevel = "ELEMENTARY" | "MIDDLE" | "HIGH";

const LEVEL_ITEMS: { value: SchoolLevel; label: string }[] = [
  { value: "ELEMENTARY", label: "초등" },
  { value: "MIDDLE", label: "중등" },
  { value: "HIGH", label: "고등" },
];

/** 초등은 6학년, 중·고는 3학년까지 있다. */
const maxGradeOf = (level: SchoolLevel | null) => (level === "ELEMENTARY" ? 6 : 3);

export function CreateClassroomDialog({
  open,
  onOpenChange,
  courses,
  schoolId,
  schoolLevel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: TeacherResponseCourse[];
  schoolId: number | null;
  /** 학교의 학교급. 특수·각종학교는 정해진 학교급이 없어(null) 교사가 고른다. */
  schoolLevel: SchoolLevel | null;
}) {
  const [pickedLevel, setPickedLevel] = useState<SchoolLevel | "">("");
  const level = schoolLevel ?? (pickedLevel || null);
  const subjects = useFindSubjects(
    { schoolLevel: level ?? undefined },
    { query: { enabled: open && level != null } },
  );
  const { run, busy, error, setError } = useRun();

  // 오늘 날짜는 서버 렌더링 때 알 수 없어서(Cache Components) 브라우저에서만 읽는다. 0이면 아직 모른다.
  const thisYear = useSyncExternalStore(subscribeNever, currentSchoolYear, () => 0);
  const [pickedYear, setPickedYear] = useState("");
  const schoolYear = pickedYear || (thisYear > 0 ? String(thisYear) : "");
  const [grade, setGrade] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [classNo, setClassNo] = useState("");

  // 고른 학년·과목의 수업이 이미 있는지. 있으면 그 수업의 반 번호는 고를 수 없다.
  const courseOf = (nextYear: string, nextGrade: string, nextSubjectId: string) =>
    courses.find(
      (item) =>
        String(item.schoolYear) === nextYear &&
        String(item.grade) === nextGrade &&
        String(item.subjectId) === nextSubjectId,
    );
  const course = courseOf(schoolYear, grade, subjectId);

  // 바꾼 값 때문에 더는 고를 수 없게 된 칸만 비운다. 학년이나 과목을 바꿔도
  // 고른 반 번호가 새 수업에서 비어 있으면 그대로 둔다.
  const keepClassNoFor = (nextYear: string, nextGrade: string, nextSubjectId: string) => {
    const used = courseOf(nextYear, nextGrade, nextSubjectId)?.classrooms ?? [];
    if (used.some((room) => String(room.classNo) === classNo)) setClassNo("");
  };

  const taken = new Set((course?.classrooms ?? []).map((room) => room.classNo));
  const classItems = Array.from({ length: MAX_CLASS_NO }, (_, i) => i + 1)
    .filter((n) => !taken.has(n))
    .map((n) => ({ value: String(n), label: `${n}반` }));

  const yearItems = (thisYear === 0 ? [] : [thisYear - 1, thisYear, thisYear + 1]).map((year) => ({
    value: String(year),
    label: schoolYearLabel(year),
  }));

  const ready = Boolean(level && schoolYear && grade && subjectId && classNo);

  const reset = () => {
    setPickedLevel("");
    setPickedYear("");
    setGrade("");
    setSubjectId("");
    setClassNo("");
    setError(null);
  };

  const submit = () =>
    run(async () => {
      let targetId = course?.id ?? null;
      if (!course) {
        const { data } = await createCourse({
          schoolId,
          schoolYear: Number(schoolYear),
          grade: Number(grade),
          subjectId: Number(subjectId),
        });
        targetId = data.id ?? null;
      }
      await createClassroom({ courseId: targetId, classNo: Number(classNo) });
    }).then((ok) => {
      if (ok) {
        reset();
        onOpenChange(false);
      }
    });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>반 만들기</DialogTitle>
          <DialogDescription>학년도와 학년, 과목, 반 번호를 골라 주세요.</DialogDescription>
        </DialogHeader>

        <form
          id="create-classroom"
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) void submit();
          }}
        >
          {schoolLevel == null ? (
            <AppField label="학교급" htmlFor="new-classroom-level">
              <AppSelect
                id="new-classroom-level"
                items={LEVEL_ITEMS}
                value={pickedLevel}
                onValueChange={(value) => {
                  const nextLevel = value as SchoolLevel;
                  setPickedLevel(nextLevel);
                  // 과목 목록은 학교급마다 달라서 비운다. 학년은 새 학교급에 없는 학년일 때만 비우고,
                  // 반 번호는 과목을 다시 고를 때 함께 확인하므로 그대로 둔다.
                  setSubjectId("");
                  if (Number(grade) > maxGradeOf(nextLevel)) setGrade("");
                }}
                placeholder="학교급"
              />
            </AppField>
          ) : null}

          <AppField label="학년도" htmlFor="new-classroom-year">
            <AppSelect
              id="new-classroom-year"
              items={yearItems}
              value={schoolYear}
              onValueChange={(value) => {
                setPickedYear(value);
                keepClassNoFor(value, grade, subjectId);
              }}
              placeholder="학년도"
            />
          </AppField>

          <div className="grid grid-cols-2 gap-3">
            <AppField label="학년" htmlFor="new-classroom-grade">
              <AppSelect
                id="new-classroom-grade"
                disabled={level == null}
                items={Array.from({ length: maxGradeOf(level) }, (_, i) => ({
                  value: String(i + 1),
                  label: `${i + 1}학년`,
                }))}
                value={grade}
                onValueChange={(value) => {
                  setGrade(value);
                  keepClassNoFor(schoolYear, value, subjectId);
                }}
                placeholder="학년"
              />
            </AppField>
            <AppField label="과목" htmlFor="new-classroom-subject">
              <AppSelect
                id="new-classroom-subject"
                items={(subjects.data?.data ?? []).map((subject) => ({
                  value: String(subject.id),
                  label: subject.name ?? "",
                }))}
                value={subjectId}
                onValueChange={(value) => {
                  setSubjectId(value);
                  keepClassNoFor(schoolYear, grade, value);
                }}
                disabled={level == null}
                placeholder={level != null && subjects.isPending ? LOADING_TEXT : "과목"}
              />
            </AppField>
          </div>

          <AppField label="반" htmlFor="new-classroom-no">
            <AppSelect
              id="new-classroom-no"
              items={classItems}
              value={classNo}
              onValueChange={setClassNo}
              placeholder="반 번호"
            />
          </AppField>

          <ErrorText error={error} />
        </form>

        <DialogFooter>
          <DialogClose render={<AppButton variant="outline">취소</AppButton>} />
          <AppButton type="submit" form="create-classroom" disabled={!ready || busy}>
            만들기
          </AppButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
