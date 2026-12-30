"use client";

import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";

import { Toaster } from "@/components/ui/sonner";
import { makeQueryClient } from "@/lib/query-client";
import { useOnAccountChange } from "@/lib/use-session";

const SIGN_IN_PATHS = new Set(["/login", "/signup", "/teacher/login", "/teacher/signup"]);

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);

  // 앞 사람의 자료를 지운다. 다른 탭에서 다른 사람이 로그인하면 이 탭에는 앞 사람이 적던 값까지 남아
  // 새 계정으로 저장될 수 있으므로 통째로 새로 불러온다. 이 탭에서 로그인하는 중이면 그 흐름을 끊지 않는다.
  useOnAccountChange((signedIn) => {
    queryClient.clear();
    if (signedIn && !SIGN_IN_PATHS.has(window.location.pathname)) window.location.reload();
  });

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
