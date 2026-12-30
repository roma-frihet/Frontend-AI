import { expect, test, type Page } from "@playwright/test";

import {
  QUESTION_STATS,
  TEACHER_LESSONS,
  mockApi,
  mockSupabaseAuth,
  signInAsTeacher,
  teacherStubs,
} from "./fixtures";

// 느린 응답에서 교사 화면이 "불러오는 중…" 글자나 빈 상태 문구로 깜빡이지 않는지 본다.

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

  // 떠날 화면이 아직 문제 목록을 받는 중이면 그 로딩 표시를 돌아간 화면의 것으로 잘못 센다.
  await expect(page.getByRole("status")).toHaveCount(0);

  const sawStatus = await watchStatus(page);
  await menu(page, "학급 관리").click();
  await expect(classCard(page)).toBeVisible({ timeout: 1000 });
  await classCard(page).click();
  await expect(page.getByRole("heading", { name: "3학년 5반 과학", level: 1 })).toBeVisible({ timeout: 1000 });
  await expect(page.getByText("광합성").first()).toBeVisible({ timeout: 1000 });
  expect(await sawStatus()).toBe(false);
});

// --- 마이페이지 ---

const TEACHER_MYPAGE_PATH = `${TEACHER}/mypage`;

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
