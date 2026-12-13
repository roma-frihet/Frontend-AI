"use client";

// 불러오는 중 · 비었음 · 실패 — 데이터가 아직 없을 때의 세 가지 모습.
// 화면마다 문장과 모양을 따로 쓰지 않고 여기 것을 쓴다.
//
// 스켈레톤(LoadingSkeleton, SkeletonBlock)은 로딩이 끝났을 때의 화면과 같은 자리·크기로 그려
// 글자가 깜빡이지 않고 채워지는 느낌을 주는 용도다. 읽는 보조기기에는 status 하나로만 알린다.

import { TextButton, TextLink } from "@/components/text-action";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-fetcher";
import { cn } from "cn";

export const LOADING_TEXT = "불러오는 중…";

export function LoadingState({ className }: { className?: string }) {
  return (
    <p role="status" className={className ?? "text-muted-foreground"}>
      {LOADING_TEXT}
    </p>
  );
}

/**
 * 최종 레이아웃과 같은 구조의 스켈레톤을 감싸는 래퍼. 화면당 하나만 둔다.
 * 안쪽 SkeletonBlock은 보조기기에서 숨기고 래퍼가 "불러오는 중…" 하나로 알린다.
 * 스켈레톤 안에 글자(라벨 등)를 두면 그 요소에 직접 aria-hidden을 단다.
 */
export function LoadingSkeleton({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div role="status" aria-label={LOADING_TEXT} className={className}>
      {children}
    </div>
  );
}

/** 스켈레톤 안의 막대 하나. 크기는 className의 h-*, w-*로 최종 모양에 맞춘다. */
export function SkeletonBlock({ className }: { className?: string }) {
  return <Skeleton aria-hidden className={cn("motion-reduce:animate-none", className)} />;
}

/**
 * 빈 화면. children에는 "무엇을 하면 채워지는지"를 적는다(DESIGN.md 글 원칙).
 * 갈 곳이 있으면 action으로 링크를 함께 둔다.
 */
export function EmptyState({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="grid gap-2">
      <p className="text-muted-foreground">{children}</p>
      {action ? <TextLink href={action.href}>{action.label}</TextLink> : null}
    </div>
  );
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {error}
    </p>
  ) : null;
}

/** 불러오기 실패를 사람이 읽는 문장으로. 서버 detail이 있으면 그것을 쓴다. */
export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.";

/** 불러오기에 실패했을 때. "불러오는 중"으로 남겨 두면 원인을 알 수 없다. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="grid gap-1">
      <ErrorText error={errorMessage(error)} />
      <TextButton size="sm" onClick={onRetry}>
        다시 불러오기
      </TextButton>
    </div>
  );
}
