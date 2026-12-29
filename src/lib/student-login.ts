// 학생은 학번으로 로그인하지만 Supabase Auth는 이메일만 받는다.
// 그래서 프론트가 학번을 이메일 모양으로 바꿔서 보낸다.
//
// 규칙은 서버의 StudentLoginEmailPolicy.kt와 **반드시 같아야 한다**.
//   s{schoolId}-{학년}{반 2자리}{번호 2자리}@{도메인}
//   7번 학교 2학년 1반 1번  →  s7-20101@students.roma-frihet.app
//
// 도메인도 서버의 STUDENT_LOGIN_EMAIL_DOMAIN과 같아야 한다. 다르면 가입 시 SP004로 거절된다.

export const STUDENT_GRADE_MIN = 1;
/** 초등학교까지 받으므로 학년은 6까지 있다. 학교급에 맞는 최대값은 gradeMaxFor로 본다. */
export const STUDENT_GRADE_MAX = 6;

/** 학교급에 맞는 마지막 학년. 중·고는 3, 초등과 특수·각종학교는 6이다. */
export const gradeMaxFor = (kind?: string | null) =>
  kind === "MIDDLE" || kind === "HIGH" ? 3 : STUDENT_GRADE_MAX;
export const STUDENT_CLASS_NUMBER_MIN = 1;
export const STUDENT_CLASS_NUMBER_MAX = 99;
export const STUDENT_SEAT_NUMBER_MIN = 1;
export const STUDENT_SEAT_NUMBER_MAX = 99;

const DEFAULT_LOGIN_EMAIL_DOMAIN = "students.roma-frihet.app";

// 서버 StudentPasswordRequest.Change의 @minLength, 그리고 Supabase Auth의
// minimum_password_length와 모두 같은 값이어야 한다. 셋 중 하나만 낮추면
// 화면은 통과시키는데 뒤에서 거절당한다. 쓰는 사람이 중학생이라 6자다.
export const MIN_PASSWORD_LENGTH = 6;

export type StudentNumber = {
  schoolId: number;
  grade: number;
  classNumber: number;
  seatNumber: number;
};

const loginEmailDomain = () =>
  process.env.NEXT_PUBLIC_STUDENT_LOGIN_EMAIL_DOMAIN || DEFAULT_LOGIN_EMAIL_DOMAIN;

const pad2 = (value: number) => String(value).padStart(2, "0");

const inRange = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;

// 학생 아이디: 소문자로 시작하는 소문자·숫자·밑줄 4~20자. 서버의 아이디 규칙과 같아야 한다.
export const LOGIN_ID_PATTERN = /^[a-z][a-z0-9_]{3,19}$/;

/** 입력한 아이디를 공백을 걷어내고 소문자로 맞춘다. */
export const normalizeLoginId = (raw: string): string => raw.trim().toLowerCase();

export const isValidLoginId = (id: string): boolean => LOGIN_ID_PATTERN.test(id);

/** 아이디를 Supabase 로그인용 이메일로 바꾼다. */
export const loginIdToEmail = (id: string): string =>
  `${normalizeLoginId(id)}@${loginEmailDomain().toLowerCase()}`;

/** 학생 도메인 이메일인지 본다. 대소문자는 가리지 않는다. */
export const isStudentLoginEmail = (email: string): boolean =>
  email.trim().toLowerCase().endsWith(`@${loginEmailDomain().toLowerCase()}`);

/** 학생 도메인 이메일에서 아이디를 꺼낸다. 학생 이메일이 아니면 null이다. */
export const loginIdFromEmail = (email: string): string | null => {
  if (!isStudentLoginEmail(email)) return null;
  const id = email.trim().toLowerCase().split("@")[0];
  return id ? id : null;
};

/** 학번이 서버가 받아 주는 범위 안인지 확인한다. */
export const isValidStudentNumber = ({
  schoolId,
  grade,
  classNumber,
  seatNumber,
}: StudentNumber): boolean =>
  Number.isInteger(schoolId) &&
  schoolId > 0 &&
  inRange(grade, STUDENT_GRADE_MIN, STUDENT_GRADE_MAX) &&
  inRange(classNumber, STUDENT_CLASS_NUMBER_MIN, STUDENT_CLASS_NUMBER_MAX) &&
  inRange(seatNumber, STUDENT_SEAT_NUMBER_MIN, STUDENT_SEAT_NUMBER_MAX);

/** 학번을 Supabase 로그인용 이메일로 바꾼다. */
export const toStudentLoginEmail = (studentNumber: StudentNumber): string => {
  if (!isValidStudentNumber(studentNumber)) {
    throw new Error(`학번 범위를 벗어났습니다: ${JSON.stringify(studentNumber)}`);
  }

  const { schoolId, grade, classNumber, seatNumber } = studentNumber;

  return `s${schoolId}-${grade}${pad2(classNumber)}${pad2(seatNumber)}@${loginEmailDomain()}`;
};

/**
 * 로그인 계정(이메일)에서 학교·학번을 되읽는다. toStudentLoginEmail의 반대다.
 * 학생 규칙에 맞지 않으면(교사 계정 등) null을 돌려준다.
 */
export const parseStudentLoginEmail = (email: string): StudentNumber | null => {
  const matched = /^s(\d+)-(\d)(\d{2})(\d{2})@/i.exec(email);
  if (!matched) return null;

  const studentNumber = {
    schoolId: Number(matched[1]),
    grade: Number(matched[2]),
    classNumber: Number(matched[3]),
    seatNumber: Number(matched[4]),
  };

  return isValidStudentNumber(studentNumber) ? studentNumber : null;
};

// 학생은 거의 늘 같은 학교로 들어온다. 마지막에 고른 학교를 기억해 두고 다음에 미리 골라 준다.
// 학교 이름은 id로 다시 찾을 수 없어(검색은 이름으로만 한다) 화면에 보여 줄 값도 함께 둔다.
const LAST_SCHOOL_KEY = "roma-frihet:last-school";

export type RememberedSchool = {
  id: number;
  name: string;
  kind?: string;
  region?: string;
  address?: string | null;
};

export const rememberLastSchool = (school: RememberedSchool) => {
  try {
    window.localStorage.setItem(LAST_SCHOOL_KEY, JSON.stringify(school));
  } catch {
    // 시크릿 모드 등 저장이 막힌 환경에서는 그냥 기억하지 않는다.
  }
};

export const recallLastSchool = (): RememberedSchool | null => {
  try {
    const raw = window.localStorage.getItem(LAST_SCHOOL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedSchool>;
    return typeof parsed.id === "number" && typeof parsed.name === "string"
      ? (parsed as RememberedSchool)
      : null;
  } catch {
    return null;
  }
};

/** 화면에 보여 줄 학번 문자열. 서버 StudentProfile.studentNumber()와 같은 모양이다. */
export const formatStudentNumber = ({
  grade,
  classNumber,
  seatNumber,
}: Omit<StudentNumber, "schoolId">): string =>
  `${grade}${pad2(classNumber)}${pad2(seatNumber)}`;
