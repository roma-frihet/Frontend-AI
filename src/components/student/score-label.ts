// 수업이 끝나기 전 차시는 서버가 내 점수와 반 평균을 주지 않는다. 미응시와 구분해서 보여 준다.
//
// 필드가 없는 기존 응답은 숨기지 않으므로 반드시 `=== false`로 판단한다.

export const HIDDEN_SCORE_LABEL = "수업 후 공개";

export const isScoreHidden = (score?: { isScoreVisible?: boolean } | null) =>
  score?.isScoreVisible === false;
