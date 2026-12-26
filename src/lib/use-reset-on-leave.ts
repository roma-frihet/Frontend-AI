"use client";

// 화면을 떠나면 입력값과 안내 문구를 지운다.
//
// 떠난 화면은 세 개까지 숨은 채 상태를 유지한다(cacheComponents). 한 기기를 여럿이 쓰므로
// 앞 사람이 적은 값이 다음 사람에게 보이지 않게, 숨을 때 불리는 정리 함수에서 지운다.
//
// 개발 모드(StrictMode)는 처음 열 때도 정리 함수를 한 번 부르고 곧바로 effect를 다시 부른다.
// 그때 지우면 화면이 뜨자마자 적은 값이 사라지므로, 잠깐 미뤘다가 정말 떠났을 때만 지운다.

import { useLayoutEffect, useRef } from "react";

/**
 * reset은 처음 받은 것만 쓴다. state의 setter만 부른다.
 * 돌려주는 ref는 화면이 보이는 동안만 true다. 떠난 뒤에 온 응답이 지운 자리에 다시 적지 않게 확인한다.
 */
export function useResetOnLeave(reset: () => void) {
  const resetRef = useRef(reset);
  const shown = useRef(false);

  useLayoutEffect(() => {
    const run = resetRef.current;
    shown.current = true;
    return () => {
      shown.current = false;
      queueMicrotask(() => {
        if (!shown.current) run();
      });
    };
  }, []);

  return shown;
}
