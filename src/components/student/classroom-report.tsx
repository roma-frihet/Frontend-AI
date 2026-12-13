"use client";

// 학생 반 화면 — 한 반의 학습 리포트와 탭 네 개.
//
// 어느 탭을 보고 있는지는 주소(`?tab=`)에 둔다. 새로고침해도 같은 탭이 열린다.
// 내 반이 아니거나 없는 반이면 서버가 오류를 돌려주므로 그것을 "반을 찾을 수 없어요"로 보여 준다.

import { use, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  FileText,
  KeyRound,
  Target,
  TrendingUp,
} from "lucide-react";

import { AppButton } from "@/components/app-button";
import {
  AppTabs,
  AppTabsContent,
  AppTabsList,
  AppTabsTrigger,
} from "@/components/app-tabs";
import { BackLink } from "@/components/back-link";
import { StudentHeader } from "@/components/student/student-header";
import { PastLessonsTab } from "@/components/student/past-lessons-tab";
import { ScoreChart } from "@/components/student/score-chart";
import { HIDDEN_SCORE_LABEL, isPendingOpenLesson, isScoreHidden } from "@/components/student/score-label";
import { ScoreTable } from "@/components/student/score-table";
import { useClassroomTabPrefetch } from "@/components/student/use-classroom-prefetch";
import { StatCard } from "@/components/student/stat-card";
import { WrongQuestionsTab } from "@/components/student/wrong-questions-tab";
import { LoadError, LoadingSkeleton, SkeletonBlock } from "@/components/states";
import { Panel } from "@/components/surface";
import { TextLink } from "@/components/text-action";
import { useFindMyClassrooms, useFindMyReport } from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { schoolYearLabel } from "@/lib/course-label";
import { toId } from "@/lib/id";
import { getSupabaseClient } from "@/lib/supabase/client";

const TABS = ["report", "scores", "past", "wrong"] as const;
type ReportTab = (typeof TABS)[number];

// 서버는 내 반이 아니거나 없는 반을 404나 403으로 돌려준다. 그 밖의 오류는 일시적일 수 있어 다시 불러오게 한다.
const isMissingClassroom = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 403);

// 리포트 탭의 최종 모양(위 카드 셋, 아래 추이와 최근 기록)과 같은 구조로 자리를 잡는다.
function ReportSkeleton() {
  const statCard = (
    <Panel className="min-h-45 content-start gap-3">
      <SkeletonBlock className="h-6 w-32" />
      <SkeletonBlock className="h-9 w-24" />
      <SkeletonBlock className="h-2.5 w-full rounded-full" />
    </Panel>
  );

  return (
    <LoadingSkeleton className="grid gap-gap">
      <div className="grid gap-gap md:grid-cols-3">
        {statCard}
        {statCard}
        {statCard}
      </div>
      <div className="grid gap-gap lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
        <Panel>
          <SkeletonBlock className="h-6 w-32" />
          <SkeletonBlock className="h-48 w-full" />
        </Panel>
        <div className="grid gap-gap">
          <Panel>
            <SkeletonBlock className="h-7 w-28" />
            <SkeletonBlock className="h-9 w-full" />
          </Panel>
          <Panel>
            <SkeletonBlock className="h-7 w-36" />
            <SkeletonBlock className="h-9 w-full" />
          </Panel>
        </div>
      </div>
    </LoadingSkeleton>
  );
}

export function ClassroomReport({ params }: { params: Promise<{ classroomId: string }> }) {
  const { classroomId: raw } = use(params);
  const classroomId = toId(raw);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [ready, setReady] = useState(false);

  // 로그인하지 않았으면 볼 것이 없다.
  useEffect(() => {
    const check = async () => {
      const { data } = await getSupabaseClient().auth.getSession();
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setReady(true);
    };

    void check();
  }, [router]);

  const tabParam = searchParams.get("tab") as ReportTab | null;
  const tab: ReportTab = tabParam && TABS.includes(tabParam) ? tabParam : "report";

  // 탭을 옮길 때마다 기록이 쌓이면 뒤로 가기가 탭 사이를 맴돈다. 뒤로 가기는 홈으로 가야 한다.
  const changeTab = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "report") params.delete("tab");
    else params.set("tab", next);
    const search = params.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  };

  // 리포트에는 학년도가 없어 내 반 목록에서 찾는다.
  const classrooms = useFindMyClassrooms({ query: { enabled: ready } });
  const membership = classrooms.data?.data.find((item) => item.classroomId === classroomId);

  // id는 음수·0일 수도 있어 양수로 거르지 않는다. 숫자로 읽히지 않을 때만 요청하지 않는다.
  const report = useFindMyReport(classroomId ?? 0, {
    query: { enabled: ready && classroomId != null, retry: false },
  });
  const data = report.data?.data;

  // 리포트가 먼저 와야 첫 화면이 빨라지므로 그 뒤에 다른 탭 데이터를 받는다.
  useClassroomTabPrefetch(classroomId, report.isSuccess);

  const latest = data?.latestScore;
  const openLesson = data?.openLesson;
  const questionCount = latest?.questionCount ?? 0;
  const latestHidden = isScoreHidden(latest);
  const latestPending = isPendingOpenLesson(latest, openLesson);

  // 최근 차시는 많이 보여 줄 필요가 없다. 전체는 "차시별 기록" 탭에 있다.
  const recentScores = [...(data?.scores ?? [])].reverse().slice(0, 5);

  if (!ready) return null;

  const missing = classroomId == null || (report.isError && isMissingClassroom(report.error));

  // 리포트와 목록이 둘 다 와야 제목을 그린다. 목록이 늦게 와서 제목이 바뀌는 깜빡임을 막는다.
  const title =
    data && !classrooms.isPending
      ? `${membership?.schoolYear != null ? `${schoolYearLabel(membership.schoolYear)} ` : ""}${data.grade}학년 ${data.subjectName} ${data.classNo}반`
      : null;

  return (
    <div className="flex flex-1 flex-col">
      <StudentHeader />

      <main className="mx-auto grid w-full max-w-(--container-page) gap-gap px-4 py-6">
        <BackLink href="/" className="-mt-3 -mb-2 justify-self-start">
          홈
        </BackLink>

        {missing ? (
          <Panel>
            <h1 className="text-lg font-bold">반을 찾을 수 없어요</h1>
            <p className="text-muted-foreground">
              내 반이 아니거나 지워진 반이에요. 홈에서 반을 다시 골라 주세요.
            </p>
            <TextLink href="/">홈으로 가기</TextLink>
          </Panel>
        ) : report.isError ? (
          <Panel>
            <LoadError error={report.error} onRetry={() => void report.refetch()} />
          </Panel>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              {title ? (
                <h1 className="min-h-8 text-2xl font-extrabold">{title}</h1>
              ) : (
                // 제목 줄(text-2xl의 줄 높이 h-8)을 그대로 비워 두어 제목이 와도 아래가 밀리지 않는다.
                <SkeletonBlock className="h-8 w-48" />
              )}
            </div>

            <AppTabs value={tab} onValueChange={changeTab} className="min-w-0 gap-gap">
              <AppTabsList>
                <AppTabsTrigger value="report">
                  <Target className="size-4.5" aria-hidden />
                  학습 리포트
                </AppTabsTrigger>
                <AppTabsTrigger value="scores">
                  <TrendingUp className="size-4.5" aria-hidden />
                  차시별 기록
                </AppTabsTrigger>
                <AppTabsTrigger value="past">
                  <BookOpen className="size-4.5" aria-hidden />
                  지난 차시
                </AppTabsTrigger>
                <AppTabsTrigger value="wrong">
                  <FileText className="size-4.5" aria-hidden />
                  틀린 문제
                </AppTabsTrigger>
              </AppTabsList>

              <AppTabsContent value="report" className="grid gap-gap">
                {report.isPending ? (
                  <ReportSkeleton />
                ) : (
                  <>
                  <div className="grid gap-gap md:grid-cols-3">
                    <StatCard
                      icon={<Target className="size-5.5" aria-hidden />}
                      title="최근 차시 정답"
                      value={
                        latestPending
                          ? "–"
                          : latestHidden
                            ? HIDDEN_SCORE_LABEL
                            : latest?.correctCount == null
                              ? "–"
                              : String(latest.correctCount)
                      }
                      unit={
                        latestHidden
                          ? undefined
                          : questionCount
                            ? `/ ${questionCount}문제`
                            : "아직 기록이 없어요"
                      }
                      ratio={
                        !latestHidden && latest?.correctCount != null && questionCount
                          ? latest.correctCount / questionCount
                          : null
                      }
                    />
                    <StatCard
                      icon={<BarChart3 className="size-5.5" aria-hidden />}
                      title="반 평균 정답"
                      tone="compare"
                      value={
                        latestPending
                          ? "–"
                          : latestHidden
                            ? HIDDEN_SCORE_LABEL
                            : latest?.classAverageCorrect == null
                              ? "–"
                              : latest.classAverageCorrect.toFixed(1)
                      }
                      unit={
                        !latestHidden && questionCount
                          ? `/ ${questionCount}문제`
                          : undefined
                      }
                      ratio={
                        !latestHidden && latest?.classAverageCorrect != null && questionCount
                          ? latest.classAverageCorrect / questionCount
                          : null
                      }
                    />

                    <Panel className="content-between gap-3">
                      <div className="flex items-center gap-2.5 font-bold">
                        <KeyRound
                          className="size-5.5 text-primary"
                          aria-hidden
                        />
                        <span>지금 열린 문제</span>
                      </div>
                      {openLesson ? (
                        <>
                          <div className="grid gap-0.5">
                            <p className="font-bold text-primary-deep">
                              {openLesson.lessonNumber}차시
                            </p>
                            <p className="text-muted-foreground">
                              {openLesson.title}
                            </p>
                          </div>
                          {openLesson.phase === "DONE" ? (
                            <p className="text-muted-foreground">
                              다 풀었어요.
                            </p>
                          ) : (
                            <AppButton
                              block
                              onClick={() =>
                                router.push(
                                  `/lessons/${classroomId}/${openLesson.lessonNumber}`,
                                )
                              }
                            >
                              {openLesson.phase === "IN_QUESTION" ? "이어서 풀기" : "문제 풀기"}
                            </AppButton>
                          )}
                        </>
                      ) : (
                        <p className="text-muted-foreground">
                          지금은 풀 문제가 없어요. 선생님이 열어 주면 여기에
                          보여요.
                        </p>
                      )}
                    </Panel>
                  </div>

                {/* 목업의 grid-main — 왼쪽은 추이, 오른쪽은 최근 기록 */}
                <div className="grid gap-gap lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
                  <Panel>
                    <div className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <TrendingUp className="size-5 text-primary" aria-hidden />
                        <h2 className="text-lg font-bold">나의 변화</h2>
                      </div>
                      <p className="text-muted-foreground">
                        차시별 점수 추이와 반 평균을 함께 비교해요.
                      </p>
                    </div>
                    {data?.scores?.length ? (
                      <ScoreChart scores={data.scores} />
                    ) : (
                      <p className="text-muted-foreground">
                        두 번 이상 풀면 그래프로 볼 수 있어요.
                      </p>
                    )}
                  </Panel>

                  <div className="grid gap-gap">
                    <Panel>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <CalendarDays
                          className="size-5 text-accent-deep"
                          aria-hidden
                        />
                        <h2 className="text-lg font-bold">최근 차시</h2>
                      </div>
                      {recentScores.length ? (
                        <ol className="m-0 grid list-none gap-2 p-0">
                          {recentScores.map((score) => (
                            <li
                              key={score.lessonNumber}
                              className="flex items-center justify-between gap-3"
                            >
                              <span className="font-medium">
                                {score.lessonNumber}차시
                              </span>
                              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-sm font-bold text-primary-deep tabular-nums">
                                {isPendingOpenLesson(score, openLesson)
                                  ? "풀 차례"
                                  : isScoreHidden(score)
                                    ? HIDDEN_SCORE_LABEL
                                    : score.correctCount != null
                                      ? `${score.correctCount} / ${score.questionCount}`
                                      : score.lessonNumber === openLesson?.lessonNumber
                                        ? "풀 차례"
                                        : "응답 안 함"}
                              </span>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-muted-foreground">
                          푼 차시가 여기에 쌓여요.
                        </p>
                      )}
                    </Panel>

                    <Panel>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <FileText className="size-5 text-destructive" aria-hidden />
                        <h2 className="text-lg font-bold">최근 틀린 문제</h2>
                      </div>
                      {data?.recentWrongQuestions?.length ? (
                        <ol className="m-0 grid list-none gap-2.5 p-0">
                          {data.recentWrongQuestions.map((wrong) => (
                            <li
                              key={`${wrong.lessonNumber}-${wrong.questionIndex}`}
                              className="grid gap-0.5"
                            >
                              <span className="text-sm text-muted-foreground">
                                {wrong.lessonNumber}차시
                              </span>
                              <span className="font-medium">{wrong.content}</span>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-muted-foreground">
                          수업이 끝나면 틀린 문제를 여기에서 다시 볼 수 있어요.
                        </p>
                      )}
                    </Panel>
                  </div>
                </div>
                  </>
                )}
              </AppTabsContent>

              <AppTabsContent value="scores">
                <Panel>
                  <h2 className="text-lg font-bold">차시별 기록</h2>
                  {report.isPending ? (
                    <LoadingSkeleton className="grid gap-2">
                      <SkeletonBlock className="h-9 w-full" />
                      <SkeletonBlock className="h-10 w-full" />
                      <SkeletonBlock className="h-10 w-full" />
                      <SkeletonBlock className="h-10 w-full" />
                    </LoadingSkeleton>
                  ) : data?.scores?.length ? (
                    <ScoreTable scores={data.scores} openLesson={openLesson} />
                  ) : (
                    <p className="text-muted-foreground">
                      문제를 풀면 차시마다 기록이 여기에 쌓여요.
                    </p>
                  )}
                </Panel>
              </AppTabsContent>

              <AppTabsContent value="past">
                {classroomId != null ? <PastLessonsTab classroomId={classroomId} /> : null}
              </AppTabsContent>

              <AppTabsContent value="wrong">
                {classroomId != null ? <WrongQuestionsTab classroomId={classroomId} /> : null}
              </AppTabsContent>
            </AppTabs>
          </>
        )}
      </main>
    </div>
  );
}
