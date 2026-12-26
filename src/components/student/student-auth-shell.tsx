// 학생 로그인·가입·비밀번호 화면의 공통 껍데기. 로고 줄 아래에 흰 카드 한 장. 하단 탭은 없다.

import { StudentCard } from "@/components/student/student-card";
import { STUDENT_HEADER_CLASS, StudentLogo } from "@/components/student/student-header";

export function StudentAuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div data-student-no-nav className="relative flex min-h-0 flex-1 flex-col">
      <header className={STUDENT_HEADER_CLASS}>
        <StudentLogo />
      </header>
      <main className="st-scroll relative z-10 min-h-0 flex-1 px-2 pt-1 pb-4">
        <StudentCard pad="lg">
          <h1 className="st-text-19 leading-st-title font-extrabold tracking-tight text-st-ink">
            {title}
          </h1>
          {description ? (
            <p className="st-text-12-5 mt-0.5 text-st-ink-muted">{description}</p>
          ) : null}
          <div className="mt-4 grid gap-4">{children}</div>
        </StudentCard>
      </main>
    </div>
  );
}
