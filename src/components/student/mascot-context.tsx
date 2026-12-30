"use client";

// 마스코트를 꾸민 상태. 상점과 홈이 같은 모습을 보여 준다.
// 저장할 API가 없어 새로고침하면 처음 모습으로 돌아간다.

import { createContext, useCallback, useContext, useMemo, useState } from "react";

import { useOnAccountChange } from "@/lib/use-session";

export type MascotColor = "basic" | "mint" | "peach" | "sky";
export type MascotAccessory = "glasses" | "ribbon";

type MascotLook = { color: MascotColor } & Record<MascotAccessory, boolean>;

type MascotContextValue = MascotLook & {
  setColor: (color: MascotColor) => void;
  /** 쓰고 있으면 벗고, 벗고 있으면 쓴다. */
  toggle: (accessory: MascotAccessory) => void;
};

const INITIAL: MascotLook = { color: "basic", glasses: false, ribbon: false };

const MascotContext = createContext<MascotContextValue | null>(null);

export function useMascot() {
  const value = useContext(MascotContext);
  if (!value) throw new Error("useMascot은 MascotProvider 안에서만 쓸 수 있어요.");
  return value;
}

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const [look, setLook] = useState(INITIAL);

  const setColor = useCallback(
    (color: MascotColor) => setLook((current) => ({ ...current, color })),
    [],
  );
  const toggle = useCallback(
    (accessory: MascotAccessory) =>
      setLook((current) => ({ ...current, [accessory]: !current[accessory] })),
    [],
  );
  // 학교 태블릿을 여러 학생이 쓴다. 다음 학생에게 꾸민 모습을 남기지 않는다.
  useOnAccountChange(() => setLook(INITIAL));

  const value = useMemo(
    () => ({ ...look, setColor, toggle }),
    [look, setColor, toggle],
  );

  return <MascotContext value={value}>{children}</MascotContext>;
}
