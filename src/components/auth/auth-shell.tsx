// 목업의 .auth / .auth-card — 로그인·가입 화면의 공통 껍데기.
// 가운데 정렬한 카드 하나로 끝낸다 (최대 560px).

import { Brand } from "@/components/brand";
import { Mascot, MascotBubble, Meadow, type MascotPose } from "@/components/student/mascot";
import { Panel } from "@/components/surface";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "cn";

export function AuthShell({
  badge,
  title,
  description,
  greeting,
  pose = "peek",
  children,
}: {
  badge?: string;
  title: string;
  description?: string;
  /** 학생 화면에서 봄이가 건네는 말. 넘기면 풀밭 배경과 봄이가 함께 나온다 */
  greeting?: string;
  pose?: MascotPose;
  children: React.ReactNode;
}) {
  return (
    <main
      className={cn(
        "relative isolate flex flex-1 justify-center px-4 pb-16",
        greeting ? "pt-44" : "pt-16",
      )}
    >
      {greeting ? <Meadow className="-z-10" /> : null}
      {/* 학생 화면은 다크 모드를 쓰지 않는다 */}
      {greeting ? null : <ThemeToggle className="absolute top-4 right-4" />}
      <div className="relative h-fit w-full max-w-xl">
        {greeting ? (
          // 카드 위에 올라앉는다. 처음에 카드 뒤에서 올라오도록 카드를 나중에 그린다.
          <div className="absolute right-4 bottom-full -mb-1 flex items-center gap-4 motion-safe:animate-in motion-safe:duration-500 motion-safe:slide-in-from-bottom-10 sm:right-10">
            <MascotBubble>{greeting}</MascotBubble>
            {/* 자세마다 비율이 달라 높이로 맞춘다 */}
            <Mascot pose={pose} className="h-28 w-auto sm:h-40" />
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
