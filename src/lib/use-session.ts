"use client";

// 로그인 여부와 역할을 한 군데서 본다.
//
// 교사와 학생을 가르는 것은 토큰의 app_metadata.role이다. 사용자가 바꿀 수 없는 영역이고,
// 서버도 같은 값으로 /api/v1/teacher/** 접근을 막는다.

import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";

import {
  getSupabaseClient,
  readSession,
  sessionRole,
  type SessionRole,
} from "@/lib/supabase/client";

type SessionState =
  | { status: "loading" }
  | { status: "signed-out" }
  // 토큰이 만료됐는데 연결이 끊겨 새로 받지 못했다. 로그아웃이 아니므로 로그인으로 보내지 않는다.
  | { status: "offline" }
  | { status: "signed-in"; role: SessionRole; isTeacher: boolean; email: string | null };

const toState = (session: Session | null): SessionState =>
  session
    ? {
        status: "signed-in",
        role: sessionRole(session),
        isTeacher: sessionRole(session) === "teacher",
        email: session.user.email ?? null,
      }
    : { status: "signed-out" };

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    const supabase = getSupabaseClient();

    // 로그인·로그아웃은 이 훅 바깥에서 일어난다. 한 번만 읽으면 방금 로그인한 사람을
    // 여전히 로그아웃 상태로 보고 되돌려 보내게 된다. 그래서 변화를 구독한다.
    // 첫 상태(INITIAL_SESSION)는 연결이 끊겨도 세션이 없다고 하므로 쓰지 않고 직접 읽는다.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "INITIAL_SESSION") setState(toState(session));
    });

    let active = true;
    readSession().then(
      (session) => active && setState(toState(session)),
      () => active && setState({ status: "offline" }),
    );

    return () => {
      active = false;
      subscription.unsubscribe();
      // 떠난 화면은 숨은 채 상태가 남는다. 다시 로그인하고 돌아왔을 때 로그인으로 보내지 않게 지운다.
      setState((last) => (last.status === "signed-out" ? { status: "loading" } : last));
    };
  }, []);

  return state;
}

/**
 * 계정이 바뀌거나 로그인이 끝나면 부른다. 한 기기를 여럿이 쓰므로 앞 사람의 것을 여기서 지운다.
 * 로그인·로그아웃 요청이 끝나기 전에 불려, 다음 사람의 자료를 받기 전에 지워진다.
 */
export function useOnAccountChange(onChange: (signedIn: boolean) => void) {
  const handler = useRef(onChange);
  const userId = useRef<string | null>(null);

  useEffect(() => {
    handler.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const {
      data: { subscription },
    } = getSupabaseClient().auth.onAuthStateChange((event, session) => {
      // 처음 읽을 때 세션이 없다는 것은 연결이 끊긴 것일 수도 있다.
      if (event === "INITIAL_SESSION" && !session) return;

      const next = session?.user.id ?? null;
      const changed = userId.current !== null && userId.current !== next;
      userId.current = next;
      if (changed) handler.current(next !== null);
    });

    return () => subscription.unsubscribe();
  }, []);
}
