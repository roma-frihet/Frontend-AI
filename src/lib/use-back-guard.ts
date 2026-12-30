"use client";

// 하던 일이 있을 때 휴대폰이나 브라우저의 뒤로 가기로 바로 나가지 않게 한다.
//
// 브라우저는 뒤로 가기를 막게 해 주지 않는다. 그래서 같은 주소의 기록을 하나 더 쌓아 두고, 뒤로 가서
// 그 기록을 벗어나면 앞으로 되돌린 뒤 알린다. 벗어날 때마다 새로 쌓지 않는 것은, 화면을 만지지 않고
// 쌓은 기록을 Chrome이 뒤로 가기에서 건너뛰기 때문이다.

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const MARK = "backGuard";
const onGuard = () => Boolean((window.history.state as Record<string, unknown> | null)?.[MARK]);

/**
 * active인 동안 뒤로 가면 화면에 머물고 onBack을 부른다. active가 아니면 그대로 나간다.
 * 화면이 스스로 나갈 때는 돌려주는 함수에 이동을 넘긴다. 쌓아 둔 기록을 먼저 치워, 나간 뒤의
 * 뒤로 가기가 이 화면으로 돌아오지 않게 한다.
 */
export function useBackGuard(active: boolean, onBack: () => void) {
  const latest = useRef({ active, onBack });
  const leaving = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    latest.current = { active, onBack };
  });

  useEffect(() => {
    if (active && !onGuard()) window.history.pushState({ [MARK]: true }, "");
  }, [active]);

  useEffect(() => {
    const path = window.location.pathname;
    const onPopState = () => {
      // 다른 화면으로 갔거나, 되돌려서 쌓아 둔 기록에 다시 왔다.
      if (window.location.pathname !== path || onGuard()) return;

      if (leaving.current) {
        // Next도 popstate에서 화면을 맞추며 진행 중인 이동을 버린다. 그 처리가 끝난 뒤에 이동한다.
        setTimeout(leaving.current, 0);
        leaving.current = null;
      } else if (latest.current.active) {
        window.history.forward();
        latest.current.onBack();
      } else {
        window.history.back();
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      leaving.current = null;
    };
  }, []);

  return useCallback((go: () => void) => {
    // 빠르게 두 번 눌러도 한 번만 뒤로 간다.
    if (leaving.current) return;
    if (!onGuard()) {
      go();
      return;
    }
    leaving.current = go;
    window.history.back();
  }, []);
}
