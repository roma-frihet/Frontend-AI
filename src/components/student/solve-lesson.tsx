"use client";

// 문제 풀기. 한 문제씩, 되돌아갈 수 없다.
//
//   시작 → (답 고르기, 수시로 임시 저장) → 제출 → 바로 정답·해설 → 다음 문제 시작
//
// 규칙이 빡빡한 곳이라 서버가 기준이다.
// - 시작하기 전에는 문제 본문이 내려오지 않는다. 미리 보고 준비하면 타이머가 의미가 없다.
// - 남은 시간은 current.remainingMillis로 온다. 기기 시계를 믿지 않는다.
// - 같은 문제를 다시 시작해도 시간이 늘어나지 않으므로 새로고침해도 안전하다.
// - 시간을 넘기면 임시 저장해 둔 답으로 채점된다. 그래서 답을 고를 때마다 저장을 보낸다.
// - 화면 복원은 GET .../attempt 하나로 된다. phase가 지금 어디인지 알려 준다.

import { use, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { AppInput } from "@/components/app-field";
import { AnswerResult } from "@/components/student/answer-result";
import { LeaveQuizDialog } from "@/components/student/leave-quiz-dialog";
import { PhotoZoom } from "@/components/student/photo-zoom";
import { QuestionTimer } from "@/components/student/question-timer";
import { QuizActionBar, QuizSheet } from "@/components/student/quiz-sheet";
import { StudentButton } from "@/components/student/student-button";
import { useStudentReady } from "@/components/student/use-student-ready";
import { QuestionImage, useImageRefresh } from "@/components/question-image";
import { ErrorText, LoadingState } from "@/components/states";
import {
  getFindMyAttemptQueryKey,
  getFindMyClassroomsQueryKey,
  getFindMyReportQueryKey,
  saveAttemptDraft,
  startAttemptQuestion,
  submitAttemptAnswer,
  useFindMyAttempt,
} from "@/api/generated";
import { ApiError, isTemporaryError } from "@/lib/api-fetcher";
import { useBackGuard } from "@/lib/use-back-guard";
import { useOnAccountChange } from "@/lib/use-session";
import { cn } from "cn";

const DRAFT_DEBOUNCE_MS = 400;

export function SolveLesson({
  params,
}: {
  params: Promise<{ classroomId: string; lessonNumber: string }>;
}) {
  const { classroomId, lessonNumber } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const roomId = Number(classroomId);
  const lesson = Number(lessonNumber);

  const ready = useStudentReady();
  const attempt = useFindMyAttempt(roomId, lesson, { query: { enabled: ready } });
  const state = attempt.data?.data;
  const refreshImage = useImageRefresh(attempt.refetch);

  const [optionId, setOptionId] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 나갈지 묻고 있는 문제. 묻는 동안 시간이 끝나 문제가 넘어가면 창도 함께 닫힌다.
  const [leavingFrom, setLeavingFrom] = useState<number | null>(null);
  // 사진을 크게 보고 있는 문제. 문제가 넘어가면 사진도 함께 닫힌다.
  const [zoomedFrom, setZoomedFrom] = useState<number | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [zoomTimer, setZoomTimer] = useState<HTMLElement | null>(null);
  // 창을 띄운 채 떠나면 이 화면은 숨은 채 상태가 남는다. 다시 들어왔을 때 창이 떠 있지 않게 닫아 둔다.
  useLayoutEffect(
    () => () => {
      setLeavingFrom(null);
      setZoomedFrom(null);
    },
    [],
  );

  const current = state?.current;
  const question = current?.question;
  const questionIndex = current?.questionIndex;

  // 문제가 바뀌면 서버에 저장돼 있던 임시 답으로 화면을 맞춘다(새로고침 복원).
  // 떠난 화면은 숨은 채 상태가 남는다. 다른 학생이 로그인하면 캐시가 비워져 문제가 없는 때를 거치므로,
  // 그때 앞 학생의 답을 지운다. 같은 학생이 나갔다 오면 캐시가 남아 고른 답이 그대로 있다.
  const restoredFor = useRef<number | null>(null);
  useEffect(() => {
    const index = questionIndex ?? null;
    if (restoredFor.current === index) return;

    restoredFor.current = index;
    setOptionId(current?.draftOptionId ?? null);
    setText(current?.draftText ?? "");
    setError(null);
  }, [questionIndex, current?.draftOptionId, current?.draftText]);

  // 홈과 반 화면이 푼 뒤에도 "문제 풀기"라고 하지 않게 한다. 다 풀면 미리 다시 받아 두고,
  // 도중에 나가면 돌아간 화면이 다시 받게 한다. 뒤로 가기로 나가는 경우까지 정리 함수가 맡는다.
  const done = state?.phase === "DONE";
  const refreshScreens = useCallback(
    (refetchType: "active" | "all") => {
      for (const queryKey of [getFindMyReportQueryKey(roomId), getFindMyClassroomsQueryKey()]) {
        void queryClient.invalidateQueries({ queryKey, refetchType });
      }
    },
    [queryClient, roomId],
  );
  useEffect(() => {
    if (done) {
      refreshScreens("all");
      return;
    }
    return () => refreshScreens("active");
  }, [refreshScreens, done]);

  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  // 보내는 동안 계정이 바뀌면 나간 것과 같다. 앞 학생의 응답을 다음 학생의 캐시에 넣지 않는다.
  useOnAccountChange(() => {
    left.current = true;
  });

  // 시작과 제출의 응답은 응시 상태 읽기와 같은 모양이다. 다시 읽지 않고 그대로 써야, 서버에서는 시간이
  // 흐르는데 읽기에 실패해 문제가 안 보이는 일이 없다.
  const run = async (task: () => ReturnType<typeof startAttemptQuestion>) => {
    const queryKey = getFindMyAttemptQueryKey(roomId, lesson);
    setBusy(true);
    setError(null);
    try {
      const result = await task();
      if (left.current) {
        // 요청이 끝나기 전에 나갔으면 돌아간 화면은 그 전 상태를 읽었다. 한 번 더 읽게 한다.
        // 그사이 다른 학생이 로그인했을 수 있으므로 응답을 캐시에 넣지 않는다.
        refreshScreens("active");
        void queryClient.invalidateQueries({ queryKey, refetchType: "active" });
        return;
      }
      // 먼저 보낸 읽기가 늦게 도착해 옛 상태로 덮지 않게 한다.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, result);
    } catch (caught) {
      // 앞 요청의 응답을 놓쳤거나 그사이 시간이 끝나면 화면이 서버보다 뒤처져 거절된다(LS013, LS016).
      // 다시 읽어 넘어갔으면 알릴 것이 없다.
      if (caught instanceof ApiError && caught.status === 409) {
        const latest = await attempt.refetch();
        if (latest.error && isTemporaryError(latest.error)) {
          setError("다음 화면을 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요.");
          return;
        }
        const now = latest.data?.data;
        if (now?.phase !== state?.phase || now?.nextIndex !== state?.nextIndex) return;
      }
      setError(
        caught instanceof ApiError
          ? caught.message
          : "보내지 못했어요. 연결을 확인하고 다시 눌러 주세요.",
      );
    } finally {
      setBusy(false);
    }
  };

  // 답을 고를 때마다 임시 저장을 보낸다. 제출을 못 누른 채 시간이 지나도 이 답이 인정된다.
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveDraft = useCallback(
    (answer: { optionId?: number | null; text?: string | null }) => {
      if (questionIndex == null) return;

      if (draftTimer.current) clearTimeout(draftTimer.current);
      draftTimer.current = setTimeout(() => {
        // 임시 저장은 실패해도 흐름을 막지 않는다. 제출이 본 경기다.
        void saveAttemptDraft(roomId, lesson, questionIndex, answer).catch(() => {});
      }, DRAFT_DEBOUNCE_MS);
    },
    [roomId, lesson, questionIndex],
  );

  // 시간이 다 되면 서버가 임시 저장된 답으로 확정해 준다. 다시 읽어 결과를 받는다.
  // 확정될 때까지 되풀이해 불리므로, 앞 요청이 아직 안 끝났으면 취소하지 않고 기다린다.
  const { refetch } = attempt;
  const [expiredIndex, setExpiredIndex] = useState<number | null>(null);
  const onExpire = useCallback(() => {
    setExpiredIndex(questionIndex ?? null);
    void refetch({ cancelRefetch: false });
  }, [refetch, questionIndex]);

  // 처음부터 못 읽었거나, 푸는 중에 차시가 닫힌 것처럼 다시 시도해도 안 될 때는 풀 수 없다.
  const unavailable = !state || (attempt.isError && !isTemporaryError(attempt.error));
  const solvingIndex =
    ready && !unavailable && state.phase === "IN_QUESTION" ? (questionIndex ?? null) : null;

  // 푸는 중에는 뒤로 가기도 ✕처럼 한 번 묻는다. 묻는 창이나 큰 사진이 떠 있을 때 뒤로 가면 그것만 닫는다.
  const zoomed = solvingIndex != null && zoomedFrom === solvingIndex;
  const leaveScreen = useBackGuard(solvingIndex != null, () =>
    zoomed
      ? setZoomedFrom(null)
      : setLeavingFrom((asking) => (asking == null ? solvingIndex : null)),
  );
  const leave = () => leaveScreen(() => router.replace(`/classrooms/${roomId}`));

  if (!ready || attempt.isPending) {
    return (
      <QuizSheet title={`${lesson}차시`} onClose={leave}>
        <LoadingState className="st-text-14 text-st-ink-muted" />
      </QuizSheet>
    );
  }

  // 처음부터 못 읽었고 다시 시도하면 될 때. 차시가 닫힌 것과 구분한다.
  if (!state && isTemporaryError(attempt.error)) {
    return (
      <QuizSheet title={`${lesson}차시`} onClose={leave}>
        <p role="alert" className="st-text-14 text-st-ink-muted">
          문제를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.
        </p>
        <StudentButton
          size="submit"
          className="mt-4"
          disabled={attempt.isFetching}
          onClick={() => void attempt.refetch()}
        >
          {attempt.isFetching ? "불러오고 있어요" : "다시 시도"}
        </StudentButton>
      </QuizSheet>
    );
  }

  // 풀던 중에 다시 읽기가 잠깐 실패한 것은 넘긴다. 받아 둔 문제와 고른 답을 그대로 보여 준다.
  if (unavailable) {
    return (
      <QuizSheet title={`${lesson}차시`} onClose={leave}>
        <p className="st-text-14 text-st-ink-muted">
          지금은 풀 수 없어요. 선생님이 문제를 열면 다시 들어와 주세요.
        </p>
        <StudentButton size="submit" className="mt-4" onClick={leave}>
          반으로 돌아가기
        </StudentButton>
      </QuizSheet>
    );
  }

  const answered =
    question?.type === "MULTIPLE_CHOICE" ? optionId != null : text.trim().length > 0;

  // 시간이 끝난 뒤 다시 읽지 못하는 동안. 타이머가 1초마다 다시 물으므로 학생이 할 일은 없다.
  const reconnecting =
    solvingIndex != null &&
    expiredIndex === solvingIndex &&
    (attempt.isRefetchError || attempt.isPaused);
  const label = `${lesson}차시 · ${Math.min((state.nextIndex ?? 0) + 1, state.total ?? 0)} / ${state.total}문제`;
  const title =
    state.phase === "READY"
      ? `${(state.nextIndex ?? 0) + 1}번 문제`
      : state.phase === "DONE"
        ? "이 차시를 다 풀었어요"
        : question?.content;

  return (
    <QuizSheet
      label={label}
      progress={{
        done: state.phase === "DONE" ? (state.total ?? 0) : (state.nextIndex ?? 0),
        total: state.total ?? 0,
      }}
      title={title}
      onClose={() => (solvingIndex == null ? leave() : setLeavingFrom(solvingIndex))}
    >
      <div className="flex flex-col gap-3">
        {/* 제출 직후 결과. 다음 문제를 시작하기 전까지 보여 준다. */}
        {state.phase !== "IN_QUESTION" && state.last ? (
          <AnswerResult
            last={state.last}
            // 다 푼 화면의 안내가 정답까지 함께 알려 준다.
            showRevealNotice={!(state.phase === "DONE" && state.correctCount == null)}
          />
        ) : null}

        {state.phase === "READY" ? (
          <p className="st-text-14 text-st-ink-muted">
            {state.nextTimeLimitSec
              ? `준비되면 시작을 눌러 주세요. 제한 시간은 ${state.nextTimeLimitSec}초예요.`
              : "준비되면 시작을 눌러 주세요."}
          </p>
        ) : null}

        {state.phase === "IN_QUESTION" && question && current ? (
          <>
            <QuestionTimer
              key={current.questionIndex}
              remainingMillis={current.remainingMillis ?? 0}
              totalSec={question.timeLimitSec ?? 0}
              onExpire={onExpire}
              copyTo={zoomTimer}
            />

            {question.imageUrl ? (
              <>
                <QuestionImage
                  src={question.imageUrl}
                  alt="문제 사진"
                  onBroken={refreshImage}
                  onZoom={(image) => {
                    setPhoto(image);
                    setZoomedFrom(solvingIndex);
                  }}
                />
                <PhotoZoom
                  key={current.questionIndex}
                  photo={photo}
                  open={zoomed}
                  onClose={() => setZoomedFrom(null)}
                  timerSlot={setZoomTimer}
                />
              </>
            ) : null}

            {question.type === "MULTIPLE_CHOICE" ? (
              <ul className="grid gap-2">
                {question.options?.map((option, index) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      aria-pressed={optionId === option.id}
                      onClick={() => {
                        setOptionId(option.id ?? null);
                        saveDraft({ optionId: option.id });
                      }}
                      className={cn(
                        "st-text-14-5 flex w-full items-center gap-2.5 rounded-st-option border-2 px-3.5 py-3 text-left font-bold text-st-ink transition",
                        optionId === option.id
                          ? "border-st-sprout bg-st-sprout-light"
                          : "border-st-choice-line bg-white",
                      )}
                    >
                      <span className="st-text-12 relative flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-st-choice-number">
                        {index + 1}
                        <ChoiceCheck on={optionId === option.id} />
                      </span>
                      <span className="min-w-0 wrap-break-word">{option.content}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <AppInput
                // 16px보다 작으면 아이폰이 누를 때 화면을 확대한다. 이 화면은 확대를 막지 않는다.
                className="st-text-16!"
                aria-label="답"
                placeholder="답을 입력하세요"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  saveDraft({ text: event.target.value });
                }}
              />
            )}
          </>
        ) : null}

        {state.phase === "DONE" ? (
          state.correctCount == null ? (
            <p className="st-text-14 text-st-ink-muted">
              정답과 맞힌 개수는 수업이 끝나면 공개돼요
            </p>
          ) : (
            <p className="flex items-baseline gap-1.5">
              <b className="st-text-20 font-extrabold tabular-nums text-st-sprout-deep">
                {state.correctCount}
              </b>
              <span className="st-text-14 text-st-ink-muted">/ {state.total}문제 맞혔어요</span>
            </p>
          )
        ) : null}
      </div>

      {state.phase === "READY" ? (
        <StudentButton
          size="submit"
          className="mt-4"
          disabled={busy}
          onClick={() => run(() => startAttemptQuestion(roomId, lesson, state.nextIndex ?? 0))}
        >
          {busy ? "여는 중…" : "시작"}
        </StudentButton>
      ) : null}

      {state.phase === "IN_QUESTION" && question && current ? (
        <QuizActionBar>
          {/* 스크롤 위치와 상관없이 보이게 버튼과 함께 둔다. */}
          {reconnecting ? (
            <p role="status" className="st-text-14 mb-3 font-bold text-st-ink">
              연결이 불안정해요. 다시 확인하고 있어요.
            </p>
          ) : error ? (
            <div className="mb-3">
              <ErrorText error={error} />
            </div>
          ) : null}
          <StudentButton
            size="submit"
            disabled={!answered || busy}
            onClick={() => {
              // 늦게 도착한 임시 저장이 제출 뒤에 가면 서버가 409로 거절한다. 제출 전에 지운다.
              if (draftTimer.current) clearTimeout(draftTimer.current);
              void run(() =>
                submitAttemptAnswer(roomId, lesson, current.questionIndex ?? 0, {
                  optionId: question.type === "MULTIPLE_CHOICE" ? optionId : null,
                  text: question.type === "SHORT_ANSWER" ? text.trim() : null,
                }),
              );
            }}
          >
            {busy ? "내는 중…" : "제출"}
          </StudentButton>
        </QuizActionBar>
      ) : null}

      {state.phase === "DONE" ? (
        <StudentButton size="submit" className="mt-4" onClick={leave}>
          반으로 돌아가기
        </StudentButton>
      ) : null}

      {error && solvingIndex == null ? (
        <div className="mt-3">
          <ErrorText error={error} />
        </div>
      ) : null}

      <LeaveQuizDialog
        open={solvingIndex != null && leavingFrom === solvingIndex}
        onStay={() => setLeavingFrom(null)}
        onLeave={leave}
      />
    </QuizSheet>
  );
}

/** 고른 보기의 번호를 덮는 체크. 색을 구분하기 어려워도 무엇을 골랐는지 알 수 있다. */
function ChoiceCheck({ on }: { on: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={cn(
        "absolute -inset-0.5 size-6 transition-transform duration-300 ease-st-spring motion-reduce:transition-none",
        on ? "scale-100" : "scale-0",
      )}
    >
      <circle cx="12" cy="12" r="12" className="fill-st-sprout" />
      <path
        d="M7 12.5L10.6 16L17 8.8"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={on ? 0 : 1}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-white transition-[stroke-dashoffset] delay-100 duration-200 motion-reduce:transition-none"
      />
    </svg>
  );
}
