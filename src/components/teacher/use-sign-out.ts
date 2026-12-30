"use client";

// 로그아웃. 세션을 끊고 로그인으로 보낸다. 앞 사람의 화면 데이터는 Providers가 비운다.
// 교사·관리자는 교사 로그인으로, 학생은 학생 로그인(/login)으로 보낸다.

import { useState } from "react";
import { useRouter } from "next/navigation";

import { signOut } from "@/lib/supabase/client";

export function useSignOut(loginPath = "/teacher/login") {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const run = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace(loginPath);
    } finally {
      setSigningOut(false);
    }
  };

  return { signOut: run, signingOut };
}
