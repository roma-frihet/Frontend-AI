"use client";

// 학생 반 화면 — 내 학급, 지금 열린 문제, 탭 세 개(차시별 기록, 성적 변화, 틀린 문제).
//
// 같은 차시가 여러 카드에 겹쳐 나오지 않게, 차시는 "차시별 기록" 하나에서만 보이고 열린 문제는 위 카드 하나에서만 푼다.
//
// 주소가 정한 반을 보는 ClassroomReport와, 반이 하나뿐일 때 수업 탭이 바로 보여 주는 ClassroomView로 나뉜다.
// 어느 탭을 보고 있는지는 주소(`?tab=`)에 둔다. 새로고침해도 같은 탭이 열린다.
// 내 반이 아니거나 없는 반이면 서버가 오류를 돌려주므로 그것을 "반을 찾을 수 없어요"로 보여 준다.

import { use, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { LessonRecordsCard } from "@/components/student/lesson-records-card";
import { OpenLessonCard } from "@/components/student/open-lesson-card";
import { LessonResult } from "@/components/student/past-lessons-tab";
import { ScoreChart } from "@/components/student/score-chart";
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

const TABS = ["lessons", "growth", "wrong"] as const;
type ReportTab = (typeof TABS)[number];
const DEFAULT_TAB: ReportTab = "lessons";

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
  const tab: ReportTab = tabParam && TABS.includes(tabParam) ? tabParam : DEFAULT_TAB;
  // 정답과 해설을 펼친 차시. 탭을 옮기면 닫는다.
  const [selectedLesson, setSelectedLesson] = useState<number | null>(null);
  // 탭을 누를 때마다 올려서 탭 안의 펼침이나 더 보기를 처음 상태로 되돌린다.
  const [tabResetKey, setTabResetKey] = useState(0);
  const tabsTopRef = useRef<HTMLDivElement>(null);

  // 탭을 누르면(지금 탭을 다시 눌러도) 그 탭의 처음 화면으로 간다. 탭 위로 내려가 있었으면 탭 바로 아래로 올린다.
  const goToTabStart = () => {
    setSelectedLesson(null);
    setTabResetKey((key) => key + 1);
    const top = tabsTopRef.current;
    const scroller = top?.closest("main");
    if (top && scroller && top.getBoundingClientRect().top < scroller.getBoundingClientRect().top) {
      top.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  };

  // 탭을 옮길 때마다 기록이 쌓이면 뒤로 가기가 탭 사이를 맴돈다. 뒤로 가기는 들어오기 전 화면으로 가야 한다.
  const changeTab = (next: string) => {
    setSelectedLesson(null);
    const params = new URLSearchParams(searchParams.toString());
    if (next === DEFAULT_TAB) params.delete("tab");
    else params.set("tab", next);
    const search = params.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  };

  // 리포트에는 학년도가 없어 내 반 목록에서 찾는다.
  const classrooms = useFindMyClassrooms();
  const membership = classrooms.data?.data.find((item) => item.classroomId === classroomId);

  // id는 음수·0일 수도 있어 양수로 거르지 않는다. 숫자로 읽히지 않을 때만 요청하지 않는다.
  const report = useFindMyReport(classroomId ?? 0, {
    query: { enabled: classroomId != null, retry: false, refetchOnWindowFocus: "always" },
  });
  const lessons = useFindMyLessons(classroomId ?? 0, {
    query: { enabled: classroomId != null, refetchOnWindowFocus: "always" },
  });
  const data = report.data?.data;
  const lessonList = lessons.data?.data;
  const openLesson = data?.openLesson;

  // 저절로 다시 받는 것은 반 목록뿐이다(StudentScreen). 그사이 차시가 열리거나 닫혔으면 이 반의 내용도 받는다.
  const listedAt = classrooms.dataUpdatedAt;
  const lessonChanged =
    data != null &&
    membership != null &&
    report.dataUpdatedAt < listedAt &&
    (membership.openLessonNumber ?? null) !== (openLesson?.lessonNumber ?? null);
  const { refetch: refetchReport } = report;
  const { refetch: refetchLessons } = lessons;
  useEffect(() => {
    if (!lessonChanged) return;
    void refetchReport({ cancelRefetch: false });
    void refetchLessons({ cancelRefetch: false });
  }, [lessonChanged, listedAt, refetchReport, refetchLessons]);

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
        <p className="st-text-12-5 mt-1 text-st-ink-muted">{summary ?? "\u00a0"}</p>
      </StudentCard>

      {openLesson?.lessonNumber != null && openLesson.phase !== "DONE" ? (
        <OpenLessonCard
          lessons={[
            {
              classroomId,
              lessonNumber: openLesson.lessonNumber,
              title: openLesson.title,
              phase: openLesson.phase,
            },
          ]}
        />
      ) : null}

      <div ref={tabsTopRef} aria-hidden className="-mb-4" />
      <StudentTabs value={tab} onValueChange={changeTab}>
        <StudentTabsList>
          <StudentTabsTrigger value="lessons" onClick={goToTabStart}>
            차시별 기록
          </StudentTabsTrigger>
          <StudentTabsTrigger value="growth" onClick={goToTabStart}>
            성적 변화
          </StudentTabsTrigger>
          <StudentTabsTrigger value="wrong" onClick={goToTabStart}>
            틀린 문제
          </StudentTabsTrigger>
        </StudentTabsList>

        <StudentTabsContent value="lessons">
          {selectedLesson != null ? (
            <LessonResult
              classroomId={classroomId}
              lessonNumber={selectedLesson}
              onBack={() => setSelectedLesson(null)}
            />
          ) : (
            <LessonRecordsCard
              key={tabResetKey}
              lessons={lessonList ?? []}
              scores={data?.scores ?? []}
              openLesson={openLesson}
              loading={report.isPending || lessons.isPending}
              onSelect={setSelectedLesson}
            />
          )}
        </StudentTabsContent>

        <StudentTabsContent value="growth">
          <StudentCard>
            <p className="st-text-12-5 mb-2.5 text-st-ink-muted">
              차시별 점수 추이와 반 평균을 함께 비교해요.
            </p>
            {report.isPending ? (
              <LoadingState className="st-text-14 text-st-ink-muted" />
            ) : data?.scores?.length ? (
              <ScoreChart scores={data.scores} />
            ) : (
              <p className="st-text-12-5 text-st-ink-muted">
                두 번 이상 풀면 그래프로 볼 수 있어요.
              </p>
            )}
          </StudentCard>
        </StudentTabsContent>

        <StudentTabsContent value="wrong">
          <WrongQuestionsTab key={tabResetKey} classroomId={classroomId} />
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
