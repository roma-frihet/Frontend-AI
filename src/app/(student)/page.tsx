"use client";

// 학생 홈. 역할 선택 화면 없이 `/`가 곧 학생의 홈이다.
//
// 인사말, 수업 참여하기, 지금 열린 문제, 최근 정답 확인만 둔다. 반 목록은 수업 탭에 있다.

import { GreetingCard } from "@/components/student/greeting-card";
import { JoinClassroomCard } from "@/components/student/join-classroom-card";
import { OpenLessonCard } from "@/components/student/open-lesson-card";
import { RecentScoreCard } from "@/components/student/recent-score-card";
import { StudentCard } from "@/components/student/student-card";
import { StudentScreen } from "@/components/student/student-screen";
import { useHomeReports, type ReportsProblem } from "@/components/student/use-home-reports";
import { useStudentReady } from "@/components/student/use-student-ready";
import { LoadError, LoadingState } from "@/components/states";
import { useFindMyClassrooms } from "@/api/generated";

export default function StudentHomePage() {
  const ready = useStudentReady();
  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const reports = useHomeReports(classrooms.data?.data ?? [], classrooms.dataUpdatedAt, ready);

  if (!ready) return null;

  return (
    <StudentScreen tab="home">
      <GreetingCard />
      <JoinClassroomCard />
      {classrooms.isLoadingError ? (
        <StudentCard>
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        </StudentCard>
      ) : (
        <>
          <OpenLessonCard
            lessons={reports.openLessons}
            notice={problemNotice(classrooms.isPending ? "loading" : reports.openProblem)}
          />
          <RecentScoreCard
            score={reports.recentReport?.latestScore}
            openLesson={reports.recentReport?.openLesson}
            notice={problemNotice(classrooms.isPending ? "loading" : reports.recentProblem)}
          />
        </>
      )}
    </StudentScreen>
  );
}

function problemNotice(problem: ReportsProblem) {
  if (!problem) return null;
  if (problem === "loading") return <LoadingState className="st-text-14 text-st-ink-muted" />;
  return <LoadError error={problem.error} onRetry={problem.retry} />;
}
