// 학생은 아이디로 로그인하지만 Supabase Auth는 이메일만 받는다.
// 그래서 프론트가 아이디를 이메일 모양으로 바꿔서 보낸다.
//
//   kim_01  →  kim_01@students.roma-frihet.app
//
// 아이디 규칙과 도메인은 서버와 **반드시 같아야 한다**. 도메인이 다르면 가입 시 SP004로 거절된다.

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

const loginEmailDomain = () =>
  process.env.NEXT_PUBLIC_STUDENT_LOGIN_EMAIL_DOMAIN || DEFAULT_LOGIN_EMAIL_DOMAIN;

const pad2 = (value: number) => String(value).padStart(2, "0");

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

/** 화면에 보여 줄 학번 문자열. 서버 StudentProfile.studentNumber()와 같은 모양이다. */
export const formatStudentNumber = ({
  grade,
  classNumber,
  seatNumber,
}: {
  grade: number;
  classNumber: number;
  seatNumber: number;
}): string =>
  `${grade}${pad2(classNumber)}${pad2(seatNumber)}`;
