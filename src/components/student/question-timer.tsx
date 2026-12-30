"use client";

// 문제 제한 시간을 세는 막대.
//
// 남은 시간은 서버가 remainingMillis로 알려 준다. 기기 시계를 믿지 않는다.
// 받은 순간을 기준으로 마감 시각을 잡고 거기서부터 줄여 나간다.
//
// 문제가 바뀌면 부모가 key로 다시 붙인다. 그래야 마감 시각이 새로 잡힌다.

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "cn";

const TICK_MS = 200;
const EXPIRE_RETRY_MS = 1000;
const HURRY_SEC = 10;

export function QuestionTimer({
  remainingMillis,
  totalSec,
  onExpire,
  copyTo,
}: {
  remainingMillis: number;
  totalSec: number;
  /**
   * 0이 되면 부르고, 이 막대가 사라질 때까지 1초마다 다시 부른다.
   * 서버는 늦게 도착하는 제출을 받으려고 마감 뒤 몇 초를 더 기다렸다가 확정한다.
   */
  onExpire: () => void;
  /** 사진을 크게 보는 동안처럼 이 막대가 가려질 때 같은 시계를 한 번 더 그릴 자리 */
  copyTo?: HTMLElement | null;
}) {
  const [deadline] = useState(() => Date.now() + remainingMillis);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(deadline - now, 0);

  const expired = left === 0;
  useEffect(() => {
    if (!expired) return;

    onExpire();
    const retry = setInterval(onExpire, EXPIRE_RETRY_MS);
    return () => clearInterval(retry);
  }, [expired, onExpire]);

  const seconds = Math.ceil(left / 1000);
  const ratio = totalSec > 0 ? left / (totalSec * 1000) : 0;
  const hurry = seconds <= HURRY_SEC;

  const view = (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className="st-text-12-5 font-bold text-st-ink-muted">남은 시간</span>
        <span
          role="timer"
          className={cn(
            "st-text-15 font-extrabold tabular-nums",
            hurry ? "text-destructive" : "text-st-ink",
          )}
        >
          {seconds}초
        </span>
      </div>
      {/* 1초마다 읽어 주면 문제를 듣기 어렵다. 얼마 남지 않았을 때와 끝났을 때만 알린다. */}
      <p role="status" className="sr-only">
        {left === 0 ? "시간이 끝났어요." : hurry ? "시간이 얼마 남지 않았어요." : ""}
      </p>
      <div className="h-2.5 overflow-hidden rounded-full bg-st-track">
        <span
          className={cn(
            "block h-full rounded-full transition-[width] duration-200 ease-linear",
            hurry ? "bg-destructive" : "bg-st-sprout",
          )}
          style={{ width: `${Math.min(Math.max(ratio, 0), 1) * 100}%` }}
        />
      </div>
    </div>
  );

  return (
    <>
      {view}
      {copyTo ? createPortal(view, copyTo) : null}
    </>
  );
}
