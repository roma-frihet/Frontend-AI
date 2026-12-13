import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, REPORT, SCHOOL_STUBS, mockApi, mockSupabaseAuth, pickSchool } from "./fixtures";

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

    const reportRequested = page.waitForRequest((r) => new URL(r.url()).pathname === REPORT_PATH);
    if (how === "hover") await link.hover();
    else await link.focus();
    await reportRequested;

    // 응답이 올 때까지 기다린 뒤 누르면 반 화면에서 스켈레톤이 보이지 않는다
    await page.waitForTimeout(500);
    await link.click();
    await expect(page.getByRole("heading", { name: /3학년 과학 5반/, level: 1 })).toBeVisible();
    await expect(page.getByRole("status")).toHaveCount(0);
  });
}
