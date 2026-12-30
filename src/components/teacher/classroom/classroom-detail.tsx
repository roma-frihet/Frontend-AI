"use client";

// 반 상세 — 한 반에서 수업을 진행하고(수업 진행), 학생을 보고(학생), 결과를 모아 본다(성적).
//
// 차시와 문제는 같은 학년·과목의 반들이 함께 쓴다. 여기서는 이 반에 열고 닫는 것만 한다.

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import {
  AppTabs,
  AppTabsContent,
  AppTabsList,
  AppTabsPanels,
  AppTabsTrigger,
} from "@/components/app-tabs";
import { BackLink } from "@/components/back-link";
import { ConfirmDelete, losses } from "@/components/teacher/confirm-delete";
import { JoinCodeCard } from "@/components/teacher/join-code-card";
import { TeacherShell } from "@/components/teacher/teacher-shell";
import { useRun } from "@/components/teacher/use-run";
import { LessonDetail } from "@/components/teacher/classroom/lesson-detail";
import { LessonsTab } from "@/components/teacher/classroom/lessons-tab";
import { ScoresTab } from "@/components/teacher/classroom/scores-tab";
import { StudentPanel } from "@/components/teacher/classroom/student-panel";
import { StudentsTab } from "@/components/teacher/classroom/students-tab";
import {
  useClassroomQuery,
  type ClassroomTab,
} from "@/components/teacher/classroom/use-classroom-query";
import { useRefreshOnChange } from "@/components/teacher/use-refresh";
import { useClassroomDetailPrefetch } from "@/components/teacher/use-teacher-prefetch";
import { ErrorText, LoadError, LoadingSkeleton, LoadingState, SkeletonBlock } from "@/components/states";
import { Panel } from "@/components/surface";
import { IconButton, TextLink } from "@/components/text-action";
import { deleteClassroom, useFindClassrooms, useFindLessons } from "@/api/generated";
import { courseLabel } from "@/lib/course-label";
import { isId } from "@/lib/id";

function ClassroomTabList({ onScoresIntent }: { onScoresIntent?: () => void }) {
  return (
    <AppTabsList aria-label="반 관리">
      <AppTabsTrigger value="lessons">수업 진행</AppTabsTrigger>
      <AppTabsTrigger value="students">학생</AppTabsTrigger>
      <AppTabsTrigger value="scores" onPointerEnter={onScoresIntent} onFocus={onScoresIntent}>
        성적
      </AppTabsTrigger>
    </AppTabsList>
  );
}

// 반 목록을 기다리는 동안의 자리. 사이드바, 돌아가기 링크, 탭 줄은 실제 것을 그려 위치를 고정하고
// 제목과 내용만 스켈레톤으로 둔다. 수업 코드와 삭제 버튼 자리도 비워 머리 높이가 변하지 않게 한다.
function ClassroomSkeleton() {
  const { query, go } = useClassroomQuery();

  return (
    <TeacherShell title={null} actions={<SkeletonBlock className="h-14 w-60" />}>
      <BackLink href="/teacher" className="-mt-3 -mb-2">
        학급 관리
      </BackLink>

      <AppTabs
        value={query.tab}
        onValueChange={(tab) => go({ tab: tab as ClassroomTab })}
        className="min-w-0 gap-gap"
      >
        <ClassroomTabList />
        {/* 수업 진행 탭의 안내 한 줄과 차시 줄 */}
        <LoadingSkeleton className="grid gap-gap">
          <SkeletonBlock className="h-5 w-72" />
          {[0, 1].map((i) => (
            <Panel key={i}>
              <SkeletonBlock className="h-10 w-full" />
            </Panel>
          ))}
        </LoadingSkeleton>
      </AppTabs>
    </TeacherShell>
  );
}

export function ClassroomDetail({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId: raw } = use(params);
  const classroomId = Number(raw);
  const router = useRouter();
  const { query, go } = useClassroomQuery();
  // 탭·차시·보기 방식·학생을 옮기면 그 화면을 새로 받는다.
  useRefreshOnChange(`${query.tab}|${query.lesson}|${query.view}|${query.student}`);

  const classrooms = useFindClassrooms();
  const classroom = classrooms.data?.data.find((room) => room.id === classroomId);
  // courseId는 음수·0일 수도 있다(src/lib/id.ts). 양수로 거르면 차시 요청이 아예 나가지 않는다.
  const courseId = classroom?.courseId;

  const lessons = useFindLessons(courseId ?? 0, { query: { enabled: isId(courseId) } });
  const lessonList = lessons.data?.data ?? [];

  // 학생 탭은 들어오면 바로, 성적 탭은 트리거에 올릴 때 미리 받아 처음 눌러도 로딩이 비치지 않게 한다.
  const { prefetchScores } = useClassroomDetailPrefetch(
    classroom ? classroomId : null,
    isId(courseId) ? courseId : null,
    lessons.data?.data,
  );

  const { run, busy, error } = useRun();
  const [deleting, setDeleting] = useState(false);

  if (classrooms.isLoadingError) {
    return (
      <TeacherShell title="반">
        <Panel>
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        </Panel>
      </TeacherShell>
    );
  }

  if (classrooms.isPending) {
    return <ClassroomSkeleton />;
  }

  if (!classroom) {
    return (
      <TeacherShell title="반을 찾을 수 없어요">
        <Panel>
          <p className="text-muted-foreground">
            지워졌거나 다른 선생님의 반이에요. 학급 관리에서 반을 다시 골라 주세요.
          </p>
          <TextLink href="/teacher">
            학급 관리로 가기
          </TextLink>
        </Panel>
      </TeacherShell>
    );
  }

  const name = `${classroom.grade}학년 ${classroom.classNo}반`;
  const course = courseLabel(classroom);
  const lesson = lessonList.find((item) => item.lessonNumber === query.lesson);

  return (
    <TeacherShell
      title={`${name} ${classroom.subjectName}`}
      description={`학생 ${classroom.studentCount ?? 0}명`}
      actions={
        <>
          <JoinCodeCard classroom={classroom} busy={busy} onRun={(task) => void run(task)} />
          <IconButton
            tone="danger"
            size="lg"
            aria-label={`${name} 삭제`}
            disabled={busy}
            onClick={() => setDeleting(true)}
            className="self-center"
          >
            <Trash2 className="size-4.5" aria-hidden />
          </IconButton>
        </>
      }
    >
      <BackLink href="/teacher" className="-mt-3 -mb-2">
        학급 관리
      </BackLink>

      <ErrorText error={error} />

      <AppTabs
        value={query.tab}
        onValueChange={(tab) => go({ tab: tab as ClassroomTab })}
        className="min-w-0 gap-gap"
      >
        <ClassroomTabList onScoresIntent={prefetchScores} />

        <AppTabsPanels tab={query.tab}>
          <AppTabsContent value="lessons" className="grid gap-gap">
            {lessons.isLoadingError ? (
              <Panel>
                <LoadError error={lessons.error} onRetry={() => void lessons.refetch()} />
              </Panel>
            ) : !isId(courseId) ? (
              <p role="alert" className="text-sm font-medium text-destructive">
                차시를 불러오지 못했어요. 새로고침해 주세요.
              </p>
            ) : lessons.isPending ? (
              <LoadingState />
            ) : lesson ? (
              <LessonDetail
                classroom={classroom}
                lesson={lesson}
                view={query.view}
                student={query.student}
                onView={(view, student) =>
                  go({ tab: "lessons", lesson: lesson.lessonNumber, view, student })
                }
                onBack={() => go({ tab: "lessons" })}
              />
            ) : (
              <LessonsTab
                classroom={classroom}
                lessons={lessonList}
                onView={(lessonNumber) => go({ tab: "lessons", lesson: lessonNumber })}
              />
            )}
          </AppTabsContent>

          <AppTabsContent value="students" className="grid gap-gap">
            {query.student != null ? (
              <StudentPanel
                classroom={classroom}
                membershipId={query.student}
                lessons={lessonList}
                lessonNumber={query.lesson}
                onLesson={(lessonNumber) =>
                  go({ tab: "students", student: query.student, lesson: lessonNumber })
                }
                onBack={() => go({ tab: "students" })}
              />
            ) : (
              <StudentsTab
                classroom={classroom}
                onOpen={(membershipId) => go({ tab: "students", student: membershipId })}
              />
            )}
          </AppTabsContent>

          <AppTabsContent value="scores" className="grid gap-gap">
            <ScoresTab
              classroom={classroom}
              courseLabel={course}
              lessons={lessonList}
              onStudents={(lessonNumber) =>
                go({ tab: "lessons", lesson: lessonNumber, view: "students" })
              }
            />
          </AppTabsContent>
        </AppTabsPanels>
      </AppTabs>

      <ConfirmDelete
        open={deleting}
        onOpenChange={() => setDeleting(false)}
        title={`${name}을 지울까요?`}
        losses={losses({ count: classroom.studentCount ?? 0, label: "학생", unit: "명" })}
        busy={busy}
        onConfirm={() => {
          setDeleting(false);
          // 지운 반의 화면을 다시 부르면 404가 난다. 낡았다고만 표시하고 학급 관리로 간다.
          void run(() => deleteClassroom(classroomId), { refetch: "none" }).then((ok) => {
            if (ok) router.push("/teacher");
          });
        }}
      />
    </TeacherShell>
  );
}
