"use client";

import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";

import { Toaster } from "@/components/ui/sonner";
import { makeQueryClient } from "@/lib/query-client";
import { useOnAccountChange } from "@/lib/use-session";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(makeQueryClient);

  // 앞 사람의 자료를 지운다. 다른 탭에서 계정을 바꿔 화면이 그대로 떠 있으면 새 계정으로 다시 받는다.
  useOnAccountChange((signedIn) => {
    if (signedIn) void queryClient.resetQueries();
    else queryClient.clear();
  });

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
