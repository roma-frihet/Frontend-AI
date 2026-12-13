import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  QUESTION_STATS,
  REPORT,
  SCHOOL_STUBS,
  TEACHER_LESSONS,
  mockApi,
  mockSupabaseAuth,
  pickSchool,
  signInAsTeacher,
  teacherStubs,
} from "./fixtures";

// 느린 응답에서 화면이 "불러오는 중…" 글자나 빈 상태 문구로 깜빡이지 않는지 본다.
// 위치 비교는 반올림 오차 1px를 허용한다.

const PROFILE = {
  profile: {
    schoolId: 1,
    grade: 3,
    classNumber: 5,
    seatNumber: 12,
    name: "김하늘",
    mustChangePassword: false,
  },
};

const signIn = async (page: Page) => {
  await page.goto("/login");
  await pickSchool(page);
  for (const [id, label] of [
    ["grade", "3학년"],
    ["class", "5반"],
    ["seat", "12번"],
  ]) {
    await page.locator(`#${id}`).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL("/");
};

const studentStubs = (report: unknown = REPORT) => ({
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": PROFILE,
  "/api/v1/classroom-memberships": MEMBERSHIPS,
  "/api/v1/classrooms/2/report": report,
  "/api/v1/classrooms/2/lessons": [],
});

const EMPTY_TEXTS = [
  "두 번 이상 풀면 그래프로 볼 수 있어요",
  "푼 차시가 여기에 쌓여요",
  "수업이 끝나면 틀린 문제를 여기에서",
  "문제를 풀면 차시마다 기록이",
];

const REPORT_PATH = "/api/v1/classrooms/2/report";

test("학생 반 화면은 리포트를 기다리는 동안 스켈레톤을 보이고 빈 상태 문구를 보이지 않는다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, studentStubs());
  // 시간 지연 대신 응답을 붙잡아 두었다가 단언이 끝난 뒤 내보낸다. 느린 기계에서도 흔들리지 않는다.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**${REPORT_PATH}`, async (route) => {
    await held;
    await route.fallback();
  });
  await signIn(page);
  await page.goto("/classrooms/2");

  const loading = page.getByRole("status", { name: "불러오는 중…" });
  await expect(loading).toBeVisible();
  await expect(page.getByText("불러오는 중…")).toHaveCount(0);
  for (const text of EMPTY_TEXTS) await expect(page.getByText(text)).toHaveCount(0);

  const tablist = page.getByRole("tablist");
  const loadingY = (await tablist.boundingBox())?.y ?? -1;
  await page.screenshot({ path: testInfo.outputPath("evidence-01-리포트-로딩-중.png") });

  // 차시별 기록 탭도 같다
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page).toHaveURL(/tab=scores/);
  await expect(loading).toBeVisible();
  for (const text of EMPTY_TEXTS) await expect(page.getByText(text)).toHaveCount(0);

  await page.getByRole("tab", { name: "학습 리포트" }).click();
  await expect(page).not.toHaveURL(/tab=/);
  release();
  await expect(page.getByRole("heading", { name: "3학년 과학 5반", level: 1 })).toBeVisible();
  await expect(loading).toHaveCount(0);
  await expect(page.getByText("최근 차시 정답")).toBeVisible();
  const loadedY = (await tablist.boundingBox())?.y ?? -2;
  expect(Math.abs(loadedY - loadingY)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-리포트-로딩-뒤.png") });
});

test("기록이 없는 반은 로딩이 끝난 뒤에만 빈 상태 문구를 보인다", async ({ page }) => {
  const empty = { ...REPORT, latestScore: null, scores: [], recentWrongQuestions: [] };
  await mockSupabaseAuth(page);
  await mockApi(page, studentStubs(empty), { delayMs: { [REPORT_PATH]: 500 } });
  await signIn(page);
  await page.goto("/classrooms/2");

  await expect(page.getByRole("status", { name: "불러오는 중…" })).toBeVisible();
  await expect(page.getByText("푼 차시가 여기에 쌓여요")).toHaveCount(0);

  await expect(page.getByText("푼 차시가 여기에 쌓여요")).toBeVisible();
  await expect(page.getByText("두 번 이상 풀면 그래프로 볼 수 있어요")).toBeVisible();
  await expect(page.getByText("수업이 끝나면 틀린 문제를 여기에서")).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
});

const LESSONS_PATH = "/api/v1/classrooms/2/lessons";
const WRONG_PATH = "/api/v1/classrooms/2/report/wrong-questions";

test("학생이 반 화면을 열면 지난 차시와 틀린 문제를 미리 읽어 탭을 처음 눌러도 로딩이 없다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(
    page,
    { ...studentStubs(), [WRONG_PATH]: [] },
    { delayMs: { [LESSONS_PATH]: 400, [WRONG_PATH]: 400 } },
  );
  await signIn(page);

  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === LESSONS_PATH || path === WRONG_PATH) requests.push(path);
  });

  const lessons = page.waitForResponse((r) => new URL(r.url()).pathname === LESSONS_PATH);
  const wrong = page.waitForResponse((r) => new URL(r.url()).pathname === WRONG_PATH);
  await page.goto("/classrooms/2");
  await Promise.all([lessons, wrong]);

  await page.getByRole("tab", { name: "지난 차시" }).click();
  await expect(page.getByText(/수업이 끝나면 정답과 해설을 여기에서 볼 수 있어요/)).toBeVisible({ timeout: 1000 });
  await expect(page.getByRole("status")).toHaveCount(0);

  await page.getByRole("tab", { name: "틀린 문제" }).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.getByRole("tabpanel")).toBeVisible({ timeout: 1000 });

  // staleTime 안이라 탭을 눌러도 같은 요청을 다시 보내지 않는다
  expect(requests.filter((path) => path === LESSONS_PATH)).toHaveLength(1);
  expect(requests.filter((path) => path === WRONG_PATH)).toHaveLength(1);
});

for (const how of ["hover", "focus"] as const) {
  test(`반 카드에 ${how === "hover" ? "올리면" : "포커스하면"} 리포트를 미리 읽는다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    await mockApi(page, studentStubs(), { delayMs: { [REPORT_PATH]: 300 } });
    await signIn(page);

    const link = page.getByRole("link", { name: /3학년 과학/ }).first();
    await expect(link).toBeVisible();

    const report = page.waitForResponse((r) => new URL(r.url()).pathname === REPORT_PATH);
    if (how === "hover") await link.hover();
    else await link.focus();
    await report;

    // 응답이 온 뒤 누르면 반 화면이 로딩 표시를 한 번도 거치지 않는다. 이동 중 한 프레임짜리도 잡는다.
    const sawStatus = await watchStatus(page);
    await link.click();
    await expect(page.getByRole("heading", { name: /3학년 과학 5반/, level: 1 })).toBeVisible({ timeout: 1000 });
    expect(await sawStatus()).toBe(false);
  });
}

// --- 교사 화면 ---

const menu = (page: Page, name: string) =>
  page.getByRole("complementary", { name: "교사 메뉴" }).getByRole("link", { name });

// 학급 관리의 반 카드. 차시·문제 준비 화면의 "5반" 칩과 헷갈리지 않게 주소로 고른다.
const classCard = (page: Page) => page.locator('a[href="/teacher/classrooms/2"]');

const TEACHER = "/api/v1/teacher";
const STUDENTS_PATH = `${TEACHER}/classrooms/2/students`;
const STATS_PATH = `${TEACHER}/courses/2/lessons/1/question-stats`;
const SUMMARIES_PATH = `${TEACHER}/classrooms/summaries`;
const LESSONS_PATH_T = `${TEACHER}/courses/2/lessons`;

// 1차시가 이 반에서 열린 적이 있어야 성적 탭이 통계를 부른다.
const OPENED_LESSONS = [
  { ...TEACHER_LESSONS[0], classrooms: [{ classroomId: 2, classNo: 5, status: "FINISHED" }] },
  TEACHER_LESSONS[1],
];
const teacherApi = (extra: Record<string, unknown> = {}) =>
  teacherStubs({ [LESSONS_PATH_T]: OPENED_LESSONS, [STATS_PATH]: QUESTION_STATS, ...extra });

/** 화면에 role=status(로딩 표시)가 한 번이라도 나타났는지 지켜본다. 이동 중 한 프레임짜리도 잡는다. */
const watchStatus = async (page: Page) => {
  await page.evaluate(() => {
    const w = window as unknown as { __sawStatus: boolean };
    w.__sawStatus = false;
    const check = () => {
      if (document.querySelector('[role="status"]')) w.__sawStatus = true;
    };
    check();
    new MutationObserver(check).observe(document, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { __sawStatus: boolean }).__sawStatus);
};

test("교사 반 상세는 스켈레톤으로 시작해 제목과 탭이 자리를 옮기지 않고 채워진다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi());
  await signInAsTeacher(page);

  // 시간 지연 대신 응답을 붙잡아 두었다가 단언이 끝난 뒤 내보낸다.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**${TEACHER}/classrooms`, async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/teacher/classrooms/2");

  await expect(page.getByRole("status", { name: "불러오는 중…" })).toBeVisible();
  await expect(page.getByText("불러오는 중…")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
  const tablist = page.getByRole("tablist", { name: "반 관리" });
  await expect(tablist).toBeVisible();
  const loadingY = (await tablist.boundingBox())?.y ?? -1;
  await page.screenshot({ path: testInfo.outputPath("evidence-01-반-상세-로딩-중.png") });

  release();
  await expect(page.getByRole("heading", { name: "3학년 5반 과학", level: 1 })).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  const loadedY = (await tablist.boundingBox())?.y ?? -2;
  expect(Math.abs(loadedY - loadingY)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-반-상세-로딩-뒤.png") });
});

test("교사가 반 상세를 열면 학생 탭을 미리 읽고, 성적 탭은 올리면 미리 읽어 처음 눌러도 로딩이 없다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi(), { delayMs: { [STUDENTS_PATH]: 300, [STATS_PATH]: 300 } });
  await signInAsTeacher(page);

  // 탭을 열면 use-refresh가 낡은 표시를 보고 조용히 다시 받는다. 그래서 요청 수는 세지 않고 로딩 표시만 본다.
  const students = page.waitForResponse((r) => new URL(r.url()).pathname === STUDENTS_PATH);
  await page.goto("/teacher/classrooms/2");
  await expect(page.getByRole("heading", { name: "3학년 5반 과학", level: 1 })).toBeVisible();
  await students;

  // 반에 들어온 것만으로는 성적 통계를 받지 않는다.
  const statsRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === STATS_PATH) statsRequests.push(request.url());
  });
  await page.waitForTimeout(300);
  expect(statsRequests).toHaveLength(0);

  const sawStatus = await watchStatus(page);
  await page.getByRole("tab", { name: "학생" }).click();
  await expect(page.getByText("김하늘")).toBeVisible({ timeout: 1000 });

  const scoresTab = page.getByRole("tab", { name: "성적" });
  const stats = page.waitForResponse((r) => new URL(r.url()).pathname === STATS_PATH);
  await scoresTab.hover();
  await stats;

  await scoresTab.click();
  // 선읽은 값이 있으면 클릭 직후 반 평균 칸이 채워져 있다. 없으면 300ms 지연 때문에 이 시간 안에 나오지 않는다.
  await expect(page.getByRole("region", { name: "차시별 결과" }).getByText(/\d+\.\d \/ \d+/).first()).toBeVisible({
    timeout: 300,
  });
  expect(await sawStatus()).toBe(false);
});

test("차시·문제 준비를 바로 열어도 학급 관리로 돌아올 때 로딩이 없다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi(), { delayMs: { [SUMMARIES_PATH]: 300 } });
  await signInAsTeacher(page);

  const summaries = page.waitForResponse((r) => new URL(r.url()).pathname === SUMMARIES_PATH);
  await page.goto("/teacher/prepare");
  await expect(page.getByRole("heading", { name: "차시·문제 준비", level: 1 })).toBeVisible();
  await summaries;

  const sawStatus = await watchStatus(page);
  await menu(page, "학급 관리").click();
  await expect(classCard(page)).toBeVisible({ timeout: 1000 });
  expect(await sawStatus()).toBe(false);
});

test("사이드바 링크에 올리면 그 화면의 차시를 미리 읽는다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi(), { delayMs: { [LESSONS_PATH_T]: 300 } });
  await signInAsTeacher(page);
  await expect(classCard(page)).toBeVisible();

  const link = menu(page, "차시·문제 준비");
  const requested = page.waitForRequest((r) => new URL(r.url()).pathname === LESSONS_PATH_T);
  await link.hover();
  await requested;
  await page.waitForResponse((r) => new URL(r.url()).pathname === `${LESSONS_PATH_T}/1/questions`);

  const sawStatus = await watchStatus(page);
  await link.click();
  await expect(page.getByRole("heading", { name: "차시·문제 준비", level: 1 })).toBeVisible();
  await expect(page.getByText("광합성").first()).toBeVisible({ timeout: 1000 });
  expect(await sawStatus()).toBe(false);
});

test("본 화면으로 돌아오면 로딩 없이 바로 보인다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi(), { delayMs: 200 });
  await signInAsTeacher(page);

  await classCard(page).click();
  await expect(page.getByRole("heading", { name: "3학년 5반 과학", level: 1 })).toBeVisible();
  await expect(page.getByText("광합성").first()).toBeVisible();
  await menu(page, "차시·문제 준비").click();
  await expect(page.getByRole("heading", { name: "차시·문제 준비", level: 1 })).toBeVisible();
  await expect(page.getByText("광합성").first()).toBeVisible();

  const sawStatus = await watchStatus(page);
  await menu(page, "학급 관리").click();
  await expect(classCard(page)).toBeVisible({ timeout: 1000 });
  await classCard(page).click();
  await expect(page.getByRole("heading", { name: "3학년 5반 과학", level: 1 })).toBeVisible({ timeout: 1000 });
  await expect(page.getByText("광합성").first()).toBeVisible({ timeout: 1000 });
  expect(await sawStatus()).toBe(false);
});

// --- 마이페이지 ---

const STUDENT_PROFILE_PATH = "/api/v1/student-profiles/me";
const TEACHER_MYPAGE_PATH = `${TEACHER}/mypage`;

test("학생 마이페이지는 값을 불러오는 동안 대시 대신 스켈레톤을 보이고 값이 오면 채운다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...studentStubs(),
    [STUDENT_PROFILE_PATH]: { profile: { ...PROFILE.profile, schoolName: "다원중학교", studentNumber: "30512" } },
  });
  await signIn(page);

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**${STUDENT_PROFILE_PATH}`, async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/mypage");

  const main = page.getByRole("main");
  await expect(main.getByRole("status", { name: "불러오는 중…" })).toBeVisible();
  await expect(main.getByText("–", { exact: true })).toHaveCount(0);
  await expect(main.getByText("김하늘")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-학생-마이페이지-로딩-중.png") });

  release();
  await expect(main.getByText("김하늘")).toBeVisible();
  await expect(main.getByText("다원중학교")).toBeVisible();
  await expect(main.getByRole("status")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-학생-마이페이지-로딩-뒤.png") });
});

test("학생 마이페이지는 학교 이름이 정말 없을 때만 그 칸에 대시를 보인다", async ({ page }) => {
  // PROFILE에는 schoolName이 없다.
  await mockSupabaseAuth(page);
  await mockApi(page, studentStubs(), { delayMs: { [STUDENT_PROFILE_PATH]: 300 } });
  await signIn(page);
  await page.goto("/mypage");

  const main = page.getByRole("main");
  await expect(main.getByText("–", { exact: true })).toHaveCount(0);
  await expect(main.getByText("김하늘")).toBeVisible();
  await expect(main.getByText("–", { exact: true })).toHaveCount(1);
});

test("학생 마이페이지의 참여한 수업 목록은 글자 대신 스켈레톤으로 기다린다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, studentStubs(), { delayMs: { "/api/v1/classroom-memberships": 600 } });
  await signIn(page);
  await page.goto("/mypage");

  const main = page.getByRole("main");
  await expect(main.getByRole("status", { name: "불러오는 중…" })).toBeVisible();
  await expect(main.getByText("불러오는 중…", { exact: true })).toHaveCount(0);
  await expect(main.getByText("3학년 과학 5반")).toBeVisible();
  await expect(main.getByRole("status")).toHaveCount(0);
});

test("교사 마이페이지는 값을 불러오는 동안 대시 대신 스켈레톤을 보이고 값이 오면 채운다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi());
  await signInAsTeacher(page);

  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**${TEACHER_MYPAGE_PATH}`, async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/teacher/mypage");

  const main = page.getByRole("main");
  await expect(main.getByRole("status", { name: "불러오는 중…" })).toBeVisible();
  await expect(main.getByText("–", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("complementary").getByText("–", { exact: true })).toHaveCount(0);
  await expect(main.getByText("예시 선생님")).toHaveCount(0);
  // 사이드바 이름도 "선생님" 같은 임시 글자 대신 스켈레톤이다.
  await expect(page.getByRole("complementary").getByText("선생님", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-교사-마이페이지-로딩-중.png") });

  release();
  await expect(main.getByText("예시 선생님")).toBeVisible();
  await expect(main.getByText("다원중학교")).toBeVisible();
  await expect(page.getByRole("complementary").getByText("예시 선생님")).toBeVisible();
  await expect(main.getByRole("status")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-교사-마이페이지-로딩-뒤.png") });
});

// --- 탭 크로스페이드 ---

// 브라우저의 startViewTransition 호출 횟수를 센다. 애니메이션이 그려지는 모습은 e2e로 증명하기 어려워
// "전환이 요청되는지"와 "모션 줄이기 규칙이 있는지"만 확인한다.
const countViewTransitions = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __vt: number };
    w.__vt = 0;
    const original = document.startViewTransition?.bind(document);
    if (!original) return;
    document.startViewTransition = ((arg?: unknown) => {
      w.__vt += 1;
      return original(arg as never);
    }) as typeof document.startViewTransition;
  });
const transitions = (page: Page) => page.evaluate(() => (window as unknown as { __vt: number }).__vt);

const hasReducedMotionRule = (page: Page) =>
  page.evaluate(() =>
    [...document.styleSheets].some((sheet) =>
      [...sheet.cssRules].some(
        (rule) =>
          rule instanceof CSSMediaRule &&
          rule.media.mediaText.includes("prefers-reduced-motion") &&
          rule.cssText.includes("view-transition"),
      ),
    ),
  );

test("학생 반 화면에서 탭을 옮기면 내용이 겹쳐 바뀌도록 화면 전환을 요청한다", async ({ page }) => {
  await countViewTransitions(page);
  await mockSupabaseAuth(page);
  await mockApi(page, studentStubs());
  await signIn(page);
  await page.goto("/classrooms/2");
  await expect(page.getByRole("tab", { name: "차시별 기록" })).toBeVisible();

  const before = await transitions(page);
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("tab", { name: "차시별 기록" })).toHaveAttribute("aria-selected", "true");
  expect(await transitions(page)).toBeGreaterThan(before);
  expect(await hasReducedMotionRule(page)).toBe(true);
});

test("교사 반 상세에서 탭을 옮기면 화면 전환을 요청한다", async ({ page }) => {
  await countViewTransitions(page);
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherApi());
  await signInAsTeacher(page);
  await page.goto("/teacher/classrooms/2");
  await expect(page.getByRole("tab", { name: "학생" })).toBeVisible();

  const before = await transitions(page);
  await page.getByRole("tab", { name: "학생" }).click();
  await expect(page.getByRole("tab", { name: "학생" })).toHaveAttribute("aria-selected", "true");
  expect(await transitions(page)).toBeGreaterThan(before);
});

test("모션 줄이기를 켜도 탭은 바뀌고 전환 시간을 0으로 만드는 규칙이 적용 대상이다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockSupabaseAuth(page);
  await mockApi(page, studentStubs());
  await signIn(page);
  await page.goto("/classrooms/2");
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("tab", { name: "차시별 기록" })).toHaveAttribute("aria-selected", "true");

  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(true);
  expect(await hasReducedMotionRule(page)).toBe(true);
});
