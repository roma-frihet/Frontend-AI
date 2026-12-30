// 로그인·회원가입·토큰 발급은 우리 서버가 아니라 Supabase Auth가 한다.
// 서버(Kotlin)에는 여기서 받은 access_token을 Authorization 헤더로 실어 보낸다.
//
// 세션을 쿠키에 담는 @supabase/ssr의 브라우저 클라이언트를 쓴다.
// localStorage 대신 쿠키를 쓰는 이유는 나중에 서버 쪽에서도 세션을 읽을 수 있게 열어 두기 위함이다.
// (쿠키는 httpOnly가 아니다 — 브라우저가 토큰을 읽어 헤더에 붙여야 하기 때문이다.)

import { createBrowserClient } from "@supabase/ssr";
import {
  isAuthRetryableFetchError,
  type Session,
  type SupabaseClient,
} from "@supabase/supabase-js";

import { authErrorReason } from "@/lib/supabase/sign-in-error";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | undefined;

export const getSupabaseClient = () => {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_ANON_KEY가 필요합니다. .env.local을 확인하세요.",
    );
  }

  client ??= createBrowserClient(supabaseUrl, supabaseAnonKey);

  return client;
};

/**
 * 지금 로그인된 세션. 로그인 전이면 null이다.
 * 토큰이 만료됐는데 연결이 끊겨 새로 받지 못한 것은 로그아웃이 아니다. Supabase는 이때도 세션이 없다고 하므로
 * 예외로 던져 구분한다.
 */
export const readSession = async (): Promise<Session | null> => {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error && isAuthRetryableFetchError(error)) throw error;

  return data.session;
};

// 기본값(global)은 요청이 실패하면 세션을 남긴다. local은 요청 전에 이 기기의 세션부터 지우므로
// 서버 오류나 끊긴 연결에도 다음 사람에게 앞 사람의 화면이 열리지 않는다.
export const signOut = async () => {
  await getSupabaseClient().auth.signOut({ scope: "local" });
};

/** 서버가 거절한 토큰의 로그인을 끝낸다. 그사이 새로 로그인했으면 그 세션은 건드리지 않는다. */
export const endSession = async (rejectedToken: string | null) => {
  const now = await readSession();
  if ((now?.access_token ?? null) === rejectedToken) await signOut();
};

/**
 * 서버가 토큰을 거절했을 때(401) 다시 보낼 새 토큰. 받을 수 없으면 로그인을 끝내고 null을 돌려준다.
 * 연결이 끊겨 받지 못한 것이면 로그인을 끝내지 않고 예외를 던진다.
 */
export const renewAccessToken = async (rejected: Session | null): Promise<string | null> => {
  const now = await readSession();
  // 그사이 다른 사람이 로그인했으면 앞 사람의 요청을 그 사람 이름으로 다시 보내지 않는다.
  if (now?.user.id !== rejected?.user.id) return null;
  // 함께 거절된 다른 요청이 먼저 받아 두었다.
  if (now && now.access_token !== rejected?.access_token) return now.access_token;

  if (now) {
    const { data, error } = await getSupabaseClient().auth.refreshSession();
    if (error && ["connection", "unavailable"].includes(authErrorReason(error))) throw error;
    if (data.session?.user.id === now.user.id) return data.session.access_token;

    // 다른 탭이 같은 때에 새로 받았으면 이 탭이 받은 것은 버려진다. 그 탭이 저장한 토큰을 쓴다.
    const latest = await readSession();
    if (latest?.user.id === now.user.id && latest.access_token !== now.access_token) {
      return latest.access_token;
    }
  }

  await endSession(rejected?.access_token ?? null);
  return null;
};

export type SessionRole = "admin" | "teacher" | null;

/**
 * 토큰의 app_metadata.role. admin은 관리자, teacher는 교사, 없으면 학생이거나 아직 승인받지 않은
 * 교사 신청자다. 사용자가 바꿀 수 없는 영역이고, 서버도 같은 값으로 권한을 가른다.
 */
export const sessionRole = (session: Session | null): SessionRole => {
  const role = session?.user.app_metadata?.role;
  return role === "admin" || role === "teacher" ? role : null;
};

export const isTeacherSession = (session: Session | null): boolean =>
  sessionRole(session) === "teacher";

/** 로그인 직후 역할에 맞는 첫 화면. 역할이 없으면 교사 신청 상태를 본다. */
export const homeForRole = (role: SessionRole) =>
  role === "admin" ? "/admin" : role === "teacher" ? "/teacher" : "/teacher/apply";
