"use client";

// 공개된 점수가 화면에 들어올 때 0부터 한 번만 차오르게 한다.

import { useEffect, useRef, useState } from "react";

import { prefersReducedMotion } from "@/lib/reduced-motion";

const DURATION_MS = 700;

/**
 * ref를 붙인 요소가 보이면 0에서 1까지 올라가는 값을 돌려준다. 보일 값에 곱해서 쓴다.
 * 한 번 다 오르면 1로 남아, 값을 다시 받아 와도 처음부터 오르지 않는다.
 */
export function useCountUp<T extends Element>(enabled: boolean) {
  const ref = useRef<T>(null);
  const [progress, setProgress] = useState(() => (enabled && !prefersReducedMotion() ? 0 : 1));
  const started = useRef(progress === 1);

  useEffect(() => {
    if (started.current || !ref.current) return;

    let frame = 0;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      started.current = true;

      const startedAt = performance.now();
      const step = (now: number) => {
        const time = Math.min(1, Math.max(0, now - startedAt) / DURATION_MS);
        setProgress(1 - (1 - time) ** 3);
        if (time < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    });
    observer.observe(ref.current);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      // 오르는 중에 화면을 떠났으면 돌아왔을 때 중간 값이 남지 않게 끝까지 채워 둔다.
      if (started.current) setProgress(1);
    };
  }, []);

  return { ref, progress };
}
