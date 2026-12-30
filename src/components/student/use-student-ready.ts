"use client";

// 로그인하지 않은 학생은 볼 것이 없다. 세션이 없으면 로그인으로 보내고, 있으면 true가 된다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getSupabaseClient } from "@/lib/supabase/client";

export function useStudentReady(): boolean {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const check = async () => {
      const { data } = await getSupabaseClient().auth.getSession();
      if (!data.session) {
        router.replace("/login");
        return;
      }
      setReady(true);
    };

    void check();
  }, [router]);

  return ready;
}
