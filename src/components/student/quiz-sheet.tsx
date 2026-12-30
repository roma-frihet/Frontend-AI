// 문제 풀이 화면. 헤더와 하단 탭 없이 학생 열 전체를 덮는다.
//
// 아래에 붙는 시트는 문제가 화면 아래쪽에 몰려 위가 비었다. 전체 화면으로 문제를 위에서부터 놓고,
// 시작·제출 같은 버튼은 엄지가 닿는 맨 아래에 둔다. children의 첫 요소가 남는 높이를 채워 버튼을 아래로 민다.
// 내용이 길어 스크롤되면 제출은 QuizActionBar로 감싸 늘 보이게 한다.

import { X } from "lucide-react";

import { QuizProgress } from "@/components/student/quiz-progress";
import { StudentChip } from "@/components/student/student-chip";

export function QuizSheet({
  label,
  progress,
  title,
  onClose,
  children,
}: {
  /** 제목 위의 작은 칩. 응시 상태를 모르면 비운다. */
  label?: string;
  /** 낸 문제 수와 전체 문제 수. 맨 위의 진행 칸이 된다. */
  progress?: { done: number; total: number };
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div data-student-no-nav className="absolute inset-0 z-40 flex flex-col bg-st-cream">
      <main className="st-scroll flex min-h-0 flex-1 scroll-pb-24 flex-col px-4 pb-6">
        {/* 길어서 내려도 나가기는 늘 보이게 위에 붙인다. */}
        <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between gap-3 bg-st-cream px-4 pt-3 pb-2">
          {progress && progress.total > 0 ? <QuizProgress {...progress} /> : <span />}
          <button
            type="button"
            aria-label="나가기"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-st-close-line bg-white text-st-ink-muted"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {label ? (
          <div className="mt-1">
            <StudentChip>{label}</StudentChip>
          </div>
        ) : null}
        <h1 className="st-text-19 mt-1 mb-4 font-extrabold wrap-break-word whitespace-pre-wrap text-st-ink">
          {title}
        </h1>
        <div className="flex flex-1 flex-col *:first:flex-1">{children}</div>
      </main>
    </div>
  );
}

/** 스크롤해도 화면 맨 아래에 붙어 있는 버튼 자리. 본문의 좌우와 아래 여백까지 덮어 지나가는 내용이 비치지 않게 한다. */
export function QuizActionBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky -bottom-6 z-10 -mx-4 mt-1 -mb-6 bg-st-cream px-4 pt-3 pb-6">{children}</div>
  );
}
