"use client";

// 칠판의 QR을 휴대폰 카메라로 비추면 열리는 화면. 코드가 채워져 있고 한 번 눌러 참여한다.
//
// 열자마자 참여시키지 않는다. 기기를 돌려 쓰면 앞 학생의 계정으로 들어갈 수 있어 이름을 먼저 보여 준다.
// 코드는 읽는 즉시 주소에서 지운다. 로그인하고 돌아올 때까지는 pending-join이 들고 있는다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { normalizeJoinCode, JOIN_CODE_LENGTH } from "@/components/student/join-classroom-card";
import { StudentAuthShell } from "@/components/student/student-auth-shell";
import { StudentButton } from "@/components/student/student-button";
import { useStudentToast } from "@/components/student/student-toast";
import { ErrorText, LoadingState } from "@/components/states";
import { useSignOut } from "@/components/teacher/use-sign-out";
import {
  findMyClassrooms,
  findMyStudentProfile,
  getFindMyClassroomsQueryKey,
  joinClassroom,
} from "@/api/generated";
import { ApiError } from "@/lib/api-fetcher";
import { JOIN_PATH, clearPendingJoin, readPendingJoin, savePendingJoin } from "@/lib/pending-join";
import { readSession } from "@/lib/supabase/client";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";
import { useOnAccountChange } from "@/lib/use-session";

/** 새 코드를 받아야 풀리는 오류. 새로 발급하면 앞 코드는 없는 코드가 된다. */
const DEAD_CODE: Record<string, string> = {
  CL002: "지금은 쓸 수 없는 코드예요. 선생님께 새 코드를 받아 주세요.",
  CL005: "시간이 지난 코드예요. 선생님께 새 코드를 받아 주세요.",
};
const ALREADY_JOINED = "CL003";

type View =
  | { kind: "loading" }
  | { kind: "no-code" }
  | { kind: "no-profile" }
  | { kind: "confirm"; code: string; name: string }
  | { kind: "dead"; message: string }
  | { kind: "joined-before" };

export default function JoinPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const showToast = useStudentToast();
  const { signOut, signingOut } = useSignOut("/login");

  const [view, setView] = useState<View>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** 올리면 처음부터 다시 읽는다. */
  const [round, setRound] = useState(0);

  // 떠난 화면은 숨은 채 상태가 남는다. 다음 학생에게 이름과 코드가 보이지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setView({ kind: "loading" });
    setError(null);
  });

  // 켜 둔 동안 로그인이 끝나면 앞 학생의 이름을 두지 않고 다시 읽는다.
  useOnAccountChange(() => setRound((last) => last + 1));

  useEffect(() => {
    const load = async () => {
      const scanned = normalizeJoinCode(window.location.hash);
      if (window.location.hash) window.history.replaceState(null, "", JOIN_PATH);
      if (scanned.length === JOIN_CODE_LENGTH) savePendingJoin(scanned);

      setError(null);
      const code = readPendingJoin();
      if (!code) {
        setView({ kind: "no-code" });
        return;
      }
      setView({ kind: "loading" });

      try {
        const session = await readSession();
        if (!shown.current) return;
        if (!session) {
          router.replace("/login");
          return;
        }

        const { profile } = (await findMyStudentProfile()).data;
        if (!shown.current) return;
        if (!profile) router.replace("/signup/profile");
        else if (profile.mustChangePassword) router.replace("/password");
        else setView({ kind: "confirm", code, name: profile.name ?? "" });
      } catch {
        if (shown.current) setView({ kind: "no-profile" });
      }
    };

    const start = () => void load();
    start();
    // 이미 열려 있는 탭에서 새 QR을 찍으면 # 뒤만 바뀐다.
    window.addEventListener("hashchange", start);
    return () => window.removeEventListener("hashchange", start);
  }, [router, shown, round]);

  const goHome = () => {
    clearPendingJoin();
    router.replace("/");
  };

  // 코드는 남겨 둔다. 다른 학생이 로그인하면 이 화면으로 돌아온다.
  const switchAccount = async () => {
    await signOut();
  };

  const join = async (code: string) => {
    setBusy(true);
    setError(null);
    try {
      await joinClassroom({ joinCode: code });
      clearPendingJoin();
      void queryClient.invalidateQueries({ queryKey: getFindMyClassroomsQueryKey() });
      if (!shown.current) return;
      showToast(`'${code}' 수업에 참여했어요!`);
      router.replace("/");
    } catch (caught) {
      const reason = caught instanceof ApiError ? caught.code : "";
      if (reason in DEAD_CODE || reason === ALREADY_JOINED) clearPendingJoin();
      if (!shown.current) return;
      if (reason in DEAD_CODE) setView({ kind: "dead", message: DEAD_CODE[reason] });
      else if (reason === ALREADY_JOINED) setView({ kind: "joined-before" });
      else {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "참여하지 못했어요. 잠시 뒤 다시 시도해 주세요.",
        );
      }
    } finally {
      setBusy(false);
    }
  };

  // 서버는 어느 반인지 알려 주지 않는다. 반이 하나면 그 반으로, 여럿이면 고를 수 있게 수업 목록으로 간다.
  const openClassroom = async () => {
    setBusy(true);
    try {
      const { data: rooms } = await findMyClassrooms();
      const only = rooms.length === 1 ? rooms[0].classroomId : null;
      if (shown.current) router.replace(only == null ? "/classrooms" : `/classrooms/${only}`);
    } catch {
      if (shown.current) router.replace("/classrooms");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudentAuthShell title="수업 참여하기">
      {view.kind === "loading" ? (
        <LoadingState className="st-text-14 text-st-ink-muted" />
      ) : view.kind === "confirm" ? (
        <>
          <p className="sr-only">수업 코드 {view.code}</p>
          <div aria-hidden className="grid grid-cols-6 gap-2">
            {[...view.code].map((letter, index) => (
              <span
                key={index}
                className="st-text-20 flex h-14 items-center justify-center rounded-st-field border-2 border-st-sprout-light bg-white font-extrabold text-st-ink"
              >
                {letter}
              </span>
            ))}
          </div>
          <p className="st-text-16 text-center text-st-ink">
            <b className="font-extrabold">{view.name}</b> 학생으로 참여할까요?
          </p>
          <ErrorText error={error} />
          <div className="grid gap-2">
            <StudentButton
              size="submit"
              disabled={busy || signingOut}
              onClick={() => void join(view.code)}
            >
              {busy ? "참여하는 중…" : "참여하기"}
            </StudentButton>
            <StudentButton
              size="submit"
              tone="plain"
              disabled={busy || signingOut}
              onClick={() => void switchAccount()}
            >
              내가 아니에요
            </StudentButton>
          </div>
        </>
      ) : view.kind === "joined-before" ? (
        <>
          <p className="st-text-14 text-st-ink">이미 참여한 수업이에요.</p>
          <StudentButton size="submit" disabled={busy} onClick={() => void openClassroom()}>
            수업 보러 가기
          </StudentButton>
        </>
      ) : view.kind === "no-profile" ? (
        <>
          <p role="alert" className="st-text-14 text-st-ink">
            내 정보를 불러오지 못했어요. 다시 시도하거나 학생 계정으로 로그인해 주세요.
          </p>
          <div className="grid gap-2">
            <StudentButton size="submit" onClick={() => setRound(round + 1)}>
              다시 시도
            </StudentButton>
            <StudentButton
              size="submit"
              tone="plain"
              disabled={signingOut}
              onClick={() => void switchAccount()}
            >
              다른 계정으로 로그인
            </StudentButton>
          </div>
        </>
      ) : (
        <>
          <p role="alert" className="st-text-14 text-st-ink">
            {view.kind === "dead"
              ? view.message
              : "수업 코드를 읽지 못했어요. QR을 다시 찍거나 홈에서 코드를 입력해 주세요."}
          </p>
          <StudentButton size="submit" onClick={goHome}>
            홈으로 가기
          </StudentButton>
        </>
      )}
    </StudentAuthShell>
  );
}
