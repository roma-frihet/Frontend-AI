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
  await mockApi(page, studentStubs(), { delayMs: { [REPORT_PATH]: 800 } });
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
  await expect(loading).toBeVisible();
  for (const text of EMPTY_TEXTS) await expect(page.getByText(text)).toHaveCount(0);

  await page.getByRole("tab", { name: "학습 리포트" }).click();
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
