"use client";

// 공개된 결과를 학생이 확인했는지 이 기기에 적어 둔다. 홈의 "새 결과" 카드는 확인하기 전까지만 보인다.
//
// 기기를 바꾸면 한 번 더 보일 수 있다. 서버에 적을 API가 생기면 그쪽으로 옮긴다.

import { useCallback, useSyncExternalStore } from "react";

const PREFIX = "student-seen-results:";
/** 오래된 기록이 끝없이 쌓이지 않게 최근 것만 남긴다. */
const MAX_ENTRIES = 50;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** 저장소가 막힌 브라우저에서는 이번 방문 동안만 여기에 기억한다. */
const memory = new Map<string, string>();

function read(key: string): string {
  try {
    return memory.get(key) ?? window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

function parse(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export const resultKey = (classroomId: number, lessonNumber: number) =>
  `${classroomId}:${lessonNumber}`;

/**
 * owner는 학생을 구분하는 값이다. 같은 기기를 여러 학생이 써도 기록이 섞이지 않는다.
 * 저장소를 읽기 전(서버 렌더링, owner를 모를 때)에는 seen이 null이다. 이때 카드를 띄우지 않아야 깜빡이지 않는다.
 */
export function useSeenResults(owner?: string) {
  const storageKey = owner ? `${PREFIX}${owner}` : null;
  const raw = useSyncExternalStore(
    subscribe,
    () => (storageKey ? read(storageKey) : null),
    () => null,
  );
  const seen = raw == null ? null : new Set(parse(raw));

  const markSeen = useCallback(
    (keys: string[]) => {
      if (!storageKey) return;
      const entries = parse(read(storageKey)).filter((item) => !keys.includes(item));
      entries.push(...keys);
      write(storageKey, JSON.stringify(entries.slice(-MAX_ENTRIES)));
      listeners.forEach((listener) => listener());
    },
    [storageKey],
  );

  return { seen, markSeen };
}
