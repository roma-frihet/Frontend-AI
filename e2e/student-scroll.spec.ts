// 학생 화면 본문 끝에서 당기기 — 살짝 늘어나는 효과와 홈·수업 탭의 당겨서 새로고침.
//
// 휴대폰처럼 손가락 터치를 CDP로 보낸다. 마우스 휠로는 끝에서 당기는 동작을 만들 수 없다.

import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, REPORT, SCHOOL_STUBS, mockApi, mockSupabaseAuth, signInCookie } from "./fixtures";

const CLASSROOM_IDS = [2, 3, 4, 5, 6, 7];
const STUBS = {
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": {
    profile: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘", mustChangePassword: false },
  },
  // 열린 반이 여럿이라 더 보기로 펼치면 홈이 한 화면보다 길다.
  "/api/v1/classroom-memberships": CLASSROOM_IDS.map((classroomId, index) => ({
    ...MEMBERSHIPS[0],
    id: index + 1,
    classroomId,
    classNo: index + 1,
    openLessonNumber: 1,
  })),
  ...Object.fromEntries(CLASSROOM_IDS.map((id) => [`/api/v1/classrooms/${id}/report`, REPORT])),
};

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const open = async (page: Page, path: string) => {
  await mockSupabaseAuth(page);
  await mockApi(page, STUBS);
  await signInCookie(page);
  await page.goto(path);
};

/** 손가락을 (200, from)에 대고 to까지 끈 뒤, hold를 부르고 뗀다. */
const drag = async (page: Page, from: number, to: number, hold?: () => Promise<void>) => {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y == null ? [] : [{ x: 200, y }] });
  const step = from < to ? 10 : -10;
  await touch("touchStart", from);
  for (let y = from + step; step > 0 ? y <= to : y >= to; y += step) {
    await touch("touchMove", y);
    await page.waitForTimeout(16);
  }
  await hold?.();
  await touch("touchEnd");
  await cdp.detach();
};

/** 반 리포트를 몇 번 읽었는지 센다. */
const reportReads = (page: Page) => {
  let count = 0;
  page.on("request", (request) => {
    if (/\/api\/v1\/classrooms\/\d+\/report$/.test(request.url())) count += 1;
  });
  return () => count;
};

const content = (page: Page) => page.getByTestId("elastic-content").filter({ visible: true });
const indicator = (page: Page) => page.getByTestId("pull-indicator").filter({ visible: true });
const stretchOf = (page: Page) =>
  content(page).evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).d);

test("홈 맨 위에서 길게 당겼다 놓으면 다시 받고, 짧게 당기면 받지 않는다", async ({ page }, testInfo) => {
  await open(page, "/");
  await expect(page.getByRole("button", { name: "문제 풀기" }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  const reads = reportReads(page);

  // 가볍게 쓸어내리는 정도(180px)로는 새로고침하지 않는다.
  await drag(page, 200, 380);
  await page.waitForTimeout(800);
  expect(reads()).toBe(0);

  // 길게(320px) 당기면 원이 차오르고, 놓으면 다시 받는다. 위로 당길 때는 늘어나지 않는다.
  await drag(page, 150, 470, async () => {
    expect(Number(await indicator(page).evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.9);
    expect(await stretchOf(page)).toBe(1);
    await page.screenshot({ path: testInfo.outputPath("evidence-01-당겨서-새로고침.png") });
  });
  await expect.poll(reads).toBeGreaterThan(0);
});

test("상점에서는 당겨도 새로고침하지 않고 살짝만 늘어났다가 돌아온다", async ({ page }) => {
  await open(page, "/shop");
  await expect(page.getByRole("heading", { level: 1, name: "캐릭터 꾸미기" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  let reads = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/")) reads += 1;
  });

  await drag(page, 150, 500, async () => {
    const stretch = await stretchOf(page);
    expect(stretch).toBeGreaterThan(1);
    expect(stretch).toBeLessThanOrEqual(1.04);
    await expect(indicator(page)).toHaveCSS("opacity", "0");
  });
  await expect.poll(() => stretchOf(page)).toBe(1);
  await page.waitForTimeout(500);
  expect(reads).toBe(0);
});

test("평소 스크롤은 막지 않는다", async ({ page }) => {
  await open(page, "/");
  await expect(page.getByRole("button", { name: "문제 풀기" }).first()).toBeVisible();
  const scrollTop = () => page.locator("main:visible").evaluate((el) => el.scrollTop);

  // 처음에는 세 개만 보여 한 화면에 들어온다. 펼쳐야 스크롤할 만큼 길어진다.
  await page.getByRole("button", { name: /더 보기/ }).click();
  await drag(page, 650, 250);
  await expect.poll(scrollTop).toBeGreaterThan(100);
  expect(await stretchOf(page)).toBe(1);
  // 관성으로 더 내려갔을 수 있어 두 번 쓸어 올린다.
  await drag(page, 150, 750);
  await drag(page, 150, 750);
  await expect.poll(scrollTop).toBe(0);
});
