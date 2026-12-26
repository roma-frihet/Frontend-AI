"use client";

// 학교 찾기와 고르기. 학교는 NEIS에서 찾는다(GET /api/v1/schools, 로그인 전에도 부른다).
//
// 같은 이름의 학교가 지역마다 있으니 학교급과 주소를 함께 보여 준다.
// 고르는 순간 POST /api/v1/schools로 우리 학교 id를 받는다. 처음 고르는 학교는 그때 저장된다.
// 그 id로 학번 이메일을 만들고 가입 정보·교사 신청·수업 만들기에 넘긴다.
//
// includeClosed면 폐교한 학교도 찾고 "(폐교)"를 붙인다. 폐교한 학교 학생도 로그인은 해야 해서 학생 로그인에서만 켠다.
// 동기화 뒤에는 목록에 없는 코드를 고르면 404다. 그때는 다시 검색하라고 안내한다.
//
// register=false면 저장하지 않고 이미 저장된 학교(id가 있는 결과)만 고른다(관리자 필터처럼 찾기만 할 때).

import { useEffect, useState } from "react";
import { Search } from "lucide-react";

import { AppInput } from "@/components/app-field";
import { ErrorText, LoadingState } from "@/components/states";
import { TextButton } from "@/components/text-action";
import { registerSchool, useFindSchools } from "@/api/generated";
import type { SchoolResponseSearchResult } from "@/api/generated/model";
import { ApiError } from "@/lib/api-fetcher";
import { useResetOnLeave } from "@/lib/use-reset-on-leave";
import { cn } from "cn";

const MIN_KEYWORD = 2;
const TYPING_GAP_MS = 300;

export const SCHOOL_KIND_LABEL: Record<string, string> = {
  ELEMENTARY: "초등학교",
  MIDDLE: "중학교",
  HIGH: "고등학교",
  SPECIAL: "특수학교",
  OTHER: "각종학교",
};

/** 고른 학교. 화면에 다시 보여 줄 때 쓰는 값만 들고 있다. */
export type PickedSchool = {
  id: number;
  name: string;
  kind?: string;
  region?: string;
  address?: string | null;
};

/** 같은 이름을 가를 수 있게 주소를, 없으면 시도를 보여 준다. */
export const schoolPlace = (school: { region?: string; address?: string | null }) =>
  school.address || school.region || "";

export function SchoolPicker({
  value,
  onChange,
  register = true,
  includeClosed = false,
}: {
  /** 고른 학교. 없으면 null */
  value: PickedSchool | null;
  onChange: (school: PickedSchool | null) => void;
  register?: boolean;
  /** 폐교한 학교도 찾는다(학생 로그인) */
  includeClosed?: boolean;
}) {
  // 고른 학교가 있으면 그것을 보여 준다. 다른 학교를 찾겠다고 눌렀을 때만 검색을 다시 연다.
  // (기억해 둔 학교처럼 value가 나중에 채워져도 카드로 보이게 상태로 들고 있지 않는다.)
  const [searching, setSearching] = useState(false);

  // 다른 학교를 찾다 떠나면 고른 학교가 보이는 처음 모습으로 되돌린다.
  useResetOnLeave(() => setSearching(false));

  if (value && !searching) {
    return (
      <div className="grid gap-2">
        <div className="grid gap-0.5 rounded-md border border-primary bg-primary-soft px-3.5 py-3">
          <span className="font-bold text-primary-deep">{value.name}</span>
          <span className="text-sm text-muted-foreground">
            {[SCHOOL_KIND_LABEL[value.kind ?? ""], schoolPlace(value)].filter(Boolean).join(", ")}
          </span>
        </div>
        <TextButton size="sm" onClick={() => setSearching(true)}>
          다른 학교 찾기
        </TextButton>
      </div>
    );
  }

  return (
    <SchoolSearch
      register={register}
      includeClosed={includeClosed}
      onPick={(school) => {
        onChange(school);
        setSearching(false);
      }}
      onCancel={value ? () => setSearching(false) : undefined}
    />
  );
}

function SchoolSearch({
  register,
  includeClosed,
  onPick,
  onCancel,
}: {
  register: boolean;
  includeClosed: boolean;
  onPick: (school: PickedSchool) => void;
  onCancel?: () => void;
}) {
  const [typed, setTyped] = useState("");
  const keyword = useSettled(typed.trim(), TYPING_GAP_MS);
  const enough = keyword.length >= MIN_KEYWORD;
  const schools = useFindSchools(
    { keyword, includeClosed: includeClosed || undefined },
    { query: { enabled: enough } },
  );
  const results = schools.data?.data ?? [];

  const [picking, setPicking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 떠난 화면은 숨은 채 상태가 남는다. 적다 만 검색어를 다음 사람에게 남기지 않게 숨을 때 지운다.
  const shown = useResetOnLeave(() => {
    setTyped("");
    setError(null);
  });

  const pick = async (school: SchoolResponseSearchResult) => {
    const key = keyOf(school);
    setError(null);

    if (!register) {
      if (school.id != null) onPick(toPicked(school, school.id));
      return;
    }

    setPicking(key);
    try {
      const { data } = await registerSchool({
        officeCode: school.officeCode ?? "",
        schoolCode: school.schoolCode ?? "",
      });
      // 떠났거나 찾기를 취소한 뒤에 온 응답은 학교를 바꾸지 않는다.
      if (shown.current) onPick(toPicked({ ...school, ...data }, data.id!));
    } catch (caught) {
      if (!shown.current) return;
      setError(
        caught instanceof ApiError
          ? caught.status === 404
            ? "학교 목록이 바뀌었어요. 학교를 다시 검색해 주세요."
            : caught.message
          : "학교를 고르지 못했어요. 잠시 뒤 다시 시도해 주세요.",
      );
    } finally {
      setPicking(null);
    }
  };

  return (
    <div className="grid gap-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <AppInput
          type="search"
          className="pl-10"
          placeholder="학교 이름으로 찾기"
          aria-label="학교 검색"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </div>

      {!enough ? (
        <p className="text-sm text-muted-foreground">학교 이름을 두 글자 이상 적어 주세요.</p>
      ) : schools.isPending || keyword !== typed.trim() ? (
        <LoadingState className="text-sm text-muted-foreground" />
      ) : schools.isError ? (
        <ErrorText error="학교를 찾지 못했어요. 잠시 뒤 다시 시도해 주세요." />
      ) : results.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          찾는 학교가 없어요. 이름을 다시 확인해 주세요.
        </p>
      ) : (
        <ul className="m-0 grid max-h-72 list-none gap-1.5 overflow-y-auto p-0">
          {results.map((school) => {
            const key = keyOf(school);
            const unusable = !register && school.id == null;
            return (
              <li key={key}>
                <button
                  type="button"
                  disabled={picking != null || unusable}
                  onClick={() => void pick(school)}
                  className={cn(
                    "grid w-full gap-0.5 rounded-md border border-border px-3.5 py-2.5 text-left transition-colors hover:border-muted-foreground disabled:pointer-events-none",
                    unusable && "opacity-60",
                  )}
                >
                  <span className="flex flex-wrap items-baseline gap-x-2 font-bold">
                    {school.name}
                    {school.isClosed ? <span className="font-medium">(폐교)</span> : null}
                    <span className="text-sm font-medium text-muted-foreground">
                      {SCHOOL_KIND_LABEL[school.kind ?? ""]}
                    </span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {picking === key
                      ? "고르는 중…"
                      : unusable
                        ? "아직 이 학교를 쓰는 사람이 없어요"
                        : schoolPlace(school)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <ErrorText error={error} />

      {onCancel ? (
        <TextButton size="sm" tone="muted" onClick={onCancel}>
          취소
        </TextButton>
      ) : null}
    </div>
  );
}

const keyOf = (school: SchoolResponseSearchResult) =>
  `${school.officeCode}-${school.schoolCode}`;

const toPicked = (school: SchoolResponseSearchResult, id: number): PickedSchool => ({
  id,
  name: school.name ?? "",
  kind: school.kind,
  region: school.region,
  address: school.address,
});

/** 글자를 치는 동안은 부르지 않고, 잠깐 멈추면 그 값을 쓴다. NEIS를 글자마다 부르지 않으려는 것이다. */
function useSettled(value: string, gap: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), gap);
    return () => window.clearTimeout(timer);
  }, [value, gap]);
  return settled;
}
