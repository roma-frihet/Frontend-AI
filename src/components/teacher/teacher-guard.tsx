"use client";

// 교사 화면은 교사 토큰이 아니면 아예 들어갈 수 없다. 서버가 /api/v1/teacher/**를
// 막지만, 화면도 미리 걸러 주는 편이 낫다.
//
// 로그인·계정 만들기·가입 신청 화면은 이 구역 안에 있지만 교사가 아닌 사람이 쓰므로 가드에서 뺀다.
// 빼지 않으면 서로 돌려보낸다. 교사가 아닌 계정은 역할에 맞는 곳(관리자 화면, 가입 신청)으로 보낸다.
//
// 학교·이름(교사 프로필)이 없으면 아무것도 만들 수 없으므로 첫 진입 화면으로 먼저 보낸다.

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useRefreshOnChange, useRefreshOnFocus } from "@/components/teacher/use-refresh";
import { TeacherCourseProvider } from "@/components/teacher/use-teacher-course";
import { useTeacherPrefetch } from "@/components/teacher/use-teacher-prefetch";
import { useFindMyPage } from "@/api/generated";
import { homeForRole } from "@/lib/supabase/client";
import { useSession } from "@/lib/use-session";

const LOGIN_PATH = "/teacher/login";
const OPEN_PATHS = new Set([LOGIN_PATH, "/teacher/signup", "/teacher/apply"]);
const WELCOME_PATH = "/teacher/welcome";

export function TeacherGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();

  // 탭이나 창으로 돌아오거나 메뉴를 옮기면 최신으로 맞춘다.
  useRefreshOnFocus();
  useRefreshOnChange(pathname);

  const isLoginPage = OPEN_PATHS.has(pathname);
  const blocked =
    session.status === "signed-out" ||
    (session.status === "signed-in" && !session.isTeacher);
  const sendTo =
    session.status === "signed-in" ? homeForRole(session.role) : LOGIN_PATH;

  const signedInTeacher = session.status === "signed-in" && session.isTeacher;
  const mypage = useFindMyPage({ query: { enabled: signedInTeacher && !isLoginPage } });
  const needsProfile = mypage.isSuccess && !mypage.data.data.profile;

  // 프로필까지 갖춘 교사에게만 켠다. 그전에는 교사 API가 막히거나 첫 진입 화면으로 보내진다.
  useTeacherPrefetch(mypage.isSuccess && !needsProfile);

  useEffect(() => {
    if (isLoginPage) return;
    if (blocked) router.replace(sendTo);
    else if (needsProfile && pathname !== WELCOME_PATH) router.replace(WELCOME_PATH);
  }, [isLoginPage, blocked, sendTo, needsProfile, pathname, router]);

  if (isLoginPage) return <>{children}</>;

  // 권한이 없을 때 children을 떼어 내면 Next가 "렌더되지 않은 구간"으로 보고
  // 네비게이션 검사를 못 한다. 그래서 늘 렌더하고, 보낼 사람만 위에서 보낸다.
  // 권한 없이 뜬 화면의 교사 API 호출은 서버가 401로 막는다.
  return <TeacherCourseProvider>{children}</TeacherCourseProvider>;
}
