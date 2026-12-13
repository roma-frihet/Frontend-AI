// 방금 제출한 문제의 결과. 결과가 있으면 정답과 해설이 바로 내려오고, 없으면 제출했다는 안내만 보인다.

import { Check, Clock, X } from "lucide-react";

import { Panel } from "@/components/surface";
import { cn } from "cn";
import type { AttemptResponseLast } from "@/api/generated/model";

export function AnswerResult({
  last,
  showRevealNotice = true,
}: {
  last: AttemptResponseLast;
  /** 같은 안내를 화면의 다른 곳에서 이미 보여 주면 false로 끈다 */
  showRevealNotice?: boolean;
}) {
  // 차시가 끝나기 전에는 서버가 채점 결과를 주지 않는다. 오답으로 보이지 않게 먼저 가로챈다.
  if (last.result == null) {
    return (
      <Panel className="border-border bg-secondary">
        <div className="flex items-center gap-2.5 text-lg font-extrabold">
          <Check className="size-6 text-muted-foreground" aria-hidden />
          <span>제출했어요</span>
        </div>
        {showRevealNotice ? (
          <p className="text-sm text-muted-foreground">정답은 수업이 끝나면 공개돼요</p>
        ) : null}
      </Panel>
    );
  }

  const right = last.result === "RIGHT";
  // NONE은 아무 답도 내지 않은 것이다. 틀린 것과 구분해서 보여 준다.
  const none = last.result === "NONE";

  return (
    <Panel
      className={cn(
        right
          ? "border-success bg-success-soft"
          : none
            ? "border-border bg-secondary"
            : "border-destructive bg-destructive-soft",
      )}
    >
      <div className="flex items-center gap-2.5 text-lg font-extrabold">
        {right ? (
          <>
            <Check className="size-6 text-success" aria-hidden />
            <span className="text-success">정답이에요</span>
          </>
        ) : none ? (
          <>
            <Clock className="size-6 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">시간이 끝났어요</span>
          </>
        ) : (
          <>
            <X className="size-6 text-destructive" aria-hidden />
            <span className="text-destructive">오답이에요</span>
          </>
        )}
      </div>

      {last.byTimeout ? (
        <p className="text-sm text-muted-foreground">
          시간이 끝나서 마지막으로 적은 답으로 채점했어요.
        </p>
      ) : null}

      {!right && last.correctAnswer ? (
        <div className="grid gap-1">
          <span className="text-sm font-bold text-muted-foreground">정답</span>
          <p className="font-bold">{last.correctAnswer}</p>
        </div>
      ) : null}

      {last.explanation ? (
        <div className="grid gap-1">
          <span className="text-sm font-bold text-muted-foreground">해설</span>
          <p className="whitespace-pre-wrap">{last.explanation}</p>
        </div>
      ) : null}
    </Panel>
  );
}
