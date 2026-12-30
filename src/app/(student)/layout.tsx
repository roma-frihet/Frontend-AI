// 학생 화면 전체의 껍데기. 넓은 화면에서도 휴대폰 너비 한 열로 보인다.

import type { Viewport } from "next";

import { MascotProvider } from "@/components/student/mascot-context";
import { StudentBackground } from "@/components/student/student-background";
import { STUDENT_SCOPE } from "@/components/student/student-scope";
import { StudentToastProvider } from "@/components/student/student-toast";

// 16px보다 작은 입력 칸을 누를 때 아이폰이 화면을 확대하지 않게 한다.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1 };

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${STUDENT_SCOPE} flex h-dvh justify-center overflow-hidden bg-st-outside`}>
      <div
        data-testid="student-column"
        className="relative isolate flex w-full max-w-st-col flex-col overflow-hidden bg-st-cream"
      >
        <StudentBackground />
        <StudentToastProvider>
          <MascotProvider>{children}</MascotProvider>
        </StudentToastProvider>
      </div>
    </div>
  );
}
