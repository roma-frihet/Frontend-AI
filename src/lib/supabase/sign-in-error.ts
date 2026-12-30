// Supabase 로그인·가입 실패의 원인을 가린다. 학생과 교사 화면이 함께 쓴다.
//
// 연결이 끊기거나 서버가 멈춰도 Supabase는 예외를 던지지 않고 error로 돌려준다.
// 그걸 비밀번호 오류로 안내하면 맞는 비밀번호를 계속 고치게 된다.

import type { AuthError } from "@supabase/supabase-js";

type Reason = "banned" | "unavailable" | "connection" | "taken" | "other";

export const authErrorReason = (error: Pick<AuthError, "code" | "status">): Reason => {
  if (error.code === "user_banned") return "banned";
  if (error.code === "user_already_exists" || error.code === "email_exists") return "taken";
  // 연결 실패는 status가 0이거나 비어 있다.
  if (!error.status) return "connection";
  if (error.status === 429 || error.status >= 500) return "unavailable";
  return "other";
};

/** 로그인 실패 안내. 사용자가 할 일이 다를 때만 문구를 나눈다. 계정 없음과 비밀번호 틀림은 구분해 주지 않는다(invalid 하나로 말한다). */
export const signInErrorMessage = (
  error: Pick<AuthError, "code" | "status">,
  { banned, invalid }: { banned: string; invalid: string },
) => {
  switch (authErrorReason(error)) {
    case "banned":
      return banned;
    case "connection":
      return "인터넷 연결을 확인하고 다시 시도해 주세요.";
    case "unavailable":
      return "지금은 로그인할 수 없어요. 잠시 뒤 다시 시도해 주세요.";
    default:
      return invalid;
  }
};
