"use client";

// 학생 홈. 역할 선택 화면 없이 `/`가 곧 학생의 홈이다.
//
// 학생이 앱을 여는 가장 큰 이유인 "지금 열린 문제"를 인사 바로 아래에 둔다.
// 새로 공개된 결과는 확인하기 전까지만 보인다. 반이 있으면 수업 참여는 맨 위의 얇은 카드 한 줄이고, 누르면 가운데에 코드 입력 창이 뜬다.
// 반이 하나도 없으면 할 일이 수업 참여뿐이라 그 카드만 크게 둔다. 반 목록은 수업 탭에 있다.

import { GreetingCard } from "@/components/student/greeting-card";
import { JoinClassroomCard } from "@/components/student/join-classroom-card";
import { JoinClassroomDialog } from "@/components/student/join-classroom-dialog";
import { NewResultCard } from "@/components/student/new-result-card";
import { OpenLessonCard } from "@/components/student/open-lesson-card";
import { isScoreHidden } from "@/components/student/score-label";
import { StudentCard } from "@/components/student/student-card";
import { StudentScreen } from "@/components/student/student-screen";
import { useHomeReports, type ReportsProblem } from "@/components/student/use-home-reports";
import { resultKey, useSeenResults } from "@/components/student/use-seen-results";
import { useStudentReady } from "@/components/student/use-student-ready";
import { LoadError, LoadingState } from "@/components/states";
import { useFindMyClassrooms, useFindMyStudentProfile } from "@/api/generated";

export default function StudentHomePage() {
  const ready = useStudentReady();
  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const memberships = classrooms.data?.data ?? [];
  const reports = useHomeReports(memberships, classrooms.dataUpdatedAt, ready);

  const profile = useFindMyStudentProfile({ query: { enabled: ready } }).data?.data.profile;
  const owner = profile ? `${profile.schoolId}-${profile.studentNumber}` : undefined;
  const { seen, markSeen } = useSeenResults(owner);

  if (!ready) return null;

  const noClassroom = classrooms.isSuccess && memberships.length === 0;
  const newResult = pickNewResult(reports, seen);

  return (
    <StudentScreen tab="home">
      {/* 반 목록을 못 받았을 때도 참여는 할 수 있어야 한다. */}
      {memberships.length > 0 || classrooms.isLoadingError ? <JoinClassroomDialog /> : null}
      <GreetingCard />
      {classrooms.isLoadingError ? (
        <StudentCard>
          <LoadError error={classrooms.error} onRetry={() => void classrooms.refetch()} />
        </StudentCard>
      ) : noClassroom ? (
        <JoinClassroomCard />
      ) : (
        <>
          <OpenLessonCard
            lessons={reports.openLessons}
            notice={problemNotice(classrooms.isPending ? "loading" : reports.openProblem)}
          />
          {newResult ? (
            <NewResultCard
              classroomId={newResult.classroomId}
              classroomLabel={memberships.length > 1 ? newResult.label : undefined}
              score={newResult.score}
              onSeen={() => markSeen(newResult.allKeys)}
            />
          ) : null}
        </>
      )}
    </StudentScreen>
  );
}

/**
 * 공개됐고 아직 확인하지 않은 결과. 반마다 공개된 마지막 차시만 보고, 서버 순서로 첫 것을 띄운다.
 * 닫으면 지금 후보를 모두 확인한 것으로 적는다. 반이 여럿이라고 카드를 여러 번 닫게 하지 않는다.
 * 확인 기록을 읽기 전에는 띄우지 않는다.
 */
function pickNewResult(reports: ReturnType<typeof useHomeReports>, seen: Set<string> | null) {
  if (!seen) return null;
  const candidates = reports.latestReports.flatMap(({ membership, data }) => {
    const score = data.scores?.findLast(
      (item) => !isScoreHidden(item) && item.lessonNumber != null,
    );
    if (!score || score.lessonNumber == null || membership.classroomId == null) return [];
    return [
      {
        key: resultKey(membership.classroomId, score.lessonNumber),
        score,
        classroomId: membership.classroomId,
        label: `${membership.grade}학년 ${membership.subjectName} ${membership.classNo}반`,
      },
    ];
  });
  const unseen = candidates.filter((item) => !seen.has(item.key));
  if (unseen.length === 0) return null;
  return { ...unseen[0], allKeys: unseen.map((item) => item.key) };
}

function problemNotice(problem: ReportsProblem) {
  if (!problem) return null;
  if (problem === "loading") return <LoadingState className="st-text-14 text-st-ink-muted" />;
  return <LoadError error={problem.error} onRetry={problem.retry} />;
}
