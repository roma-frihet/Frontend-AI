// 문제 풀이 시트. 어두운 덮개 위에 크림색 시트 한 장이 아래쪽에 붙는다. 헤더와 하단 탭은 없다.

import { StudentChip } from "@/components/student/student-chip";

export function QuizSheet({
  label,
  title,
  onClose,
  children,
}: {
  /** 제목 위의 작은 칩. 응시 상태를 모르면 비운다. */
  label?: string;
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      data-student-no-nav
      className="absolute inset-0 z-40 flex items-end justify-center bg-black/40 p-2 backdrop-blur-st-sheet sm:items-center"
    >
      <main className="st-scroll max-h-full w-full animate-st-pop rounded-st-sheet border border-st-line bg-st-cream p-4 shadow-2xl motion-reduce:animate-none">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            {label ? <StudentChip>{label}</StudentChip> : null}
            <h1 className="st-text-17 mt-1 font-extrabold wrap-break-word whitespace-pre-wrap text-st-ink">
              {title}
            </h1>
          </div>
          <button
            type="button"
            aria-label="나가기"
            onClick={onClose}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-st-close-line bg-white font-bold text-st-ink-muted"
          >
            ✕
          </button>
        </div>
        {children}
      </main>
    </div>
  );
}
