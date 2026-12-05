"use client";

// 교사 가입 신청. 기본은 대기 목록이고 오래 기다린 신청이 위에 온다(서버 정렬).
// 반려 사유는 신청자에게 그대로 보인다.

import { useState } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { APPLICATION_STATUS, formatDate, PAGE_SIZE } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { ReasonDialog } from "@/components/admin/reason-dialog";
import { useAdminRun } from "@/components/admin/use-admin-run";
import { AppButton } from "@/components/app-button";
import { EmptyState, ErrorText, LoadError, LoadingState } from "@/components/states";
import { Chip, Panel } from "@/components/surface";
import { TableBox, td, th } from "@/components/teacher/panel";
import { ToggleChip } from "@/components/text-action";
import {
  approveTeacherApplication,
  rejectTeacherApplication,
  useFindTeacherApplications,
} from "@/api/generated";
import type {
  AdminResponseTeacherApplication,
  FindTeacherApplicationsStatus,
} from "@/api/generated/model";

const FILTERS: { value: FindTeacherApplicationsStatus | "ALL"; label: string }[] = [
  { value: "PENDING", label: "대기 중" },
  { value: "REJECTED", label: "반려" },
  { value: "REVOKED", label: "권한 해제" },
  { value: "APPROVED", label: "승인" },
  { value: "ALL", label: "전체" },
];

export function Applications() {
  const [filter, setFilter] = useState<FindTeacherApplicationsStatus | "ALL">("PENDING");
  const [page, setPage] = useState(0);
  const list = useFindTeacherApplications({
    status: filter === "ALL" ? undefined : filter,
    page,
    size: PAGE_SIZE,
  });
  const rows = list.data?.data.content ?? [];

  const { run, busy, error } = useAdminRun();
  const [rejecting, setRejecting] = useState<AdminResponseTeacherApplication | null>(null);

  return (
    <AdminShell title="교사 가입 신청" description="학교와 이름을 확인하고 승인하면 바로 교사 화면을 쓸 수 있어요.">
      <Panel>
        <div role="group" aria-label="신청 상태" className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <ToggleChip
              key={item.value}
              pressed={filter === item.value}
              onClick={() => {
                setFilter(item.value);
                setPage(0);
              }}
            >
              {item.label}
            </ToggleChip>
          ))}
        </div>

        <ErrorText error={error} />

        {list.isPending ? (
          <LoadingState />
        ) : list.isError ? (
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState>
            {filter === "PENDING"
              ? "기다리는 신청이 없어요. 새 신청이 오면 여기에 보여요."
              : "이 상태의 신청이 없어요."}
          </EmptyState>
        ) : (
          <TableBox label="교사 가입 신청 목록">
            <thead>
              <tr>
                <th className={th}>이름</th>
                <th className={th}>학교</th>
                <th className={th}>이메일</th>
                <th className={th}>신청한 날</th>
                <th className={th}>상태</th>
                <th className={th}>
                  <span className="sr-only">처리</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const status = row.status ? APPLICATION_STATUS[row.status] : null;
                const canApprove = row.status !== "APPROVED";
                return (
                  <tr key={row.id}>
                    <td className={`${td} font-bold whitespace-nowrap`}>{row.name}</td>
                    <td className={`${td} whitespace-nowrap`}>{row.schoolName}</td>
                    <td className={`${td} whitespace-nowrap`}>{row.email}</td>
                    <td className={`${td} whitespace-nowrap tabular-nums`}>
                      {formatDate(row.createdAt)}
                    </td>
                    <td className={td}>
                      <div className="grid gap-1">
                        {status ? <Chip tone={status.tone}>{status.label}</Chip> : null}
                        {row.status === "REJECTED" && row.rejectReason ? (
                          <span className="text-sm text-muted-foreground">{row.rejectReason}</span>
                        ) : null}
                      </div>
                    </td>
                    <td className={td}>
                      <div className="flex justify-end gap-2 whitespace-nowrap">
                        {canApprove ? (
                          <AppButton
                            disabled={busy}
                            onClick={() => void run(() => approveTeacherApplication(row.id!))}
                          >
                            {row.status === "PENDING" ? "승인" : "다시 승인"}
                          </AppButton>
                        ) : null}
                        {row.status === "PENDING" ? (
                          <AppButton variant="outline" disabled={busy} onClick={() => setRejecting(row)}>
                            반려
                          </AppButton>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableBox>
        )}

        <Pager info={list.data?.data.pageInfo} onPage={setPage} />
      </Panel>

      <ReasonDialog
        open={rejecting != null}
        onOpenChange={(open) => !open && setRejecting(null)}
        title={`${rejecting?.name ?? ""} 선생님의 신청을 반려할까요?`}
        description="적은 사유는 신청한 분에게 그대로 보여요. 고쳐서 다시 신청할 수 있어요."
        label="반려 사유"
        placeholder="예: 학교 이메일로 다시 신청해 주세요."
        confirmLabel="반려"
        danger
        busy={busy}
        onConfirm={(reason) => {
          const target = rejecting;
          setRejecting(null);
          if (target?.id != null) void run(() => rejectTeacherApplication(target.id!, { reason }));
        }}
      />
    </AdminShell>
  );
}
