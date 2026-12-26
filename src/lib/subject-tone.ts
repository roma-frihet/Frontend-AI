// 학생 화면의 과목 색. 홈의 수업 카드와 반 화면 머리가 같은 색이라 어느 수업인지 바로 이어진다.

const SUBJECT_TONE = ["bg-subject-1", "bg-subject-2", "bg-subject-3", "bg-subject-4"] as const;
const KNOWN_SUBJECT: Record<string, number> = { 과학: 0, 수학: 1, 국어: 2, 영어: 3 };

/** 정해 둔 과목이 아니면 이름의 글자 값으로 하나를 고른다. 같은 과목은 늘 같은 색이다. */
export const subjectTone = (name = "") =>
  SUBJECT_TONE[
    KNOWN_SUBJECT[name] ??
      [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % SUBJECT_TONE.length
  ];
