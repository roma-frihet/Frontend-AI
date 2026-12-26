// 목업의 .auth / .auth-card — 로그인·가입 화면의 공통 껍데기.
// 가운데 정렬한 카드 하나로 끝낸다 (최대 560px).

import { Brand } from "@/components/brand";
import { Mascot, MascotBubble, Meadow } from "@/components/student/mascot";
import { Panel } from "@/components/surface";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "cn";

export function AuthShell({
  badge,
  title,
  description,
  greeting,
  children,
}: {
  badge?: string;
  title: string;
  description?: string;
  /** 학생 화면에서 봄이가 건네는 말. 넘기면 풀밭 배경과 봄이가 함께 나온다 */
  greeting?: string;
  children: React.ReactNode;
}) {
  return (
    <main
      className={cn(
        "relative isolate flex flex-1 justify-center px-4 pb-16",
        greeting ? "pt-40" : "pt-16",
      )}
    >
      {greeting ? <Meadow className="-z-10" /> : null}
      {/* 학생 화면은 다크 모드를 쓰지 않는다 */}
      {greeting ? null : <ThemeToggle className="absolute top-4 right-4" />}
      <div className="relative h-fit w-full max-w-xl">
        {greeting ? (
          // 카드 뒤에서 상반신만 내민다. 카드가 나중에 그려져 아래쪽을 가린다.
          <div className="absolute right-4 bottom-full -mb-12 flex items-start gap-3 motion-safe:animate-in motion-safe:duration-500 motion-safe:slide-in-from-bottom-10 sm:right-10 sm:-mb-14">
            <MascotBubble className="mt-8">{greeting}</MascotBubble>
            <Mascot className="w-36 sm:w-44" />
          </div>
        ) : null}
        <Panel size="lg" className="relative gap-6">
          <Brand badge={badge} className="justify-self-start" />
          <div className="grid gap-1">
            <h1 className="text-2xl font-extrabold text-foreground">{title}</h1>
            {description ? (
              <p className="text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {children}
        </Panel>
      </div>
    </main>
  );
}
