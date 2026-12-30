// e2e는 백엔드도 Supabase도 띄우지 않는다. 브라우저가 나가는 요청을 전부 가로채서
// 화면과 흐름만 검증한다. 서버가 실제로 무엇을 돌려주는지는 여기 책임이 아니다.

import type { Page, Route } from "@playwright/test";

const base64url = (value: object) =>
  Buffer.from(JSON.stringify(value))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** supabase-js가 저장할 수 있는 모양의 가짜 토큰. 서명은 검증하지 않는다. */
export type TestRole = "teacher" | "admin";

let issued = 0;

export const fakeAccessToken = (role?: TestRole) =>
  [
    base64url({ alg: "HS256", typ: "JWT" }),
    base64url({
      sub: "00000000-0000-0000-0000-000000000001",
      aud: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 60 * 60,
      app_metadata: role ? { role } : {},
    }),
    // 새로 받은 토큰은 앞의 것과 다르다.
    `test-signature-${(issued += 1)}`,
  ].join(".");

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });

/**
 * Supabase Auth의 로그인·가입 응답을 가짜 세션으로 돌려준다.
 * 교사와 학생을 가르는 것은 user.app_metadata.role이다. 서버도 같은 값을 본다.
 */
export const mockSupabaseAuth = async (
  page: Page,
  /** 함수로 넘기면 요청마다 다시 읽는다. 승인 뒤 세션을 새로 받는 흐름을 흉내 낼 때 쓴다. */
  roleOf?: TestRole | (() => TestRole | undefined),
) => {
  const requests: { url: string; body: unknown }[] = [];
  // 토큰을 새로 받는 요청에는 이메일이 없다. 마지막에 로그인한 사람을 그대로 돌려준다.
  let email: string | undefined;

  await page.route("**/auth/v1/**", async (route) => {
    const url = route.request().url();

    if (/\/auth\/v1\/(token|signup)/.test(url)) {
      requests.push({ url, body: route.request().postDataJSON() });

      const role = typeof roleOf === "function" ? roleOf() : roleOf;
      const token = fakeAccessToken(role);
      email = (route.request().postDataJSON() as { email?: string })?.email ?? email;
      return json(route, {
        access_token: token,
        refresh_token: "test-refresh-token",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: {
          // 사람마다 id가 다르다. 화면은 id로 계정이 바뀐 것을 안다.
          id: email ?? "test-user",
          aud: "authenticated",
          email,
          app_metadata: role ? { role } : {},
          user_metadata: {},
        },
      });
    }

    return json(route, {});
  });

  return requests;
};

/** 로그인 화면을 거치지 않고 학생 세션 쿠키를 심는다. */
export const signInCookie = (page: Page) =>
  page.addInitScript((token) => {
    const session = {
      access_token: token,
      refresh_token: "test-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: {
        id: "test-user",
        aud: "authenticated",
        email: "kim_01@students.roma-frihet.app",
        app_metadata: {},
      },
    };
    document.cookie = `sb-127-auth-token=base64-${btoa(JSON.stringify(session))}; path=/`;
  }, fakeAccessToken());

type ApiStubs = Record<string, unknown>;

/**
 * 백엔드 응답을 경로별로 흉내 낸다. 키는 `/api/v1/...`로 시작하는 경로 조각이다.
 *
 * 가장 긴 키가 이긴다. `/classrooms`와 `/classrooms/2/students`가 함께 있을 때
 * 짧은 쪽이 먼저 잡히면 엉뚱한 응답이 나간다.
 *
 * 맞는 것이 없으면 404로 떨어뜨려 테스트가 조용히 통과하지 않게 한다.
 */
export const mockApi = async (
  page: Page,
  stubs: ApiStubs,
  /** 느린 응답에서 로딩 모습을 보는 테스트용. 숫자는 모든 응답, 객체는 경로 접두어별 지연(ms).
   * 키는 `path.startsWith(key)`로 맞추므로 `/classrooms/2`는 `/classrooms/20/...`에도 걸린다. 가장 긴 키가 이긴다. */
  options: { delayMs?: number | Record<string, number> } = {},
) => {
  const { delayMs } = options;
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const wait =
      typeof delayMs === "number"
        ? delayMs
        : delayMs
          ? (Object.entries(delayMs)
              .filter(([key]) => path.startsWith(key))
              .sort(([a], [b]) => b.length - a.length)[0]?.[1] ?? 0)
          : 0;
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    // "POST /api/v1/schools"처럼 메서드를 붙인 키가 있으면 그 메서드에만 먼저 맞춘다.
    const method = route.request().method();
    const exact = `${method} ${path}`;
    if (exact in stubs) return json(route, stubs[exact]);

    const match = Object.keys(stubs)
      .filter((key) => !/^[A-Z]+ /.test(key) && path.startsWith(key))
      .sort((a, b) => b.length - a.length)[0];

    if (!match) {
      return json(
        route,
        {
          status: 404,
          title: "NOT_STUBBED",
          detail: `테스트에 ${path} 응답이 준비되지 않았습니다.`,
          code: "TEST",
        },
        404,
      );
    }

    return json(route, stubs[match]);
  });
};

export const SCHOOL = {
  id: 1,
  officeCode: "J10",
  schoolCode: "7679399",
  name: "다원중학교",
  officeName: "경기도교육청",
  kind: "MIDDLE",
  region: "경기도",
  address: "경기도 화성시 동탄",
};

/** 학교 검색(GET) 결과. 고르기(POST)는 SCHOOL_STUBS가 같은 학교를 돌려준다. */
export const SCHOOLS = [SCHOOL];

export const SCHOOL_STUBS = {
  "/api/v1/schools": SCHOOLS,
  "POST /api/v1/schools": SCHOOL,
};

/** 학교 검색 칸에 이름을 적고 결과에서 고른다. */
export const pickSchool = async (page: Page, name = "다원") => {
  await page.getByRole("searchbox", { name: "학교 검색" }).fill(name);
  await page.getByRole("button", { name: /다원중학교/ }).click();
};

/** 가입을 마친 학생의 내 가입 정보 응답. */
export const STUDENT_PROFILE = {
  profile: {
    schoolId: 1,
    schoolName: "다원중학교",
    loginId: "kim_01",
    grade: 3,
    classNumber: 5,
    seatNumber: 12,
    studentNumber: "30512",
    name: "김하늘",
    mustChangePassword: false,
  },
};

/** 학생 로그인 화면에 아이디와 비밀번호를 적고 로그인을 누른다. */
export const fillStudentLogin = async (page: Page, loginId = "kim_01", password = "test1234") => {
  await page.getByLabel("아이디").fill(loginId);
  await page.getByLabel("비밀번호").fill(password);
  await page.getByRole("button", { name: "로그인" }).click();
};

/** 학생 가입 1단계에 아이디와 비밀번호를 적는다. 숨은 로그인 화면에도 같은 id의 칸이 있어 보이는 칸만 고른다. */
export const fillSignupAccount = async (
  page: Page,
  loginId = "kim_01",
  password = "test1234",
  passwordAgain = password,
) => {
  await page.locator("#login-id:visible").fill(loginId);
  await page.locator("#password:visible").fill(password);
  await page.locator("#password-again:visible").fill(passwordAgain);
};

export const MEMBERSHIPS = [
  {
    id: 1,
    classroomId: 2,
    classNo: 5,
    grade: 3,
    subjectName: "과학",
    schoolYear: 2026,
    openLessonNumber: null,
    studentName: "김하늘",
    studentNumber: "30512",
  },
];

/** 학년도가 둘이고 한 학년도에 반이 둘인 목록. 서버 순서(학년도 내림차순)대로다. 3학년 과학만 열린 차시가 있다. */
export const MULTI_YEAR_MEMBERSHIPS = [
  { ...MEMBERSHIPS[0], id: 1, classroomId: 2, openLessonNumber: 3 },
  { ...MEMBERSHIPS[0], id: 2, classroomId: 7, subjectName: "수학", classNo: 2 },
  { ...MEMBERSHIPS[0], id: 3, classroomId: 9, schoolYear: 2025, grade: 2, subjectName: "국어", classNo: 4 },
];

export const REPORT = {
  classroomId: 2,
  classNo: 5,
  grade: 3,
  subjectName: "과학",
  openLesson: {
    lessonNumber: 1,
    title: "광합성",
    questionCount: 2,
    phase: "READY",
    nextIndex: 0,
  },
  latestScore: {
    lessonNumber: 1,
    correctCount: 1,
    questionCount: 2,
    classAverageCorrect: 1.0,
  },
  scores: [
    {
      lessonNumber: 1,
      correctCount: 1,
      questionCount: 2,
      classAverageCorrect: 1.0,
    },
  ],
  totalCorrectCount: 1,
  totalQuestionCount: 2,
  recentWrongQuestions: [],
};

// --- 교사 쪽 기본 응답 ---

export const TEACHER_MYPAGE = {
  profile: {
    name: "예시 선생님",
    schoolId: 1,
    schoolName: "다원중학교",
    schoolRegion: "경기도",
    schoolKind: "MIDDLE",
    schoolLevel: "MIDDLE",
  },
  courses: [
    {
      id: 2,
      schoolYear: 2026,
      grade: 3,
      subjectId: 251,
      subjectName: "과학",
      lessonCount: 2,
      classrooms: [{ id: 2, classNo: 5 }],
    },
  ],
};

/** 같은 학년·과목의 2025학년도 수업도 가진 교사. 서버 순서(학년도 내림차순)대로다. */
export const TEACHER_MYPAGE_TWO_YEARS = {
  ...TEACHER_MYPAGE,
  courses: [
    ...TEACHER_MYPAGE.courses,
    {
      id: 3,
      schoolYear: 2025,
      grade: 3,
      subjectId: 251,
      subjectName: "과학",
      lessonCount: 0,
      classrooms: [{ id: 8, classNo: 1 }],
    },
  ],
};

export const TEACHER_CLASSROOMS = [
  {
    id: 2,
    courseId: 2,
    schoolYear: 2026,
    grade: 3,
    subjectName: "과학",
    classNo: 5,
    joinCode: null,
    joinCodeExpiresAt: null,
    studentCount: 1,
  },
];

/** 이미 연 차시(1)와 아직 안 연 차시(2) */
export const TEACHER_LESSONS = [
  {
    lessonNumber: 1,
    title: "광합성",
    questionCount: 1,
    classrooms: [{ classroomId: 2, classNo: 5, status: "FINISHED" }],
  },
  {
    lessonNumber: 2,
    title: "호흡",
    questionCount: 0,
    classrooms: [{ classroomId: 2, classNo: 5, status: "PLANNED" }],
  },
];

export const TEACHER_QUESTIONS = [
  {
    id: 102,
    lessonNumber: 1,
    type: "MULTIPLE_CHOICE",
    content: "광합성이 일어나는 곳은?",
    timeLimitSec: 30,
    explanation: "엽록체에서 일어납니다.",
    displayOrder: 0,
    options: [
      { id: 102, displayOrder: 0, content: "엽록체", isCorrect: true },
      { id: 103, displayOrder: 1, content: "핵", isCorrect: false },
    ],
  },
];

/** 학급 관리 반 카드 */
export const TEACHER_SUMMARIES = [
  {
    classroomId: 2,
    courseId: 2,
    grade: 3,
    subjectName: "과학",
    classNo: 5,
    studentCount: 1,
    openLesson: null,
    lastFinishedLessonNumber: 1,
    latestLessonNumber: 1,
    latestQuestionCount: 2,
    latestAverageCorrect: 1.0,
    watchStudentCount: 1,
  },
];

export const TEACHER_STUDENTS = {
  classroomId: 2,
  classNo: 5,
  studentCount: 1,
  students: [
    {
      membershipId: 1,
      studentName: "김하늘",
      studentNumber: "30512",
      recentScores: [{ lessonNumber: 1, correctCount: 1, questionCount: 2 }],
      latestCorrectCount: 1,
      totalCorrectCount: 1,
      totalQuestionCount: 2,
      status: "NOT_RESPONDED",
    },
  ],
};

/** 1차시 결과. 객관식 하나, 주관식 하나. 주관식은 인정 답안에 없는 "엽록체 안"이 섞여 있다. */
export const QUESTION_STATS = [
  {
    classroomId: 2,
    classNo: 5,
    status: "FINISHED",
    studentCount: 1,
    responseCount: 1,
    questions: [
      {
        questionId: 102,
        displayOrder: 0,
        type: "MULTIPLE_CHOICE",
        content: "광합성이 일어나는 곳은?",
        hasImage: false,
        answeredCount: 1,
        rightCount: 1,
        noAnswerCount: 0,
        options: [
          { optionId: 102, displayOrder: 0, content: "엽록체", hasImage: false, count: 1, isCorrect: true },
          { optionId: 103, displayOrder: 1, content: "핵", hasImage: false, count: 0, isCorrect: false },
        ],
        acceptedAnswers: [],
        answerTexts: [],
      },
      {
        questionId: 104,
        displayOrder: 1,
        type: "SHORT_ANSWER",
        content: "광합성에 필요한 기체는?",
        hasImage: false,
        answeredCount: 1,
        rightCount: 0,
        noAnswerCount: 0,
        options: [],
        acceptedAnswers: ["이산화탄소"],
        answerTexts: [{ answerText: "이산화 탄소 기체", count: 1, rightCount: 0 }],
      },
    ],
  },
];

export const STUDENT_ANSWERS = {
  membershipId: 1,
  studentName: "김하늘",
  studentNumber: "30512",
  lessonNumber: 1,
  lessonTitle: "광합성",
  status: "FINISHED",
  questionCount: 2,
  correctCount: 1,
  answers: [
    {
      questionId: 104,
      // 가운데 문제를 지워 displayOrder에 빈 번호가 생긴 경우. 화면 번호는 number를 쓴다.
      number: 2,
      displayOrder: 3,
      type: "SHORT_ANSWER",
      content: "광합성에 필요한 기체는?",
      imageUrl: null,
      options: [],
      acceptedAnswers: ["이산화탄소"],
      answerText: "이산화 탄소 기체",
      result: "WRONG",
      attemptAnswerId: 900,
      byTimeout: false,
      isOverridden: false,
    },
  ],
};

/** 교사 화면이 처음 그릴 때 부르는 응답 전부. 경로가 겹치면 가장 긴 키가 이긴다. */
export const teacherStubs = (extra: Record<string, unknown> = {}) => ({
  "/api/v1/teacher/mypage": TEACHER_MYPAGE,
  "/api/v1/teacher/classrooms/summaries": TEACHER_SUMMARIES,
  "/api/v1/teacher/classrooms/2/students/1/lessons/1/answers": STUDENT_ANSWERS,
  "/api/v1/teacher/classrooms/2/students": TEACHER_STUDENTS,
  "/api/v1/teacher/classrooms": TEACHER_CLASSROOMS,
  "/api/v1/teacher/courses/2/lessons/1/question-stats": QUESTION_STATS,
  "/api/v1/teacher/courses/2/lessons/1/questions": TEACHER_QUESTIONS,
  "/api/v1/teacher/courses/2/lessons/2/questions": [],
  "/api/v1/teacher/courses/2/lessons": TEACHER_LESSONS,
  "/api/v1/teacher/courses/2/scores": {
    content: [
      {
        classroomId: 2,
        classNo: 5,
        membershipId: 1,
        studentName: "김하늘",
        studentNumber: "30512",
        lessonNumber: 1,
        correctCount: 1,
        questionCount: 2,
      },
    ],
    pageInfo: { page: 0, size: 100, hasNext: false },
  },
  "/api/v1/teacher/subjects": [{ id: 251, schoolLevel: "MIDDLE", name: "과학" }],
  ...extra,
});

export const signInAsTeacher = async (page: Page) => {
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("teacher1@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL("/teacher");
};

/** 관리자가 정지한 계정으로 로그인할 때 Supabase(GoTrue)가 돌려주는 응답. */
export const mockBannedSignIn = async (page: Page) => {
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ code: 400, error_code: "user_banned", msg: "User is banned" }),
    }),
  );
};

/** 다른 탭의 마이페이지에서 로그아웃한다. 켜 둔 화면은 그 자리에서 로그인으로 밀려난다. */
export const signOutInOtherTab = async (page: Page) => {
  const other = await page.context().newPage();
  await mockSupabaseAuth(other);
  await mockApi(other, {
    "/api/v1/student-profiles/me": STUDENT_PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
  });
  await other.goto("/mypage");
  await other.getByRole("button", { name: "로그아웃" }).click();
  await other.waitForURL("/login");
  await other.close();
};
