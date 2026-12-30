"use client";

// 홈 맨 위의 인사말. 상점에서 꾸민 마스코트가 손을 흔든다.

import { Mascot } from "@/components/student/mascot";
import { StudentCard } from "@/components/student/student-card";
import { STUDENT_POINTS } from "@/components/student/student-points";
import { useFindMyStudentProfile } from "@/api/generated";

export function GreetingCard() {
  const name = useFindMyStudentProfile().data?.data.profile?.name;

  return (
    <StudentCard
      pad="lg"
      className="relative mt-3 flex items-center justify-between overflow-visible"
    >
      <div
        data-testid="greeting-bubble"
        className="st-text-11 absolute -top-3.5 right-18 flex items-center gap-1 rounded-full border border-st-bubble-line bg-white px-3 py-1 font-bold whitespace-nowrap text-st-bubble shadow-xs"
      >
        <span>오늘도 힘내자!</span>
        <span aria-hidden>🌱</span>
        <span
          className="absolute right-4 -bottom-1 size-2 rotate-45 border-r border-b border-st-bubble-line bg-white"
          aria-hidden
        />
      </div>

      <div className="z-10 pr-2">
        {/* 이름을 받기 전에도 두 줄이라 아래 카드가 밀리지 않는다. */}
        <h1 className="st-text-19 leading-st-title font-extrabold tracking-tight text-st-ink">
          다시 만나서 반가워요,
          <br />
          {name ? `${name} ` : ""}학생! <span className="inline-block">👋</span>
        </h1>
        <div className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-st-butter-line bg-st-butter px-2.5 py-1">
          <span className="st-text-13" aria-hidden>
            🌱
          </span>
          <span className="st-text-13 font-extrabold text-st-point">{STUDENT_POINTS}P</span>
        </div>
      </div>

      <div className="relative -mr-1 -mb-3 flex h-24 w-26 shrink-0 items-end justify-center">
        <Mascot wave className="size-full" />
      </div>
    </StudentCard>
  );
}
