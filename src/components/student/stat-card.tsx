// 목업의 .card.stat — 아이콘 제목 + 큰 숫자 + 진행 막대.

import { Panel } from "@/components/surface";
import { cn } from "cn";

export function StatCard({
  icon,
  title,
  value,
  unit,
  ratio,
  tone = "primary",
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  unit?: string;
  /** 0~1. 없으면 막대를 그리지 않는다 */
  ratio?: number | null;
  /** 연보라는 "반 평균"처럼 내 값과 견주는 값에만 쓴다 */
  tone?: "primary" | "compare";
}) {
  return (
    <Panel className="content-start gap-3">
      <div
        className={cn(
          "flex items-center gap-2.5 font-bold",
          tone === "primary" ? "text-primary-deep" : "text-accent-deep",
        )}
      >
        {icon}
        <span className="text-foreground">{title}</span>
      </div>

      <div className="flex flex-wrap items-baseline gap-1.5">
        <b className="text-3xl leading-tight font-extrabold tracking-tight tabular-nums">
          {value}
        </b>
        {unit ? (
          <span className="text-sm text-muted-foreground">{unit}</span>
        ) : null}
      </div>

      {typeof ratio === "number" ? (
        <div className="h-4 overflow-hidden rounded-full border-2 border-border bg-secondary">
          <span
            className={cn(
              "block h-full rounded-full",
              tone === "primary" ? "bg-primary" : "bg-accent-strong",
            )}
            style={{ width: `${Math.round(Math.min(Math.max(ratio, 0), 1) * 100)}%` }}
          />
        </div>
      ) : null}
    </Panel>
  );
}
