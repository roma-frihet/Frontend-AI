// 방금 제출한 문제의 결과. 결과가 있으면 정답과 해설이 바로 내려오고, 없으면 제출했다는 안내만 보인다.

import { Check, Clock, X } from "lucide-react";

import { cn } from "cn";
import type { AttemptResponseLast } from "@/api/generated/model";

// 보기 칸과 같은 곡률, 테두리 굵기, 여백이다.
const BOX = "st-text-14 grid gap-2 rounded-st-option border-2 px-3.5 py-3 text-st-ink";
const HEADLINE = "st-text-16 flex items-center gap-1.5 font-extrabold";
const LABEL = "st-text-12-5 font-bold text-st-ink-muted";

export function AnswerResult({
  last,
  showRevealNotice = true,
}: {
  last: AttemptResponseLast;
  /** 같은 안내를 화면의 다른 곳에서 이미 보여 주면 false로 끈다 */
  showRevealNotice?: boolean;
}) {
  // 시트 제목은 다음 문제일 수 있어, 결과가 몇 번 문제의 것인지 따로 적는다.
  const number =
    last.questionIndex == null ? null : (
      <span className={LABEL}>{last.questionIndex + 1}번 문제</span>
    );

  // 차시가 끝나기 전에는 서버가 채점 결과를 주지 않는다. 오답으로 보이지 않게 먼저 가로챈다.
  if (last.result == null) {
    return (
      <div className={cn(BOX, "border-st-choice-line bg-white")}>
        {number}
        <p className={HEADLINE}>
          {last.byTimeout ? (
            <Clock className="size-5 text-st-ink-muted" aria-hidden />
          ) : (
            <Check className="size-5 text-st-ink-muted" aria-hidden />
          )}
          {last.byTimeout ? "시간이 끝났어요" : "제출했어요"}
        </p>
        {showRevealNotice ? (
          <p className="text-st-ink-muted">정답은 수업이 끝나면 공개돼요</p>
        ) : null}
      </div>
    );
  }

  const right = last.result === "RIGHT";
  // NONE은 아무 답도 내지 않은 것이다. 틀린 것과 구분해서 보여 준다.
  const none = last.result === "NONE";

  return (
    <div
      className={cn(
        BOX,
        right
          ? "border-st-sprout bg-st-sprout-light"
          : none
            ? "border-st-choice-line bg-white"
            : "border-destructive bg-destructive-soft",
      )}
    >
      {number}
      {right ? (
        <p className={cn(HEADLINE, "text-st-sprout-deep")}>
          <Check className="size-5" aria-hidden />
          정답이에요
        </p>
      ) : none ? (
        <p className={cn(HEADLINE, "text-st-ink-muted")}>
          <Clock className="size-5" aria-hidden />
          시간이 끝났어요
        </p>
      ) : (
        <p className={cn(HEADLINE, "text-destructive")}>
          <X className="size-5" aria-hidden />
          오답이에요
        </p>
      )}

      {last.byTimeout ? (
        <p className="text-st-ink-muted">시간이 끝나서 마지막으로 적은 답으로 채점했어요.</p>
      ) : null}

      {!right && last.correctAnswer ? (
        <div className="grid gap-0.5">
          <span className={LABEL}>정답</span>
          <p className="font-bold">{last.correctAnswer}</p>
        </div>
      ) : null}

      {last.explanation ? (
        <div className="grid gap-0.5">
          <span className={LABEL}>해설</span>
          <p className="whitespace-pre-wrap">{last.explanation}</p>
        </div>
      ) : null}
    </div>
  );
}
