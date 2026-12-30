"use client";

// 학생 화면의 짧은 알림. 하단 탭 위에 검은 알약으로 떴다가 저절로 사라진다.

import { createContext, useCallback, useContext, useEffect, useState } from "react";

import { cn } from "cn";

const VISIBLE_MS = 2200;
/** 사라지는 전환(duration-150)이 끝나고도 남는 시간 */
const FADE_MS = 200;

const ToastContext = createContext<(message: string) => void>(() => {});

/** 알림을 띄우는 함수. 이미 떠 있으면 새 문구로 바꾸고 시간을 다시 센다. */
export const useStudentToast = () => useContext(ToastContext);

export function StudentToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState({ message: "", visible: false });

  const show = useCallback((message: string) => setToast({ message, visible: true }), []);

  useEffect(() => {
    if (!toast.message) return;
    // 사라지는 동안에는 글자가 보여야 하므로 문구를 남기고, 다 사라지면 비운다.
    // 남겨 두면 화면 읽기 프로그램이 지난 알림을 읽고, 같은 문구를 다시 띄워도 알리지 않는다.
    const timer = toast.visible
      ? setTimeout(() => setToast({ ...toast, visible: false }), VISIBLE_MS)
      : setTimeout(() => setToast({ message: "", visible: false }), FADE_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className={cn(
          "st-text-13 pointer-events-none absolute bottom-21 left-1/2 z-50 -translate-x-1/2 rounded-full bg-st-ink/92 px-4 py-2.5 font-bold whitespace-nowrap text-white shadow-lg transition-all duration-150",
          toast.visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
        )}
      >
        {toast.message}
      </div>
    </ToastContext>
  );
}
