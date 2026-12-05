"use client";

// 모든 교사의 문제(최근에 만든 순). 잘못 올라온 문제를 찾아 지운다.
// 교사는 학교로 거르거나, 교사 고르기 창에서 이름·이메일로 찾아 고른다.
// 고른 교사는 ?teacher=userId&name=이름으로 주소에 둔다. 교사 목록의 "문제 보기"도 같은 주소로 온다.
//
// 이미지만 있는 문제는 content가 없고 hasImage만 온다. 목록에는 이미지 주소가 없다.
// 지울 때 푼 기록도 함께 지워진다. 지금 열린 차시의 문제는 서버가 LS024로 막고, 그 문장을 그대로 보여 준다.

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Trash2 } from "lucide-react";

import { AdminShell } from "@/components/admin/admin-shell";
import { SchoolFilterDialog } from "@/components/admin/school-filter";
import { TeacherPicker } from "@/components/admin/teacher-picker";
import type { PickedSchool } from "@/components/auth/school-picker";
import { AppButton } from "@/components/app-button";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { formatDate, PAGE_SIZE } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SearchBox } from "@/components/admin/search-box";
import { useAdminRun } from "@/components/admin/use-admin-run";
import { lessonLabel } from "@/components/lesson-name";
import { EmptyState, ErrorText, LoadError, LoadingState } from "@/components/states";
import { Callout, Panel } from "@/components/surface";
import { TableBox, td, th } from "@/components/teacher/panel";
import { IconButton, TextButton, ToggleChip } from "@/components/text-action";
import { deleteQuestionByAdmin, useFindAdminQuestions } from "@/api/generated";
import type { AdminResponseQuestion, FindAdminQuestionsType } from "@/api/generated/model";

const TYPES: { value: FindAdminQuestionsType | "ALL"; label: string }[] = [
  { value: "ALL", label: "모든 유형" },
  { value: "MULTIPLE_CHOICE", label: "객관식" },
  { value: "SHORT_ANSWER", label: "주관식" },
];

const TYPE_LABEL: Record<string, string> = { MULTIPLE_CHOICE: "객관식", SHORT_ANSWER: "주관식" };

const questionText = (row: AdminResponseQuestion) =>
  row.content?.trim() || (row.hasImage ? "그림으로만 된 문제" : "내용 없음");

export function Questions() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const teacherUserId = searchParams.get("teacher") || undefined;
  const teacherName = searchParams.get("name");

  const [school, setSchool] = useState<PickedSchool | null>(null);
  const [pickingSchool, setPickingSchool] = useState(false);
  const [picking, setPicking] = useState(false);
  const schoolId = school?.id;

  const showTeacher = (teacher?: { userId?: string; name?: string }) => {
    setPage(0);
    if (!teacher?.userId) {
      router.replace(pathname);
      return;
    }
    const query = new URLSearchParams({ teacher: teacher.userId, name: teacher.name ?? "" });
    router.replace(`${pathname}?${query}`);
  };

  const [type, setType] = useState<FindAdminQuestionsType | "ALL">("ALL");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);

  const list = useFindAdminQuestions({
    schoolId,
    teacherUserId,
    type: type === "ALL" ? undefined : type,
    keyword: keyword || undefined,
    page,
    size: PAGE_SIZE,
  });
  const rows = list.data?.data.content ?? [];
  const filtered =
    Boolean(teacherUserId) || schoolId != null || type !== "ALL" || keyword !== "";

  const { run, busy, error } = useAdminRun();
  const [deleting, setDeleting] = useState<AdminResponseQuestion | null>(null);

  return (
    <AdminShell title="문제">
      <Panel>
        {teacherUserId ? (
          <Callout tone="neutral" className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <span className="font-bold">{teacherName ?? "선택한"} 선생님</span>이 만든 문제만 보고 있어요.
            </span>
            <TextButton size="sm" onClick={() => showTeacher()}>
              모든 교사의 문제 보기
            </TextButton>
          </Callout>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {school ? (
            <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary-soft px-4 font-bold text-primary-deep">
              {school.name}
              <TextButton
                size="sm"
                tone="muted"
                aria-label={`${school.name} 거르기 풀기`}
                onClick={() => {
                  setSchool(null);
                  setPage(0);
                }}
              >
                모든 학교
              </TextButton>
            </span>
          ) : null}
          <AppButton variant="outline" onClick={() => setPickingSchool(true)}>
            {school ? "다른 학교 고르기" : "학교 고르기"}
          </AppButton>
          <AppButton variant="outline" onClick={() => setPicking(true)}>
            {teacherUserId ? "다른 교사 고르기" : "교사 고르기"}
          </AppButton>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="문제 유형" className="flex flex-wrap gap-2">
            {TYPES.map((item) => (
              <ToggleChip
                key={item.value}
                pressed={type === item.value}
                onClick={() => {
                  setType(item.value);
                  setPage(0);
                }}
              >
                {item.label}
              </ToggleChip>
            ))}
          </div>
          <SearchBox
            label="문제 글로 찾기"
            placeholder="문제 글 일부로 찾기"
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
            {filtered
              ? "조건에 맞는 문제가 없어요. 학교나 교사, 유형, 찾는 글을 바꿔 보세요."
              : "교사가 문제를 만들면 여기에 보여요."}
          </EmptyState>
        ) : (
          <TableBox label="문제 목록">
            <thead>
              <tr>
                <th className={th}>문제</th>
                <th className={th}>유형</th>
                <th className={th}>수업</th>
                <th className={th}>교사</th>
                <th className={th}>만든 날</th>
                <th className={th}>
                  <span className="sr-only">삭제</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.questionId}>
                  <td className={`${td} max-w-md`}>
                    <span className={row.content ? "line-clamp-2" : "text-muted-foreground"}>
                      {questionText(row)}
                    </span>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{TYPE_LABEL[row.type ?? ""] ?? "–"}</td>
                  <td className={td}>
                    <div className="grid gap-0.5">
                      <span className="whitespace-nowrap">
                        {row.grade}학년 {row.subjectName}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {lessonLabel(row.lessonNumber, row.lessonTitle)}
                      </span>
                    </div>
                  </td>
                  <td className={td}>
                    <div className="grid gap-0.5">
                      <span className="whitespace-nowrap">{row.teacherName ?? "–"}</span>
                      <span className="text-sm text-muted-foreground">{row.schoolName}</span>
                    </div>
                  </td>
                  <td className={`${td} whitespace-nowrap tabular-nums`}>{formatDate(row.createdAt)}</td>
                  <td className={`${td} text-right`}>
                    <IconButton
                      tone="danger"
                      aria-label={`${questionText(row)} 삭제`}
                      disabled={busy}
                      onClick={() => setDeleting(row)}
                    >
                      <Trash2 className="size-4.5" aria-hidden />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableBox>
        )}

        <Pager info={list.data?.data.pageInfo} onPage={setPage} />
      </Panel>

      <SchoolFilterDialog
        open={pickingSchool}
        onOpenChange={setPickingSchool}
        onPick={(next) => {
          setPickingSchool(false);
          setSchool(next);
          setPage(0);
        }}
      />

      <TeacherPicker
        open={picking}
        onOpenChange={setPicking}
        schoolId={schoolId}
        onPick={(teacher) => {
          setPicking(false);
          showTeacher(teacher);
        }}
      />

      <ConfirmDialog
        open={deleting != null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="이 문제를 지울까요?"
        description={`${deleting ? `${deleting.teacherName ?? ""} 선생님의 ${lessonLabel(deleting.lessonNumber, deleting.lessonTitle)} 문제예요. ` : ""}학생들이 푼 기록도 함께 지워지고 점수가 다시 계산돼요. 되돌릴 수 없어요.`}
        confirmLabel="삭제"
        danger
        busy={busy}
        onConfirm={() => {
          const id = deleting?.questionId;
          setDeleting(null);
          if (id != null) void run(() => deleteQuestionByAdmin(id));
        }}
      />
    </AdminShell>
  );
}
