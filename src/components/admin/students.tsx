"use client";

// 학생 목록(학교, 학번 순). 비밀번호 초기화와 계정 정지를 여기서 한다.
// 임시 비밀번호는 교사 화면과 같이 한 번만 내려온다.

import { useState } from "react";

import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminShell } from "@/components/admin/admin-shell";
import { PAGE_SIZE, SUSPENDED_TONE } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SchoolFilter, useSchoolFilter } from "@/components/admin/school-filter";
import { SearchBox } from "@/components/admin/search-box";
import { useSuspension } from "@/components/admin/suspension";
import { useAdminRun } from "@/components/admin/use-admin-run";
import { AppButton } from "@/components/app-button";
import { AppSelect } from "@/components/app-select";
import { EmptyState, ErrorText, LoadError, LoadingState } from "@/components/states";
import { Chip, Panel } from "@/components/surface";
import { TemporaryPassword } from "@/components/teacher/classroom/student-panel";
import { TableBox, td, th } from "@/components/teacher/panel";
import { resetStudentPasswordByAdmin, useFindAdminStudents } from "@/api/generated";
import type { AdminResponseStudent } from "@/api/generated/model";
import { STUDENT_GRADE_MAX, STUDENT_GRADE_MIN } from "@/lib/student-login";

const ALL = "all";
const GRADE_ITEMS = [
  { value: ALL, label: "모든 학년" },
  ...Array.from({ length: STUDENT_GRADE_MAX - STUDENT_GRADE_MIN + 1 }, (_, i) => {
    const grade = STUDENT_GRADE_MIN + i;
    return { value: String(grade), label: `${grade}학년` };
  }),
];
const CLASS_ITEMS = [
  { value: ALL, label: "모든 반" },
  ...Array.from({ length: 15 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}반` })),
];

export function Students() {
  const [grade, setGrade] = useState(ALL);
  const [classNumber, setClassNumber] = useState(ALL);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);

  const { schoolId } = useSchoolFilter();
  const list = useFindAdminStudents({
    schoolId,
    grade: grade === ALL ? undefined : Number(grade),
    classNumber: classNumber === ALL ? undefined : Number(classNumber),
    keyword: keyword || undefined,
    page,
    size: PAGE_SIZE,
  });
  const rows = list.data?.data.content ?? [];
  const filtered = schoolId != null || grade !== ALL || classNumber !== ALL || keyword !== "";

  const { run, busy, error } = useAdminRun();
  const suspension = useSuspension(run, busy);
  const [resetting, setResetting] = useState<AdminResponseStudent | null>(null);
  const [password, setPassword] = useState<{ name: string; value: string } | null>(null);

  const changeFilter = (apply: () => void) => {
    apply();
    setPage(0);
  };

  return (
    <AdminShell title="학생">
      <Panel>
        <div className="flex flex-wrap gap-2">
          <SchoolFilter label="고른 학교의 학생만 보여요." onChange={() => setPage(0)} />
          <label htmlFor="admin-grade" className="sr-only">
            학년
          </label>
          <AppSelect
            id="admin-grade"
            items={GRADE_ITEMS}
            value={grade}
            onValueChange={(value) => changeFilter(() => setGrade(value))}
            placeholder="학년"
            className="w-auto min-w-32"
          />
          <label htmlFor="admin-class" className="sr-only">
            반
          </label>
          <AppSelect
            id="admin-class"
            items={CLASS_ITEMS}
            value={classNumber}
            onValueChange={(value) => changeFilter(() => setClassNumber(value))}
            placeholder="반"
            className="w-auto min-w-28"
          />
          <SearchBox
            label="학생 이름으로 찾기"
            placeholder="이름 일부로 찾기"
            onSearch={(value) => changeFilter(() => setKeyword(value))}
          />
        </div>

        <ErrorText error={error} />

        {password ? <TemporaryPassword name={password.name} value={password.value} /> : null}

        {list.isPending ? (
          <LoadingState />
        ) : list.isError ? (
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState>
            {filtered
              ? "조건에 맞는 학생이 없어요. 학교나 학년, 반, 이름을 바꿔 보세요."
              : "학생이 가입하면 여기에 보여요."}
          </EmptyState>
        ) : (
          <TableBox label="학생 목록">
            <thead>
              <tr>
                <th className={th}>학번</th>
                <th className={th}>이름</th>
                <th className={th}>학교</th>
                <th className={th}>상태</th>
                <th className={th}>
                  <span className="sr-only">처리</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId}>
                  <td className={`${td} tabular-nums`}>{row.studentNumber}</td>
                  <td className={`${td} font-bold whitespace-nowrap`}>{row.name}</td>
                  <td className={`${td} whitespace-nowrap`}>{row.schoolName}</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {row.isSuspended ? <Chip tone={SUSPENDED_TONE}>정지</Chip> : null}
                      {row.mustChangePassword ? (
                        <Chip tone="bg-warning-soft text-foreground">임시 비밀번호</Chip>
                      ) : null}
                      {!row.isSuspended && !row.mustChangePassword ? (
                        <span className="text-muted-foreground">–</span>
                      ) : null}
                    </div>
                  </td>
                  <td className={td}>
                    <div className="flex justify-end gap-2 whitespace-nowrap">
                      <AppButton variant="outline" disabled={busy} onClick={() => setResetting(row)}>
                        비밀번호 초기화
                      </AppButton>
                      <AppButton
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          suspension.open({
                            userId: row.userId!,
                            name: `${row.studentNumber} ${row.name}`,
                            isSuspended: Boolean(row.isSuspended),
                          })
                        }
                      >
                        {row.isSuspended ? "정지 풀기" : "정지"}
                      </AppButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        )}

        <Pager info={list.data?.data.pageInfo} onPage={setPage} />
      </Panel>

      <ConfirmDialog
        open={resetting != null}
        onOpenChange={(open) => !open && setResetting(null)}
        title={`${resetting?.studentNumber ?? ""} ${resetting?.name ?? ""} 학생의 비밀번호를 초기화할까요?`}
        description="지금 비밀번호로는 로그인할 수 없게 돼요. 새 임시 비밀번호는 한 번만 보여요."
        confirmLabel="초기화"
        busy={busy}
        onConfirm={() => {
          const target = resetting;
          setResetting(null);
          if (!target?.userId) return;
          setPassword(null);
          void run(async () => {
            const { data } = await resetStudentPasswordByAdmin(target.userId!);
            setPassword({ name: target.name ?? "", value: data.temporaryPassword ?? "" });
          });
        }}
      />
      {suspension.dialogs}
    </AdminShell>
  );
}
