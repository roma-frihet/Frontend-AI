// 관리자 구역의 레이아웃. 교사 구역처럼 로그인 여부를 브라우저에서 판단하므로
// instant 검사에서 빼고, 가드는 클라이언트 컴포넌트로 따로 둔다.

import { AdminGuard } from "@/components/admin/admin-guard";

export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminGuard>{children}</AdminGuard>;
}
