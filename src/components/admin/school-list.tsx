"use client";

// 관리자 학교 목록. NEIS에서 받아 둔 전국 학교를 이름, 지역 순으로 본다.
// 기본은 운영 중인 학교만 보고, "폐교 포함"을 켜면 폐교한 학교도 함께 본다.
// 교사·학생이 있는 학교는 그 수를 누르면 그 학교로 거른 교사·학생 목록으로 간다.

import { useState } from "react";

import { PAGE_SIZE } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { SearchBox } from "@/components/admin/search-box";
import { AppSelect } from "@/components/app-select";
import { SCHOOL_KIND_LABEL } from "@/components/auth/school-picker";
import { EmptyState, LoadError, LoadingState } from "@/components/states";
import { Chip, Panel } from "@/components/surface";
import { TableBox, td, th } from "@/components/teacher/panel";
import { TextLink, ToggleChip } from "@/components/text-action";
import { useFindAdminSchoolRegions, useFindAdminSchools } from "@/api/generated";
import type { AdminResponseSchool, FindAdminSchoolsKind } from "@/api/generated/model";

const ALL = "all";

const KIND_ITEMS = [
  { value: ALL, label: "모든 학교급" },
  ...Object.entries(SCHOOL_KIND_LABEL).map(([value, label]) => ({ value, label })),
];

export function SchoolList() {
  const [keyword, setKeyword] = useState("");
  const [region, setRegion] = useState(ALL);
  const [kind, setKind] = useState(ALL);
  const [withClosed, setWithClosed] = useState(false);
  const [page, setPage] = useState(0);

  const regions = useFindAdminSchoolRegions();
  const regionItems = [
    { value: ALL, label: "모든 지역" },
    ...(regions.data?.data ?? []).map((name) => ({ value: name, label: name })),
  ];

  const list = useFindAdminSchools({
    keyword: keyword || undefined,
    region: region === ALL ? undefined : region,
    kind: kind === ALL ? undefined : (kind as FindAdminSchoolsKind),
    // 비우면 전체, false면 운영 중인 학교만이다.
    closed: withClosed ? undefined : false,
    page,
    size: PAGE_SIZE,
  });
  const rows = list.data?.data.content ?? [];
  const total = list.data?.data.pageInfo?.totalElements;

  const change = (apply: () => void) => {
    apply();
    setPage(0);
  };

  return (
    <Panel>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">학교</h2>
        {total != null ? (
          <span className="text-sm text-muted-foreground tabular-nums">
            {total.toLocaleString("ko-KR")}곳
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <label htmlFor="admin-school-region" className="sr-only">
          지역
        </label>
        <AppSelect
          id="admin-school-region"
          items={regionItems}
          value={region}
          onValueChange={(value) => change(() => setRegion(value))}
          placeholder="지역"
          className="w-auto min-w-36"
        />
        <label htmlFor="admin-school-kind" className="sr-only">
          학교급
        </label>
        <AppSelect
          id="admin-school-kind"
          items={KIND_ITEMS}
          value={kind}
          onValueChange={(value) => change(() => setKind(value))}
          placeholder="학교급"
          className="w-auto min-w-32"
        />
        <ToggleChip
          pressed={withClosed}
          className="min-h-11"
          onClick={() => change(() => setWithClosed((on) => !on))}
        >
          폐교 포함
        </ToggleChip>
        <SearchBox
          label="학교 이름으로 찾기"
          placeholder="학교 이름 일부로 찾기"
          onSearch={(value) => change(() => setKeyword(value))}
        />
      </div>

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <LoadError error={list.error} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState>
          {keyword || region !== ALL || kind !== ALL
            ? "조건에 맞는 학교가 없어요. 지역이나 학교급, 이름을 바꿔 보세요."
            : "학교가 없어요. 위에서 지금 동기화하면 전국 학교를 받아 와요."}
        </EmptyState>
      ) : (
        <TableBox label="학교 목록">
          <thead>
            <tr>
              <th className={th}>학교</th>
              <th className={th}>학교급</th>
              <th className={th}>지역</th>
              <th className={`${th} text-right`}>교사</th>
              <th className={`${th} text-right`}>학생</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className={td}>
                  <div className="grid gap-0.5">
                    <span className="flex flex-wrap items-center gap-2 font-bold">
                      {row.name}
                      {row.isClosed ? (
                        <Chip tone="bg-secondary text-muted-foreground">폐교</Chip>
                      ) : null}
                    </span>
                    {row.address ? (
                      <span className="text-sm text-muted-foreground">{row.address}</span>
                    ) : null}
                  </div>
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  {SCHOOL_KIND_LABEL[row.kind ?? ""] ?? "–"}
                </td>
                <td className={`${td} whitespace-nowrap`}>{row.region}</td>
                <td className={`${td} text-right tabular-nums`}>
                  <CountLink row={row} count={row.teacherCount} path="/admin/teachers" what="교사" />
                </td>
                <td className={`${td} text-right tabular-nums`}>
                  <CountLink row={row} count={row.studentCount} path="/admin/students" what="학생" />
                </td>
              </tr>
            ))}
          </tbody>
        </TableBox>
      )}

      <Pager info={list.data?.data.pageInfo} onPage={setPage} />
    </Panel>
  );
}

/** 사람이 있으면 그 학교로 거른 목록으로 가는 링크, 없으면 0만 보여 준다. */
function CountLink({
  row,
  count,
  path,
  what,
}: {
  row: AdminResponseSchool;
  count?: number;
  path: string;
  what: string;
}) {
  const n = count ?? 0;
  if (n === 0 || row.id == null) return <span className="text-muted-foreground">0</span>;
  return (
    <TextLink
      size="sm"
      href={{ pathname: path, query: { school: row.id, schoolName: row.name ?? "" } }}
      aria-label={`${row.name} ${what} ${n}명 보기`}
      className="justify-end"
    >
      {n.toLocaleString("ko-KR")}명
    </TextLink>
  );
}
