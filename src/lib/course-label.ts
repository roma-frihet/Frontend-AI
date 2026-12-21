// 학년도 표기. 화면마다 따로 쓰지 않고 여기 것을 쓴다.

/** 2026 → "2026학년도" */
export const schoolYearLabel = (year: number) => `${year}학년도`;

/**
 * 오늘의 학년도. 서울 시간 기준이라 브라우저 시간대와 무관하다.
 * 학년도는 3월에 시작하므로 1~2월은 전년도다.
 */
export function currentSchoolYear(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return pick("month") <= 2 ? pick("year") - 1 : pick("year");
}

/** "2026학년도 2학년 국어". 학년도를 모르면 "2학년 국어". */
export function courseLabel(course: {
  schoolYear?: number;
  grade?: number;
  subjectName?: string;
}): string {
  const base = `${course.grade}학년 ${course.subjectName}`;
  return course.schoolYear == null ? base : `${schoolYearLabel(course.schoolYear)} ${base}`;
}
