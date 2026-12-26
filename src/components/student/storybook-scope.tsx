"use client";

// 그림책 테마를 켜는 껍데기. data-storybook이 문서에 있으면 globals.css의 테마가 켜진다.
//
// Next는 떠난 화면을 지우지 않고 숨겨 둔다(cacheComponents). 속성을 그대로 두면 숨겨진 학생 화면 때문에
// 교사 화면에도 테마가 남는다. 숨겨질 때 effect가 정리되는 것을 이용해 속성을 떼고, 다시 보이면 붙인다.
// 서버 HTML에는 처음부터 속성이 있어 첫 화면이 깜빡이지 않는다.

import { useLayoutEffect, useRef } from "react";

export function StorybookScope({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    element?.setAttribute("data-storybook", "true");
    return () => element?.removeAttribute("data-storybook");
  }, []);

  return (
    <div ref={ref} data-storybook className={className}>
      {children}
    </div>
  );
}
