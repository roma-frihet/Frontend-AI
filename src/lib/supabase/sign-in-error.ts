// Supabase 로그인·가입 실패의 원인을 가린다. 학생과 교사 화면이 함께 쓴다.
//
// 연결이 끊기거나 서버가 멈춰도 Supabase는 예외를 던지지 않고 error로 돌려준다.
// 그걸 비밀번호 오류로 안내하면 맞는 비밀번호를 계속 고치게 된다.

import type { AuthError } from "@supabase/supabase-js";

type Reason = "banned" | "busy" | "connection" | "taken" | "other";

export const authErrorReason = (error: Pick<AuthError, "code" | "status">): Reason => {
  if (error.code === "user_banned") return "banned";
  if (error.code === "user_already_exists" || error.code === "email_exists") return "taken";
  if (error.status === 429) return "busy";
  // 연결 실패는 status가 0이거나 비어 있다.
  if (!error.status || error.status >= 500) return "connection";
  return "other";
};

/** 로그인 실패 안내. 계정 없음과 비밀번호 틀림은 구분해 주지 않는다(invalid 하나로 말한다). */
export const signInErrorMessage = (
  error: Pick<AuthError, "code" | "status">,
  { banned, invalid }: { banned: string; invalid: string },
) => {
  switch (authErrorReason(error)) {
    case "banned":
      return banned;
    case "busy":
      return "지금은 로그인이 몰려 있어요. 잠시 뒤에 다시 눌러 주세요.";
    case "connection":
      return "연결이 불안정해 로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.";
    default:
      return invalid;
  }
};
