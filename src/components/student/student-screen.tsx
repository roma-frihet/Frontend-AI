// 하단 탭이 있는 학생 화면의 틀 — 헤더, 안쪽에서 스크롤되는 본문, 하단 탭.

import { StudentHeader } from "@/components/student/student-header";
import { StudentNav, type StudentTab } from "@/components/student/student-nav";
import { cn } from "cn";

export function StudentScreen({ tab, children }: { tab: StudentTab; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <StudentHeader />
      <main className="st-scroll relative z-10 min-h-0 flex-1 px-2 pt-1 pb-4">
        <div
          className={cn(
            "flex animate-st-pop flex-col gap-2.5 motion-reduce:animate-none",
            tab !== "home" && "pt-1",
          )}
        >
          {children}
        </div>
      </main>
      <StudentNav tab={tab} />
    </div>
  );
}
