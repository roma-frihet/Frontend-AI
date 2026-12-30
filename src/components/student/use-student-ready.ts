"use client";

// 로그인하지 않은 학생은 볼 것이 없다. 세션이 없거나 보는 동안 끝나면 로그인으로 보내고, 있으면 true다.
// 연결이 끊겨 확인하지 못한 것이면 보내지 않는다. 화면이 불러오지 못했다고 알리고 다시 시도하게 한다.

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useSession } from "@/lib/use-session";

export function useStudentReady(): boolean {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (status === "signed-out") router.replace("/login");
  }, [status, router]);

  return status === "signed-in" || status === "offline";
}
