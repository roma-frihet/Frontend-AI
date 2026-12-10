"use client";

// 교사 목록. 권한 해제, 다시 승인, 계정 정지를 여기서 한다.
//
// 권한을 해제해도 수업·반·기록은 그대로 남는다. 다시 권한을 주려면 그 교사의 신청(applicationId)을 승인한다.
// 신청 기능 전에 등록한 교사는 email과 applicationId가 없다. 권한을 해제하면 그때 신청 기록이 생긴다.

import { useState } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { APPLICATION_STATUS, PAGE_SIZE, SUSPENDED_TONE, TOKEN_GRACE_NOTE } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SchoolFilter, useSchoolFilter } from "@/components/admin/school-filter";
import { SearchBox } from "@/components/admin/search-box";
import { useSuspension } from "@/components/admin/suspension";
import { useAdminRun } from "@/components/admin/use-admin-run";
import { AppButton } from "@/components/app-button";
import { EmptyState, ErrorText, LoadError, LoadingState } from "@/components/states";
import { Chip, Panel } from "@/components/surface";
import { TableBox, td, th } from "@/components/teacher/panel";
import { TextLink } from "@/components/text-action";
import { approveTeacherApplication, revokeTeacher, useFindAdminTeachers } from "@/api/generated";
import type { AdminResponseTeacher } from "@/api/generated/model";

export function Teachers() {
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const { schoolId } = useSchoolFilter();
  const list = useFindAdminTeachers({
    schoolId,
    keyword: keyword || undefined,
    page,
    size: PAGE_SIZE,
  });
  const rows = list.data?.data.content ?? [];

  const { run, busy, error } = useAdminRun();
  const suspension = useSuspension(run, busy);
  const [revoking, setRevoking] = useState<AdminResponseTeacher | null>(null);

  return (
    <AdminShell title="교사">
      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <SchoolFilter label="고른 학교의 교사만 보여요." onChange={() => setPage(0)} />
          <SearchBox
            label="교사 이름이나 이메일로 찾기"
            placeholder="이름이나 이메일로 찾기"
            onSearch={(value) => {
              setKeyword(value);
              setPage(0);
            }}
          />
        </div>

        <ErrorText error={error} />

        {list.isPending ? (
          <LoadingState />
        ) : list.isError ? (
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState>
            {keyword || schoolId != null
              ? "조건에 맞는 교사가 없어요. 학교나 이름, 이메일을 바꿔 보세요."
              : "가입 신청을 승인하면 교사가 여기에 보여요."}
          </EmptyState>
        ) : (
          <TableBox label="교사 목록">
            <thead>
              <tr>
                <th className={th}>이름</th>
                <th className={th}>학교</th>
                <th className={th}>이메일</th>
                <th className={`${th} text-right`}>수업</th>
                <th className={th}>상태</th>
                <th className={th}>
                  <span className="sr-only">처리</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const revoked = row.status === "REVOKED";
                const status = row.status ? APPLICATION_STATUS[row.status] : null;
                return (
                  <tr key={row.userId}>
                    <td className={`${td} font-bold whitespace-nowrap`}>{row.name}</td>
                    <td className={`${td} whitespace-nowrap`}>{row.schoolName}</td>
                    <td className={`${td} whitespace-nowrap`}>{row.email ?? "–"}</td>
                    <td className={`${td} text-right tabular-nums`}>{row.courseCount ?? 0}</td>
                    <td className={td}>
                      <div className="flex flex-wrap gap-1">
                        {revoked && status ? <Chip tone={status.tone}>{status.label}</Chip> : null}
                        {row.isSuspended ? <Chip tone={SUSPENDED_TONE}>정지</Chip> : null}
                        {!revoked && !row.isSuspended ? (
                          <Chip tone={APPLICATION_STATUS.APPROVED.tone}>교사</Chip>
                        ) : null}
                      </div>
                    </td>
                    <td className={td}>
                      <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                        <TextLink
                          size="sm"
                          href={{
                            pathname: "/admin/questions",
                            query: { teacher: row.userId, name: row.name },
                          }}
                          className="whitespace-nowrap"
                        >
                          문제 보기
                        </TextLink>
                        {revoked ? (
                          row.applicationId != null ? (
                            <AppButton
                              disabled={busy}
                              onClick={() => void run(() => approveTeacherApplication(row.applicationId!))}
                            >
                              다시 승인
                            </AppButton>
                          ) : null
                        ) : (
                          <AppButton variant="outline" disabled={busy} onClick={() => setRevoking(row)}>
                            권한 해제
                          </AppButton>
                        )}
                        <AppButton
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            suspension.open({
                              userId: row.userId!,
                              name: `${row.name} 선생님`,
                              isSuspended: Boolean(row.isSuspended),
                            })
                          }
                        >
                          {row.isSuspended ? "정지 풀기" : "정지"}
                        </AppButton>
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

      <ConfirmDialog
        open={revoking != null}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={`${revoking?.name ?? ""} 선생님의 교사 권한을 해제할까요?`}
        description={`수업과 반, 기록은 그대로 남고 나중에 다시 승인할 수 있어요. ${TOKEN_GRACE_NOTE}`}
        confirmLabel="권한 해제"
        danger
        busy={busy}
        onConfirm={() => {
          const userId = revoking?.userId;
          setRevoking(null);
          if (userId) void run(() => revokeTeacher(userId));
        }}
      />
      {suspension.dialogs}
    </AdminShell>
  );
}
