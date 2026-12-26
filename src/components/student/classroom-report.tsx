"use client";

// 학생 반 화면 — 내 학급, 차시별 기록, 탭 네 개.
//
// 주소가 정한 반을 보는 ClassroomReport와, 반이 하나뿐일 때 수업 탭이 바로 보여 주는 ClassroomView로 나뉜다.
// 어느 탭을 보고 있는지는 주소(`?tab=`)에 둔다. 새로고침해도 같은 탭이 열린다.
// 내 반이 아니거나 없는 반이면 서버가 오류를 돌려주므로 그것을 "반을 찾을 수 없어요"로 보여 준다.

import { use } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { LessonRecordsCard } from "@/components/student/lesson-records-card";
import { OpenLessonCard } from "@/components/student/open-lesson-card";
import { PastLessonsTab } from "@/components/student/past-lessons-tab";
import { RecentScoreCard } from "@/components/student/recent-score-card";
import { ScoreChart } from "@/components/student/score-chart";
import { ScoreTable } from "@/components/student/score-table";
import { StudentCard, StudentCardTitle } from "@/components/student/student-card";
import { StudentChip } from "@/components/student/student-chip";
import { StudentScreen } from "@/components/student/student-screen";
import {
  StudentTabs,
  StudentTabsContent,
  StudentTabsList,
  StudentTabsTrigger,
} from "@/components/student/student-tabs";
import { useStudentReady } from "@/components/student/use-student-ready";
import { WrongQuestionsTab } from "@/components/student/wrong-questions-tab";
import { LoadError, LoadingState } from "@/components/states";
import { TextLink } from "@/components/text-action";
import { useFindMyClassrooms, useFindMyLessons, useFindMyReport } from "@/api/generated";
import type { StudentReportResponseResult } from "@/api/generated/model";
import { ApiError } from "@/lib/api-fetcher";
import { schoolYearLabel } from "@/lib/course-label";
import { toId } from "@/lib/id";

const TABS = ["report", "scores", "past", "wrong"] as const;
type ReportTab = (typeof TABS)[number];

// 서버는 내 반이 아니거나 없는 반을 404나 403으로 돌려준다. 그 밖의 오류는 일시적일 수 있어 다시 불러오게 한다.
const isMissingClassroom = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 403);

export function ClassroomReport({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId } = use(params);
  const ready = useStudentReady();

  if (!ready) return null;

  return (
    <StudentScreen tab="class">
      <ClassroomView classroomId={toId(classroomId)} />
    </StudentScreen>
  );
}

/** 한 반의 내용. 로그인을 확인한 뒤 StudentScreen 안에서 그린다. */
export function ClassroomView({ classroomId }: { classroomId: number | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get("tab") as ReportTab | null;
  const tab: ReportTab = tabParam && TABS.includes(tabParam) ? tabParam : "report";

  // 탭을 옮길 때마다 기록이 쌓이면 뒤로 가기가 탭 사이를 맴돈다. 뒤로 가기는 들어오기 전 화면으로 가야 한다.
  const changeTab = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "report") params.delete("tab");
    else params.set("tab", next);
    const search = params.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  };

  // 리포트에는 학년도가 없어 내 반 목록에서 찾는다.
  const classrooms = useFindMyClassrooms();
  const membership = classrooms.data?.data.find((item) => item.classroomId === classroomId);

  // id는 음수·0일 수도 있어 양수로 거르지 않는다. 숫자로 읽히지 않을 때만 요청하지 않는다.
  const report = useFindMyReport(classroomId ?? 0, {
    query: { enabled: classroomId != null, retry: false },
  });
  const lessons = useFindMyLessons(classroomId ?? 0, {
    query: { enabled: classroomId != null },
  });
  const data = report.data?.data;
  const lessonList = lessons.data?.data;
  const openLesson = data?.openLesson;

  if (classroomId == null || (report.isError && isMissingClassroom(report.error))) {
    return (
      <StudentCard className="grid gap-1">
        <StudentCardTitle as="h1">반을 찾을 수 없어요</StudentCardTitle>
        <p className="st-text-14 text-st-ink-muted">
          내 반이 아니거나 지워진 반이에요. 수업 탭에서 반을 다시 골라 주세요.
        </p>
        <TextLink href="/classrooms" className="st-text-14">
          수업 탭으로 가기
        </TextLink>
      </StudentCard>
    );
  }

  if (report.isLoadingError) {
    return (
      <StudentCard>
        <h1 className="sr-only">내 수업</h1>
        <LoadError error={report.error} onRetry={() => void report.refetch()} />
      </StudentCard>
    );
  }

  // 리포트와 목록이 둘 다 와야 제목을 그린다. 목록이 늦게 와서 제목이 바뀌는 깜빡임을 막는다.
  const title =
    data && !classrooms.isPending
      ? `${membership?.schoolYear != null ? `${schoolYearLabel(membership.schoolYear)} ` : ""}${data.grade}학년 ${data.subjectName} ${data.classNo}반`
      : null;
  const summary = data && !lessons.isPending ? classSummary(data, lessonList) : null;

  return (
    <>
      <StudentCard pad="lg">
        <div className="flex items-center justify-between">
          <div>
            <StudentChip tone="sprout">내 학급</StudentChip>
            <h1 className="st-text-18 mt-1 font-extrabold text-st-ink">
              {title ?? (
                // 받기 전에도 한 줄 높이를 잡아 아래 카드가 밀리지 않게 한다.
                <>
                  <span className="sr-only">내 수업</span>
                  {"\u00a0"}
                </>
              )}
            </h1>
          </div>
          <span className="text-2xl" aria-hidden>
            📘
          </span>
        </div>
        <p className="st-text-12-5 mt-1 text-st-ink-muted">{summary ?? "\u00a0"}</p>
      </StudentCard>

      <LessonRecordsCard
        classroomId={classroomId}
        lessons={lessonList ?? []}
        scores={data?.scores ?? []}
        openLesson={openLesson}
        loading={report.isPending || lessons.isPending}
      />

      <StudentTabs value={tab} onValueChange={changeTab}>
        <StudentTabsList>
          <StudentTabsTrigger value="report">학습 리포트</StudentTabsTrigger>
          <StudentTabsTrigger value="scores">차시별 기록</StudentTabsTrigger>
          <StudentTabsTrigger value="past">지난 차시</StudentTabsTrigger>
          <StudentTabsTrigger value="wrong">틀린 문제</StudentTabsTrigger>
        </StudentTabsList>

        <StudentTabsContent value="report">
          {data ? (
            <ReportTabCards classroomId={classroomId} report={data} />
          ) : (
            <StudentCard>
              <LoadingState className="st-text-14 text-st-ink-muted" />
            </StudentCard>
          )}
        </StudentTabsContent>

        <StudentTabsContent value="scores">
          <StudentCard>
            <StudentCardTitle className="mb-1">내 정답과 반 평균</StudentCardTitle>
            {report.isPending ? (
              <LoadingState className="st-text-14 text-st-ink-muted" />
            ) : data?.scores?.length ? (
              <ScoreTable scores={data.scores} openLesson={openLesson} />
            ) : (
              <p className="st-text-12-5 text-st-ink-muted">
                문제를 풀면 차시마다 기록이 여기에 쌓여요.
              </p>
            )}
          </StudentCard>
        </StudentTabsContent>

        <StudentTabsContent value="past">
          <PastLessonsTab classroomId={classroomId} />
        </StudentTabsContent>

        <StudentTabsContent value="wrong">
          <WrongQuestionsTab classroomId={classroomId} />
        </StudentTabsContent>
      </StudentTabs>
    </>
  );
}

/** "총 6차시 중 5차시 완료 · 평균 정답률 68%". 모르는 부분은 뺀다. */
function classSummary(
  report: StudentReportResponseResult,
  lessons?: { lessonNumber?: number; status?: string }[],
) {
  const { totalCorrectCount = 0, totalQuestionCount = 0, scores = [] } = report;
  // 닫았지만 마감하지 않은 차시는 차시 목록에 없고 점수 기록에만 있다.
  const total = new Set([...(lessons ?? []), ...scores].map((item) => item.lessonNumber)).size;
  const finished = lessons?.filter((lesson) => lesson.status === "FINISHED").length;

  return [
    lessons ? `총 ${total}차시 중 ${finished}차시 완료` : null,
    totalQuestionCount
      ? `평균 정답률 ${Math.round((totalCorrectCount / totalQuestionCount) * 100)}%`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function ReportTabCards({
  classroomId,
  report,
}: {
  classroomId: number;
  report: StudentReportResponseResult;
}) {
  const { openLesson, latestScore, scores, recentWrongQuestions } = report;

  return (
    <>
      <OpenLessonCard
        lessons={
          openLesson?.lessonNumber != null
            ? [
                {
                  classroomId,
                  lessonNumber: openLesson.lessonNumber,
                  title: openLesson.title,
                  phase: openLesson.phase,
                },
              ]
            : []
        }
      />

      <RecentScoreCard score={latestScore} openLesson={openLesson} />

      <StudentCard>
        <StudentCardTitle>나의 변화</StudentCardTitle>
        <p className="st-text-12-5 mt-0.5 mb-2.5 text-st-ink-muted">
          차시별 점수 추이와 반 평균을 함께 비교해요.
        </p>
        {scores?.length ? (
          <ScoreChart scores={scores} />
        ) : (
          <p className="st-text-12-5 text-st-ink-muted">두 번 이상 풀면 그래프로 볼 수 있어요.</p>
        )}
      </StudentCard>

      <StudentCard>
        <StudentCardTitle>최근 틀린 문제</StudentCardTitle>
        {recentWrongQuestions?.length ? (
          <ol className="divide-y divide-st-divider">
            {recentWrongQuestions.map((wrong) => (
              <li
                key={`${wrong.lessonNumber}-${wrong.questionIndex}`}
                className="grid gap-0.5 py-2.5 last:pb-0"
              >
                <span className="st-text-12-5 text-st-ink-muted">{wrong.lessonNumber}차시</span>
                <span className="st-text-14 font-semibold text-st-ink">{wrong.content}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="st-text-12-5 mt-0.5 text-st-ink-muted">
            수업이 끝나면 틀린 문제를 여기에서 다시 볼 수 있어요.
          </p>
        )}
      </StudentCard>
    </>
  );
}
