"use client";

// 키보드를 뺀, 지금 실제로 보이는 화면의 세로 가운데. 입력 창을 키보드에 가리지 않게 띄울 때 쓴다.
//
// 아이폰 Safari와 최근 안드로이드 Chrome은 키보드가 올라와도 화면 높이를 줄이지 않고 위에 덮는다.
// 그래서 화면 전체의 가운데에 두면 키보드에 가린다. 실제로 보이는 영역(visualViewport)으로 가운데를 구한다.

import { useEffect, useState } from "react";

/** 보이는 영역 가운데의 화면 위로부터 거리(px). 계산하기 전에는 null이라 CSS 기본 위치를 쓴다. */
export function useVisibleCenter(active: boolean) {
  const [center, setCenter] = useState<number | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;

    const update = () => setCenter(viewport.offsetTop + viewport.height / 2);
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      setCenter(null);
    };
  }, [active]);

  return center;
}
