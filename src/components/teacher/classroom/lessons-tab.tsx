"use client";

// 수업 진행 — 이 반에 차시를 열고, 닫고, 마감한다. 시각을 정해 두면 서버가 대신 열고 마감한다.
//
// 닫기는 학생에게서 잠시 숨기는 것이고 다시 열 수 있다.
// 마감은 되돌릴 수 없다. 마감해야 학생이 정답과 해설을 본다. 그래서 한 번 더 묻는다.
//
// 예약 시각은 시간대를 붙여 보낸다. 서버 시계가 UTC라 없으면 9시간 어긋난다.

import { useState } from "react";
import { CalendarClock } from "lucide-react";

import { AppButton } from "@/components/app-button";
import { FinishDialog, FinishRow } from "@/components/teacher/classroom/finish-dialog";
import { LiveLink } from "@/components/teacher/classroom/live-link";
import {
  STATUS_LABEL,
  STATUS_TONE,
  formatSchedule,
  type LessonStatus,
} from "@/components/teacher/lesson-status";
import { useRun } from "@/components/teacher/use-run";
import { EmptyState, ErrorText } from "@/components/states";
import { SchedulePicker } from "@/components/teacher/classroom/schedule-picker";
import { Chip, Panel } from "@/components/surface";
import { TextLink } from "@/components/text-action";
import {
  cancelLessonSchedule,
  closeLesson,
  openLesson,
  scheduleLesson,
} from "@/api/generated";
import type {
  ClassroomResponseResult,
  LessonResponseClassroomStatus,
  LessonResponseResult,
} from "@/api/generated/model";

export const statusIn = (lesson: LessonResponseResult, classroomId?: number) =>
  lesson.classrooms?.find((room) => room.classroomId === classroomId);

export function LessonsTab({
  classroom,
  lessons,
  onView,
}: {
  classroom: ClassroomResponseResult;
  lessons: LessonResponseResult[];
  onView: (lessonNumber: number) => void;
}) {
  const { run, busy, error } = useRun();
  const [finishing, setFinishing] = useState<number | null>(null);
  const [scheduling, setScheduling] = useState<number | null>(null);

  // 수업 중에 바로 찾게 진행 중인 차시를 맨 위에 둔다. 나머지는 차시 순서 그대로다.
  const isOpen = (lesson: LessonResponseResult) => statusIn(lesson, classroom.id)?.status === "OPEN";
  const ordered = [...lessons.filter(isOpen), ...lessons.filter((lesson) => !isOpen(lesson))];

  return (
    <>
      <ErrorText error={error} />

      {lessons.length === 0 ? (
        <Panel>
          <EmptyState action={{ href: "/teacher/prepare", label: "차시·문제 준비로 가기" }}>
            아직 차시가 없어요. 수업에서 쓸 차시와 문제를 먼저 만들어 주세요.
          </EmptyState>
        </Panel>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            새 차시나 문제는{" "}
            <TextLink href="/teacher/prepare">
              차시·문제 준비
            </TextLink>
            에서 만들 수 있어요.
          </p>
          <ul className="m-0 grid list-none gap-2.5 p-0">
            {ordered.map((lesson) => {
              const number = lesson.lessonNumber ?? 0;
              return (
                <LessonRow
                  key={number}
                  classroomId={classroom.id ?? 0}
                  prepareHref={`/teacher/prepare?course=${classroom.courseId}&lesson=${number}`}
                  lesson={lesson}
                  state={statusIn(lesson, classroom.id)}
                  busy={busy}
                  scheduleOpen={scheduling === number}
                  onToggleSchedule={() => setScheduling(scheduling === number ? null : number)}
                  onView={() => onView(number)}
                  onFinish={() => setFinishing(number)}
                  onRun={(task) =>
                    void run(task).then((ok) => {
                      if (ok) setScheduling(null);
                    })
                  }
                />
              );
            })}
          </ul>
        </>
      )}

      <FinishDialog
        classroomId={classroom.id ?? 0}
        lessonNumber={finishing}
        label={`${classroom.classNo}반 ${finishing}차시`}
        busy={busy}
        onClose={() => setFinishing(null)}
        onRun={(task) => void run(task)}
      />
    </>
  );
}

function LessonRow({
  classroomId,
  prepareHref,
  lesson,
  state,
  busy,
  scheduleOpen,
  onToggleSchedule,
  onView,
  onFinish,
  onRun,
}: {
  classroomId: number;
  prepareHref: string;
  lesson: LessonResponseResult;
  state?: LessonResponseClassroomStatus;
  busy: boolean;
  scheduleOpen: boolean;
  onToggleSchedule: () => void;
  onView: () => void;
  onFinish: () => void;
  onRun: (task: () => Promise<unknown>) => void;
}) {
  const number = lesson.lessonNumber ?? 0;
  const status = (state?.status ?? "PLANNED") as LessonStatus;
  const hasQuestion = (lesson.questionCount ?? 0) > 0;
  const scheduled = Boolean(state?.scheduledOpenAt || state?.scheduledFinishAt);

  const scheduleText = [
    state?.scheduledOpenAt ? `${formatSchedule(state.scheduledOpenAt)} 열기` : null,
    state?.scheduledFinishAt ? `${formatSchedule(state.scheduledFinishAt)} 자동 마감` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Panel as="li" size="sm" className="gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <strong className="min-w-14 text-primary-deep">{number}차시</strong>
        <span className="grid min-w-0 flex-1 basis-48 gap-0.5">
          <button
            type="button"
            onClick={onView}
            className="w-fit text-left font-bold hover:underline"
          >
            {lesson.title}
          </button>
          <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
            문제 {lesson.questionCount ?? 0}개
            {scheduleText ? (
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <CalendarClock className="size-3.5" aria-hidden />
                {scheduleText}
              </span>
            ) : null}
          </span>
        </span>
        <Chip tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Chip>

        <span className="flex flex-wrap gap-2">
          {status === "OPEN" ? (
            <LiveLink classroomId={classroomId} lessonNumber={number} className="h-9 px-3" />
          ) : null}
          <AppButton variant="outline" className="h-9 px-3" onClick={onView}>
            차시 보기
          </AppButton>
          {status === "FINISHED" ? null : !hasQuestion ? (
            <TextLink href={prepareHref} size="sm" className="h-9 px-1">
              문제 넣으러 가기
            </TextLink>
          ) : (
            <>
              {scheduled ? (
                <AppButton
                  variant="outline"
                  className="h-9 px-3"
                  disabled={busy}
                  onClick={() => onRun(() => cancelLessonSchedule(classroomId, number))}
                >
                  예약 취소
                </AppButton>
              ) : (
                <AppButton
                  variant="outline"
                  className="h-9 px-3"
                  aria-expanded={scheduleOpen}
                  onClick={onToggleSchedule}
                >
                  {status === "OPEN" ? "자동 마감" : "예약"}
                </AppButton>
              )}
              {status === "OPEN" ? (
                <AppButton
                  variant="outline"
                  className="h-9 px-3"
                  disabled={busy}
                  onClick={() => onRun(() => closeLesson(classroomId, number))}
                >
                  잠시 닫기
                </AppButton>
              ) : (
                <AppButton
                  className="h-9 px-3"
                  disabled={busy}
                  onClick={() => onRun(() => openLesson(classroomId, number))}
                >
                  {status === "CLOSED" ? "다시 열기" : "지금 열기"}
                </AppButton>
              )}
            </>
          )}
        </span>
      </div>

      {scheduleOpen ? (
        <SchedulePicker
          isOpen={status === "OPEN"}
          busy={busy}
          onCancel={onToggleSchedule}
          onSave={(openAt, finishAt) =>
            onRun(() => scheduleLesson(classroomId, number, { openAt, finishAt }))
          }
        />
      ) : null}

      {status === "OPEN" || status === "CLOSED" ? (
        <FinishRow busy={busy} onFinish={onFinish} />
      ) : null}
    </Panel>
  );
}
