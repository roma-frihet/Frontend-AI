// 켜 둔 홈과 수업 탭은 선생님이 차시를 열고 닫으면 새로고침 없이 바뀐다.

import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, REPORT, mockApi, mockSupabaseAuth, signInCookie } from "./fixtures";

const PATHS = { list: "/api/v1/classroom-memberships", report: "/api/v1/classrooms/2/report" };

/** 6차시를 열고 닫을 수 있는 반 하나. 화면의 시계는 테스트가 돌린다. */
const openApp = async (page: Page, path: string) => {
  const lesson = { open: false };
  const reads = { list: 0, report: 0 };
  await mockSupabaseAuth(page);
  await mockApi(page, {
    "/api/v1/student-profiles/me": { profile: { name: "김하늘", mustChangePassword: false } },
    "/api/v1/classrooms/2/lessons": [],
  });
  await page.route(`**${PATHS.list}`, (route) => {
    reads.list += 1;
    return route.fulfill({
      json: [{ ...MEMBERSHIPS[0], openLessonNumber: lesson.open ? 6 : null }],
    });
  });
  await page.route(`**${PATHS.report}`, (route) => {
    reads.report += 1;
    return route.fulfill({
      json: {
        ...REPORT,
        openLesson: lesson.open
          ? { lessonNumber: 6, title: "식물의 호흡", questionCount: 1, phase: "READY", nextIndex: 0 }
          : null,
      },
    });
  });
  await signInCookie(page);
  await page.clock.install();
  await page.goto(path);
  await expect.poll(() => reads.report).toBeGreaterThan(0);
  return { lesson, reads };
};

/** 화면을 숨기거나 다시 보인다. */
const setVisible = (page: Page, visible: boolean) =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  }, visible ? "visible" : "hidden");

/** 화면 낭독기에 한 번 읽히는 새 문제 알림 */
const alertOfNew = (page: Page) => page.getByRole("status").filter({ hasText: "새 문제가 열렸어요" });

const solve = (page: Page) => page.getByRole("button", { name: "문제 풀기" });

for (const { name, path } of [
  { name: "홈", path: "/" },
  { name: "수업 탭", path: "/classrooms" },
  { name: "반 화면", path: "/classrooms/2" },
]) {
  test(`${name}: 켜 두면 차시가 열리고 닫힌 것이 10초 안에 보인다`, async ({ page }, testInfo) => {
    const { lesson } = await openApp(page, path);
    await expect(solve(page)).toHaveCount(0);

    lesson.open = true;
    await page.clock.runFor(10_000);
    await expect(solve(page)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("evidence-1-저절로-열림.png") });

    lesson.open = false;
    await page.clock.runFor(10_000);
    await expect(solve(page)).toHaveCount(0);
  });
}

test("홈을 켜 둔 동안 열린 문제만 새 문제로 알리고, 들어올 때 열려 있던 문제는 알리지 않는다", async ({
  page,
}) => {
  const { lesson, reads } = await openApp(page, "/");
  await expect(alertOfNew(page)).toHaveCount(0);
  lesson.open = true;
  await page.clock.runFor(10_000);
  await expect(alertOfNew(page)).toHaveText("새 문제가 열렸어요. 6차시 · 식물의 호흡");

  // 다른 화면에 다녀오면 이미 본 문제다.
  await page.getByRole("link", { name: "상점" }).click();
  await expect(page.getByRole("heading", { name: "캐릭터 꾸미기" })).toBeVisible();
  await page.getByRole("link", { name: "홈" }).click();
  await expect(solve(page)).toBeVisible();
  const before = reads.list;
  await page.clock.runFor(10_000);
  await expect.poll(() => reads.list).toBeGreaterThan(before);
  await expect(alertOfNew(page)).toHaveCount(0);

  await page.reload();
  await expect(solve(page)).toBeVisible();
  await expect(alertOfNew(page)).toHaveCount(0);
});

test("바뀐 것이 없으면 반 목록만 받고 리포트는 다시 받지 않는다", async ({ page }) => {
  const { reads } = await openApp(page, "/");
  const before = { ...reads };
  await page.clock.runFor(10_000);
  await expect.poll(() => reads.list).toBe(before.list + 1);
  await page.waitForTimeout(300);
  expect(reads.report).toBe(before.report);
});

test("화면이 보이지 않는 동안에는 요청하지 않고 돌아오면 바로 받는다", async ({ page }) => {
  const { lesson, reads } = await openApp(page, "/");
  await setVisible(page, false);
  const before = { ...reads };
  lesson.open = true;
  await page.clock.runFor(30_000);
  await page.waitForTimeout(300);
  expect(reads).toEqual(before);

  await setVisible(page, true);
  await expect(solve(page)).toBeVisible();
});

test("수업 코드를 적는 중에 다시 받아도 적던 글자가 남는다", async ({ page }) => {
  const { lesson, reads } = await openApp(page, "/");
  await page.getByRole("button", { name: "참여하기", exact: true }).click();
  const code = page.getByRole("textbox", { name: "수업 코드" });
  await code.fill("7K3");
  const before = reads.list;
  lesson.open = true;
  await page.clock.runFor(10_000);
  await expect.poll(() => reads.list).toBeGreaterThan(before);
  await expect(page.locator("button", { hasText: "문제 풀기" })).toBeVisible();
  await expect(code).toHaveValue("7K3");
  await expect(code).toBeFocused();
});

test("리포트를 계속 받지 못하면 다시 받는 동안에도 오류 안내가 남고, 되살아나면 저절로 보인다", async ({
  page,
}) => {
  const { lesson, reads } = await openApp(page, "/");
  let fail = true;
  let release = () => {};
  let held = Promise.resolve();
  await page.route(`**${PATHS.report}`, async (route) => {
    await held;
    return fail ? route.fulfill({ status: 500 }) : route.fallback();
  });
  lesson.open = true;
  const retry = page.getByRole("button", { name: "다시 불러오기" });
  // 목록을 받고 실패한 뒤 한 번 더 시도할 때까지 시계를 돌린다.
  await expect(async () => {
    await page.clock.runFor(1000);
    await expect(retry).toBeVisible({ timeout: 200 });
  }).toPass();

  held = new Promise<void>((resolve) => (release = resolve));
  const [again] = await Promise.all([
    page.waitForRequest(`**${PATHS.report}`),
    page.clock.runFor(9000),
  ]);
  expect(again).toBeTruthy();
  await expect(retry).toBeVisible();

  fail = false;
  const before = reads.report;
  release();
  await expect(solve(page)).toBeVisible();
  expect(reads.report).toBe(before + 1);
});
