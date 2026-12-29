"use client";

// 학생 화면 본문의 스크롤. 끝에서 더 당기면 내용이 아주 살짝 늘어났다가 부드럽게 돌아온다(카카오톡처럼).
// 새로고침할 수 있는 화면의 맨 위에서는 늘어나지 않고 새로고침 표시만 차오른다.
// 맨 위에서 충분히 당겼다 놓으면 화면의 데이터를 다시 받는다(당겨서 새로고침).
//
// 끝에서는 원래 더 스크롤할 것이 없어서 스크롤을 막지 않아도 된다. 그래서 터치 이벤트는 모두 passive로만
// 지켜본다. 스크롤을 막을 수 있는 이벤트를 걸면 브라우저가 스크롤마다 이 코드를 기다려 덜컥거린다.
// 기기마다 다른 기본 효과(아이폰 튕김, 안드로이드 늘어남)는 꺼서 모든 기기가 같게 보이게 한다. 기본 효과를 끄면
// 브라우저의 당겨서 새로고침도 사라지므로 여기서 대신한다. 움직임 줄이기를 켠 기기에서는 기본 동작을 그대로 둔다.

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { cn } from "cn";

/** 아무리 당겨도 이 비율까지만 늘어난다. 아주 살짝만 늘어나는 느낌을 준다. */
const MAX_STRETCH = 0.04;
/** 늘어나는 정도가 MAX_STRETCH의 절반이 되는 손가락 거리(px). */
const HALF_STRETCH_PULL = 140;
/** 맨 위에서 손가락을 이만큼(px) 당겼다 놓으면 새로고침한다. 가볍게 쓸어내리는 정도로는 닿지 않게 길게 잡는다. */
const REFRESH_PULL = 260;
/** 새로고침이 너무 빨리 끝나도 표시가 깜빡이고 사라지지 않게 최소한 보여 줄 시간(ms). */
const MIN_REFRESH_MS = 500;

/** 당긴 거리에 저항을 줘서 늘어날 비율. 많이 당길수록 덜 늘어나고 MAX_STRETCH를 넘지 않는다. */
const stretchOf = (pulled: number) =>
  MAX_STRETCH * (1 - 1 / (Math.abs(pulled) / HALF_STRETCH_PULL + 1));

const RELEASE_TRANSITION = "transform 300ms cubic-bezier(0.2, 0, 0, 1)";

const RING_RADIUS = 9;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function ElasticScroll({
  refreshable = false,
  className,
  children,
}: {
  /** 맨 위에서 당겨 새로고침할 수 있는지. 선생님이 바꾸는 데이터를 보는 화면에만 켠다. */
  refreshable?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLDivElement>(null);
  const rotorRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    const indicator = indicatorRef.current;
    const rotor = rotorRef.current;
    const ring = ringRef.current;
    if (!scroller || !content || !indicator || !rotor || !ring) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      scroller.style.overscrollBehaviorY = "auto";
      return;
    }

    let edge: "top" | "bottom" | null = null;
    let startY = 0;
    let pulledDown = 0;
    let refreshing = false;

    const atTop = () => scroller.scrollTop <= 0;
    const atBottom = () => scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;

    const showProgress = (progress: number) => {
      indicator.style.opacity = String(Math.min(progress * 1.5, 1));
      rotor.style.transform = `rotate(${progress * 270}deg)`;
      ring.style.strokeDashoffset = String(RING_LENGTH * (1 - Math.min(progress, 1) * 0.8));
    };

    const hideIndicator = () => {
      indicator.style.transition = "opacity 200ms";
      indicator.style.opacity = "0";
      rotor.classList.remove("animate-spin");
    };

    const release = () => {
      content.style.transition = RELEASE_TRANSITION;
      content.style.transform = "";
    };

    const refresh = async () => {
      refreshing = true;
      // 가운데 맞춤은 바깥 요소가 하고, 회전은 안쪽 요소가 해서 서로의 transform을 덮지 않는다.
      rotor.style.transform = "";
      rotor.classList.add("animate-spin");
      const started = Date.now();
      await queryClient.refetchQueries({ type: "active" }).catch(() => undefined);
      const wait = MIN_REFRESH_MS - (Date.now() - started);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      refreshing = false;
      hideIndicator();
    };

    const onStart = (event: TouchEvent) => {
      // 스크롤하다 끝에 닿은 뒤 이어서 당긴 것은 치지 않는다. 처음 손을 댈 때 끝이었어야 한다.
      edge = atTop() ? "top" : atBottom() ? "bottom" : null;
      if (!edge) return;
      startY = event.touches[0].clientY;
      pulledDown = 0;
      content.style.transition = "none";
      content.style.transformOrigin = edge === "top" ? "top" : "bottom";
      if (!refreshing) indicator.style.transition = "none";
    };

    const onMove = (event: TouchEvent) => {
      if (!edge) return;
      const pulled = event.touches[0].clientY - startY;
      // 끝에서 바깥쪽으로 당길 때만 늘린다. 안쪽으로 밀면 평소 스크롤이다.
      const outward = edge === "top" ? pulled > 0 && atTop() : pulled < 0 && atBottom();
      if (!outward) {
        content.style.transform = "";
        pulledDown = 0;
        if (!refreshing) indicator.style.opacity = "0";
        return;
      }
      // 새로고침할 수 있는 화면에서 아래로 당길 때는 늘리지 않는다. 차오르는 새로고침 표시가 그 역할을 한다.
      if (!(refreshable && edge === "top")) {
        content.style.transform = `scaleY(${1 + stretchOf(pulled)})`;
      }
      if (edge === "top") {
        pulledDown = pulled;
        if (refreshable && !refreshing) showProgress(pulled / REFRESH_PULL);
      }
    };

    const onEnd = () => {
      if (!edge) return;
      edge = null;
      release();
      if (refreshing) return;
      if (refreshable && pulledDown >= REFRESH_PULL) {
        void refresh();
      } else {
        hideIndicator();
      }
      pulledDown = 0;
    };

    scroller.addEventListener("touchstart", onStart, { passive: true });
    scroller.addEventListener("touchmove", onMove, { passive: true });
    scroller.addEventListener("touchend", onEnd, { passive: true });
    scroller.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      scroller.removeEventListener("touchstart", onStart);
      scroller.removeEventListener("touchmove", onMove);
      scroller.removeEventListener("touchend", onEnd);
      scroller.removeEventListener("touchcancel", onEnd);
    };
  }, [queryClient, refreshable]);

  return (
    <main ref={scrollRef} className={cn("st-scroll overscroll-y-none", className)}>
      {/* 당겨서 새로고침 표시. 당긴 만큼 원이 차오르고, 새로고침하는 동안 돈다. */}
      <div
        ref={indicatorRef}
        data-testid="pull-indicator"
        aria-hidden
        className="pointer-events-none absolute top-2 left-1/2 z-10 flex size-7 -translate-x-1/2 items-center justify-center rounded-full bg-white opacity-0 shadow-sm"
      >
        <div ref={rotorRef} className="flex size-5 items-center justify-center">
          <svg className="size-5 -rotate-90" viewBox="0 0 24 24" fill="none">
            <circle
              ref={ringRef}
              cx="12"
              cy="12"
              r={RING_RADIUS}
              strokeWidth="2.5"
              strokeLinecap="round"
              className="stroke-st-sprout"
              strokeDasharray={RING_LENGTH}
              strokeDashoffset={RING_LENGTH}
            />
          </svg>
        </div>
      </div>
      {/* 안쪽 요소의 등장 애니메이션이 transform을 쓰므로 늘리는 transform은 따로 감싼 요소에 준다. */}
      <div ref={contentRef} data-testid="elastic-content" className="min-h-full">
        {children}
      </div>
    </main>
  );
}
