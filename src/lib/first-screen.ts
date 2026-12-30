import type { SessionRole } from "@/lib/supabase/client";

/** 오류나 없는 주소에서 돌아갈 첫 화면. 역할을 모르면 보고 있던 구역으로 정한다. 로그인은 그 화면이 확인한다. */
export const firstScreen = (pathname: string, role: SessionRole = null) => {
  if (role === "admin" || (!role && pathname.startsWith("/admin"))) return "/admin";
  if (role === "teacher" || (!role && pathname.startsWith("/teacher"))) return "/teacher";
  return "/";
};
