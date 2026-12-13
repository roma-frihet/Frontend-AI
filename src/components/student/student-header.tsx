"use client";

// 학생 화면 위쪽 띠 — 로고, 화면마다 다른 동작(children), 마이페이지와 로그아웃.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, UserRound } from "lucide-react";

import { Brand } from "@/components/brand";
import { SkeletonBlock } from "@/components/states";
import { useSignOut } from "@/components/teacher/use-sign-out";
import { IconButton } from "@/components/text-action";
import { ThemeToggle } from "@/components/theme-toggle";
import { useFindMyStudentProfile } from "@/api/generated";
import { cn } from "cn";

export function StudentHeader({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname();
  const mine = useFindMyStudentProfile();
  const profile = mine.data?.data.profile;
  const { signOut, signingOut } = useSignOut("/login");
  const onMyPage = pathname === "/mypage";

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex w-full max-w-(--container-page) flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4">
        <Brand badge="학생" href="/" />
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          {children}
          <Link
            href="/mypage"
            aria-current={onMyPage ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 font-medium transition-colors",
              onMyPage
                ? "bg-primary-soft font-bold text-primary-deep"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <UserRound className="size-4.5" aria-hidden />
            {/* 좁은 화면에서는 아이콘만 둔다. 이름은 화면 읽기 도구에는 늘 읽힌다. */}
            {mine.isPending ? (
              // 이름이 오면 글자 너비만큼 밀리지 않도록 자리를 잡는다.
              <SkeletonBlock className="hidden h-5 w-16 sm:block" />
            ) : (
              <span className="sr-only sm:not-sr-only sm:max-w-32 sm:truncate">
                {profile?.name ?? "마이페이지"}
              </span>
            )}
            <span className="sr-only">마이페이지</span>
          </Link>
          <IconButton
            size="lg"
            aria-label="로그아웃"
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            <LogOut className="size-4.5" aria-hidden />
          </IconButton>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
