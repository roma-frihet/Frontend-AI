// 상점 — 마스코트의 색과 장신구를 바꿔 본다. 저장하지 않고, 포인트도 쓰지 않는다.

import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, SCHOOL_STUBS, mockApi, mockSupabaseAuth, signInCookie } from "./fixtures";

const STUBS = {
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": {
    profile: {
      schoolId: 1,
      grade: 3,
      classNumber: 5,
      seatNumber: 12,
      name: "김하늘",
      mustChangePassword: false,
    },
  },
  "/api/v1/classroom-memberships": MEMBERSHIPS,
};

const BASIC = "rgb(255, 217, 66)";
const MINT = "rgb(185, 234, 213)";

const openShop = async (page: Page) => {
  await mockSupabaseAuth(page);
  await mockApi(page, STUBS);
  await signInCookie(page);
  await page.goto("/shop");
  await expect(page.getByRole("heading", { level: 1, name: "캐릭터 꾸미기" })).toBeVisible();
};

const option = (page: Page, name: string) => page.getByRole("button", { name });
const toast = (page: Page, message: string) =>
  page.getByRole("status").filter({ hasText: message });

/** 몸, 왼팔, 오른팔이 모두 같은 색이어야 한다. */
const expectBodyColor = async (page: Page, color: string) => {
  const body = page.getByTestId("mascot-body").filter({ visible: true });
  await expect(body).toHaveCount(3);
  for (const part of await body.all()) await expect(part).toHaveCSS("fill", color);
};

test("색을 고르면 마스코트 색이 바뀌고 토스트가 뜬다", async ({ page }, testInfo) => {
  await openShop(page);
  await expect(option(page, "기본")).toHaveAttribute("aria-pressed", "true");
  await expectBodyColor(page, BASIC);

  for (const [name, color] of [
    ["피치", "rgb(255, 183, 156)"],
    ["하늘", "rgb(174, 224, 255)"],
    ["민트", MINT],
  ]) {
    await option(page, name).click();
    await expect(option(page, name)).toHaveAttribute("aria-pressed", "true");
    await expectBodyColor(page, color);
  }

  await expect(toast(page, "캐릭터 색상을 적용했어요!")).toHaveCSS("opacity", "1");
  await expect(option(page, "기본")).toHaveAttribute("aria-pressed", "false");
  await expect(option(page, "피치")).toHaveAttribute("aria-pressed", "false");
  await page.screenshot({ path: testInfo.outputPath("evidence-01-민트색-마스코트.png") });
});

for (const [name, testId] of [
  ["둥근 안경", "mascot-glasses"],
  ["새싹 스카프", "mascot-ribbon"],
]) {
  test(`${name}: 장신구를 누르면 쓰고 다시 누르면 벗는다`, async ({ page }, testInfo) => {
    await openShop(page);
    const item = option(page, name);
    const worn = page.getByTestId(testId);
    await expect(item).toHaveAttribute("aria-pressed", "false");
    await expect(worn).toHaveCount(0);

    await item.click();
    await expect(worn).toBeVisible();
    await expect(item).toHaveAttribute("aria-pressed", "true");
    await expect(toast(page, "장신구를 미리 착용해 봤어요!")).toHaveCSS("opacity", "1");
    await page.screenshot({ path: testInfo.outputPath(`evidence-01-${name}.png`) });

    await item.click();
    await expect(worn).toHaveCount(0);
    await expect(item).toHaveAttribute("aria-pressed", "false");
    await expect(toast(page, "장신구를 벗었어요.")).toHaveCSS("opacity", "1");
  });
}

test("색과 장신구가 제목이 있는 묶음으로 읽힌다", async ({ page }) => {
  await openShop(page);
  await expect(
    page.getByRole("group", { name: "캐릭터 색상", exact: true }).getByRole("button"),
  ).toHaveText(["기본", "민트", "피치", "하늘"]);
  await expect(
    page.getByRole("group", { name: "장신구", exact: true }).getByRole("button"),
  ).toHaveCount(2);
});

test("포인트와 가격은 준비 중이라고만 보이고 장신구는 바로 써 볼 수 있다", async ({ page }, testInfo) => {
  await openShop(page);
  await expect(page.getByText("포인트 준비 중", { exact: true })).toBeVisible();

  await expect(page.locator("main:visible").getByText(/\d+P/)).toHaveCount(0);
  await expect(page.getByText("준비 중", { exact: true })).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: testInfo.outputPath("evidence-1-준비-중.png"), animations: "disabled" });

  await option(page, "둥근 안경").click();
  await option(page, "새싹 스카프").click();
  await expect(page.getByTestId("mascot-glasses")).toBeVisible();
  await expect(page.getByTestId("mascot-ribbon")).toBeVisible();
  await expect(page.getByText("포인트 준비 중", { exact: true })).toBeVisible();
});

test("다른 탭에 다녀와도 남고 새로고침하면 처음 모습으로 돌아온다", async ({ page }) => {
  await openShop(page);
  await option(page, "민트").click();
  await option(page, "둥근 안경").click();

  const menu = page.getByRole("navigation", { name: "학생 메뉴" });
  await menu.getByRole("link", { name: "마이" }).click();
  await expect(page).toHaveURL("/mypage");
  await menu.getByRole("link", { name: "상점" }).click();
  await expect(page).toHaveURL("/shop");
  await expectBodyColor(page, MINT);
  await expect(page.getByTestId("mascot-glasses").filter({ visible: true })).toHaveCount(1);

  await page.reload();
  await expectBodyColor(page, BASIC);
  await expect(option(page, "기본")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("mascot-glasses")).toHaveCount(0);
});

test("로그인하지 않으면 로그인으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, STUBS);
  await page.goto("/shop");
  await expect(page).toHaveURL("/login");
});
