// 하단 탭이 있는 학생 화면의 틀 — 헤더, 안쪽에서 스크롤되는 본문, 하단 탭.

import { ElasticScroll } from "@/components/student/elastic-scroll";
import { StudentHeader } from "@/components/student/student-header";
import { StudentNav, type StudentTab } from "@/components/student/student-nav";
import { cn } from "cn";

export function StudentScreen({ tab, children }: { tab: StudentTab; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <StudentHeader />
      <ElasticScroll
        // 홈과 수업은 선생님이 차시를 열고 닫으면 바뀌어 당겨서 새로고침을 둔다. 상점과 마이는 바뀔 일이 거의 없다.
        refreshable={tab === "home" || tab === "class"}
        className="relative z-10 min-h-0 flex-1 px-2 pt-1 pb-4"
      >
        <div
          className={cn(
            "flex animate-st-pop flex-col gap-2.5 motion-reduce:animate-none",
            tab !== "home" && "pt-1",
          )}
        >
          {children}
        </div>
      </ElasticScroll>
      <StudentNav tab={tab} />
    </div>
  );
}
