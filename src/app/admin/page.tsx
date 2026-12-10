import { Applications } from "@/components/admin/applications";

// 관리자 가드는 로그인 확인 중이거나 다른 계정이면 이 페이지 대신 안내를 그린다. 그래서 instant 검사에서 뺀다.
export const instant = false;

export default function AdminHomePage() {
  return <Applications />;
}
