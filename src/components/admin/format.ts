// 관리자 화면에서 함께 쓰는 표기.

export const formatDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("ko-KR", { year: "numeric", month: "short", day: "numeric" })
    : "–";

/** 정지와 권한 해제는 이미 로그인한 기기에 바로 닿지 않는다. 확인 창에서 한 번만 알린다. */
export const TOKEN_GRACE_NOTE = "이미 로그인한 기기에서는 최대 1시간 동안 더 쓸 수 있어요.";

export const PAGE_SIZE = 20;

type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";

export const APPLICATION_STATUS: Record<ApplicationStatus, { label: string; tone: string }> = {
  PENDING: { label: "대기 중", tone: "bg-warning-soft text-foreground" },
  APPROVED: { label: "승인", tone: "bg-success-soft text-success" },
  REJECTED: { label: "반려", tone: "bg-destructive-soft text-destructive" },
  REVOKED: { label: "권한 해제", tone: "bg-secondary text-muted-foreground" },
};

export const SUSPENDED_TONE = "bg-destructive-soft text-destructive";
