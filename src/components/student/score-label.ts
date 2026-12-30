// 수업이 끝나기 전 차시는 서버가 내 점수와 반 평균을 주지 않는다. 미응시와 구분해서 보여 준다.
//
// 필드가 없는 기존 응답은 숨기지 않으므로 반드시 `=== false`로 판단한다.

export const HIDDEN_SCORE_LABEL = "수업 후 공개";

export const isScoreHidden = (score?: { isScoreVisible?: boolean } | null) =>
  score?.isScoreVisible === false;

// 서버는 끝나지 않은 차시를 모두 숨긴다. 그중 지금 열려 있고 아직 다 풀지 않은 차시는
// 공개를 기다리는 것이 아니라 풀 차례이므로 따로 구분한다.
export const isPendingOpenLesson = (
  score: { lessonNumber?: number; isScoreVisible?: boolean } | null | undefined,
  openLesson?: { lessonNumber?: number; phase?: string } | null,
) =>
  isScoreHidden(score) &&
  openLesson != null &&
  score?.lessonNumber === openLesson.lessonNumber &&
  openLesson.phase !== "DONE";

/** 잘한 점수인지. 초록 칩과 칭찬 문구를 가르는 기준이다. */
export const isGoodScore = (correctCount: number, questionCount?: number) =>
  Boolean(questionCount) && correctCount / questionCount! >= 0.8;
