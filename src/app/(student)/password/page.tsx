"use client";

// 임시 비밀번호로 들어왔을 때 새 비밀번호를 정하는 화면.
//
// 선생님이 비밀번호를 초기화하면 GET /student-profiles/me의 mustChangePassword가 true가 된다.
// 로그인 직후 그 값을 보고 여기로 보낸다. 바꾸면 서버가 알아서 플래그를 내린다.

import { useRouter } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { NewPasswordForm } from "@/components/student/new-password-form";

export default function ChangePasswordPage() {
  const router = useRouter();

  return (
    <AuthShell
      badge="학생"
      title="새 비밀번호를 정해 주세요"
      greeting="새 열쇠를 만들어요!"
      pose="key"
      description="안전을 위해 새 비밀번호를 정해 주세요."
    >
      <NewPasswordForm submitLabel="비밀번호 바꾸고 시작하기" onDone={() => router.replace("/")} />
    </AuthShell>
  );
}
