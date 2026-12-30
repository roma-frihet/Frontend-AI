"use client";

// 수업 코드를 지금 쓸 수 있는지와 남은 시간. 반 상세 머리와 칠판용 큰 화면이 함께 쓴다.

import { useEffect, useState } from "react";

import type { ClassroomResponseResult } from "@/api/generated/model";

const TICK_MS = 1000;

const expiresAtMs = (expiresAt?: string | null) =>
  expiresAt ? new Date(expiresAt).getTime() : 0;

export function useJoinCode(classroom?: ClassroomResponseResult) {
  // 남은 시간은 "지금"에서 계산한다. 상태로 들고 있으면 코드가 바뀔 때마다
  // 효과 안에서 다시 써 넣어야 해서 렌더가 겹친다.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(expiresAtMs(classroom?.joinCodeExpiresAt) - now, 0);
  const seconds = Math.ceil(left / 1000);

  return {
    /** 쓸 수 있는 코드. 없거나 시간이 지났으면 null이다. */
    code: classroom?.joinCode && left > 0 ? classroom.joinCode : null,
    /** 남은 시간(분:초) */
    leftText: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
  };
}
