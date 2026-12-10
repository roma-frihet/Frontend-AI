"use client";

// 학교 목록 동기화. 서버가 NEIS에서 전국 학교를 받아 우리 학교 목록을 맞춘다
// (새 학교는 더하고, 폐교한 학교는 검색에서 뺀다). 정해진 때 자동으로도 돈다.
//
// 한 번에 5~20초 걸린다. 누르는 동안 버튼을 끄고, 끝나면 마지막 결과를 새로 받는다.
// 키가 없으면 SC003, 이미 도는 중이면 SC004, NEIS 장애면 SC001이다. 서버 안내를 그대로 보여 준다.
// 다른 관리자가 받고 있으면 마지막 결과가 RUNNING(끝난 시각 없음)이다. 그동안은 버튼을 막고, 끝날 때까지 몇 초마다 다시 본다.

import { RefreshCw } from "lucide-react";

import { AdminShell } from "@/components/admin/admin-shell";
import { SchoolList } from "@/components/admin/school-list";
import { useAdminRun } from "@/components/admin/use-admin-run";
import { AppButton } from "@/components/app-button";
import { ErrorText, LoadError, LoadingState } from "@/components/states";
import { Callout, Chip, Panel } from "@/components/surface";
import { syncSchools, useFindLatestSchoolSync } from "@/api/generated";

const RUNNING_REFRESH_MS = 3000;

const formatDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "–";

export function SchoolSync() {
  const latest = useFindLatestSchoolSync({
    query: {
      refetchInterval: (query) =>
        query.state.data?.data.latest?.status === "RUNNING" ? RUNNING_REFRESH_MS : false,
    },
  });
  const sync = latest.data?.data.latest ?? null;
  const { run, busy, error } = useAdminRun();
  const failed = sync?.status === "FAILED";
  const running = sync?.status === "RUNNING";

  return (
    <AdminShell
      title="학교 목록"
      description="NEIS에서 전국 학교를 받아 학교 검색 목록을 맞춰요. 정해진 때 자동으로도 맞춰요."
    >
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-1">
            <h2 className="text-lg font-bold">마지막 동기화</h2>
            {latest.isPending ? null : running && !busy ? (
              <p className="text-muted-foreground">
                {sync?.trigger === "SCHEDULER" ? "자동 동기화가" : "다른 관리자가"}{" "}
                {formatDateTime(sync?.startedAt)}부터 학교 목록을 받는 중이에요. 끝나면 여기에 결과가 나와요.
              </p>
            ) : sync ? (
              <p className="text-muted-foreground">
                {formatDateTime(sync.finishedAt)}에 {sync.trigger === "ADMIN" ? "관리자가" : "자동으로"}{" "}
                맞췄어요.
              </p>
            ) : (
              <p className="text-muted-foreground">
                아직 동기화한 적이 없어요. 지금 동기화하면 전국 학교를 받아 와요.
              </p>
            )}
          </div>
          <AppButton disabled={busy || running} onClick={() => void run(() => syncSchools())}>
            <RefreshCw
              className={busy || running ? "size-4 motion-safe:animate-spin" : "size-4"}
              aria-hidden
            />
            {busy || running ? "동기화하는 중…" : "지금 동기화"}
          </AppButton>
        </div>

        {busy ? (
          <p role="status" className="text-sm text-muted-foreground">
            길면 20초쯤 걸려요. 이 화면을 그대로 두세요.
          </p>
        ) : null}
        <ErrorText error={error} />

        {latest.isPending ? (
          <LoadingState />
        ) : latest.isError ? (
          <LoadError error={latest.error} onRetry={() => void latest.refetch()} />
        ) : sync && !running ? (
          <div className="grid gap-3">
            <Chip tone={failed ? "bg-destructive-soft text-destructive" : "bg-success-soft text-success"}>
              {failed ? "실패" : "성공"}
            </Chip>
            {failed ? (
              <Callout tone="danger">
                <p>{sync.errorMessage || "이유를 알 수 없어요. 잠시 뒤 다시 동기화해 주세요."}</p>
              </Callout>
            ) : (
              <dl className="m-0 grid gap-3 sm:grid-cols-3">
                <Count label="NEIS에서 받은 학교" value={sync.fetchedCount} />
                <Count label="새로 더한 학교" value={sync.createdCount} />
                <Count label="폐교로 뺀 학교" value={sync.closedCount} />
              </dl>
            )}
          </div>
        ) : null}
      </Panel>

      <SchoolList />
    </AdminShell>
  );
}

function Count({ label, value }: { label: string; value?: number }) {
  return (
    <Callout tone="outline">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="m-0 text-2xl font-extrabold tabular-nums">
        {(value ?? 0).toLocaleString("ko-KR")}곳
      </dd>
    </Callout>
  );
}
