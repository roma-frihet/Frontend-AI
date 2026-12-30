"use client";

// 관리자 화면은 토큰의 app_metadata.role이 admin인 계정만 들어온다. 서버도 /api/v1/admin/**를 같은 값으로 막는다.
// 관리자는 따로 로그인 화면이 없고 교사 로그인을 같이 쓴다.
//
// 로그인하지 않았으면 로그인으로 보낸다. 다른 계정으로 로그인돼 있으면 조용히 보내지 않는다.
// 같은 브라우저에서 교사 계정을 만들면 세션이 그 계정으로 바뀌는데, 말없이 다른 화면으로 가면
// 관리자 권한이 사라진 것처럼 보인다. 어느 계정인지 보여 주고 다시 로그인하게 한다.

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { refreshAdminData } from "@/components/admin/use-admin-run";
import { AppButton } from "@/components/app-button";
import { AuthShell } from "@/components/auth/auth-shell";
import { ErrorText, LoadingState } from "@/components/states";
import { useSignOut } from "@/components/teacher/use-sign-out";
import { TextLink } from "@/components/text-action";
import { homeForRole } from "@/lib/supabase/client";
import { useSession } from "@/lib/use-session";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const session = useSession();
  const { signOut, signingOut } = useSignOut();

  useEffect(() => {
    if (session.status === "signed-out") router.replace("/teacher/login");
  }, [session.status, router]);

  // 메뉴를 옮기면 그 목록을 새로 받는다. 다른 관리자가 그사이 처리했을 수 있다.
  // 처음 그릴 때는 막 받는 참이라 건너뛴다.
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    void refreshAdminData(queryClient);
  }, [pathname, queryClient]);

  if (session.status === "signed-in" && session.role !== "admin") {
    return (
      <AuthShell
        badge="관리자"
        title="관리자 계정이 아니에요"
        description={`지금 ${session.email ?? "다른 계정"}으로 로그인돼 있어요. 관리자 계정으로 다시 로그인해 주세요.`}
      >
        <AppButton block disabled={signingOut} onClick={() => void signOut()}>
          로그아웃하고 다시 로그인
        </AppButton>
        <p className="text-center text-sm text-muted-foreground">
          <TextLink href={homeForRole(session.role)}>이 계정으로 계속하기</TextLink>
        </p>
      </AuthShell>
    );
  }

  if (session.status !== "signed-in") {
    return (
      <AuthShell badge="관리자" title="관리자">
        {session.status === "offline" ? (
          <ErrorText error="연결이 끊겼어요. 인터넷 연결을 확인해 주세요." />
        ) : (
          <LoadingState />
        )}
      </AuthShell>
    );
  }

  return <>{children}</>;
}
