// 없는 주소로 들어왔을 때.

import { AuthShell } from "@/components/auth/auth-shell";
import { FirstScreenLink } from "@/components/first-screen-link";

export default function NotFound() {
  return (
    <AuthShell title="없는 주소예요" description="주소를 다시 확인하거나 처음 화면으로 가 주세요.">
      <FirstScreenLink />
    </AuthShell>
  );
}
