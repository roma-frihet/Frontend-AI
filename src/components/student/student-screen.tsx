// 하단 탭이 있는 학생 화면의 틀 — 헤더, 안쪽에서 스크롤되는 본문, 하단 탭.

import { ElasticScroll } from "@/components/student/elastic-scroll";
import { StudentHeader } from "@/components/student/student-header";
import { StudentNav, type StudentTab } from "@/components/student/student-nav";
import { useFindMyClassrooms } from "@/api/generated";
import { cn } from "cn";

/** 켜 둔 홈과 수업 탭에 새로 열린 차시가 10초 안에 보이게 한다. */
const LIVE_REFRESH_MS = 8000;

export function StudentScreen({ tab, children }: { tab: StudentTab; children: React.ReactNode }) {
  // 홈과 수업은 선생님이 차시를 열고 닫으면 바뀐다. 상점과 마이는 바뀔 일이 거의 없다.
  const live = tab === "home" || tab === "class";
  // 한 반이 한꺼번에 켜 두므로 가벼운 반 목록만 되풀이해 받는다. 열린 차시가 달라지면 홈과 반 화면이 리포트를 받는다.
  // 화면이 보이지 않는 동안에는 멈추고, 돌아오면 바로 받는다.
  useFindMyClassrooms({
    query: {
      refetchInterval: live ? LIVE_REFRESH_MS : false,
      refetchOnWindowFocus: live ? "always" : false,
    },
  });

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <StudentHeader />
      <ElasticScroll
        refreshable={live}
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
