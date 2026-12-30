// 화면은 라이트 하나뿐이다. 기기가 다크이거나 예전에 다크를 골라 둔 브라우저에서도 라이트로 보인다.
// 학생 화면의 색은 student-theme.spec.ts에서 더 자세히 본다.

import { expect, test, type Page } from "@playwright/test";

import { SCHOOL_STUBS, mockApi, mockSupabaseAuth, signInAsTeacher, teacherStubs } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  // 테마 버튼이 있던 때 다크를 고른 기록
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs(SCHOOL_STUBS));
});

/** 토큰으로 칠한 색을 화면에 그려지는 rgb로 읽는다. */
const paint = (page: Page) =>
  page.evaluate(() => {
    const toRgb = (color: string) => {
      const context = document.createElement("canvas").getContext("2d")!;
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const body = getComputedStyle(document.body);
    return {
      background: toRgb(body.backgroundColor),
      text: toRgb(body.color),
      scheme: getComputedStyle(document.documentElement).colorScheme,
    };
  });

const LIGHT = { background: [248, 249, 255], text: [23, 28, 43], scheme: "light" };

const expectLight = async (page: Page) => {
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(await paint(page)).toEqual(LIGHT);
  await expect(page.getByRole("button", { name: "화면 테마" })).toHaveCount(0);
};

test("기기가 다크여도 학생 로그인은 라이트다", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: "로그인" })).toBeVisible();
  await expect(page.getByTestId("student-column")).toHaveCSS("background-color", "rgb(251, 247, 238)");
  await expectLight(page);
});

test("기기가 다크여도 교사 로그인과 교사 홈은 라이트고 테마 버튼이 없다", async ({ page }, testInfo) => {
  await page.goto("/teacher/login");
  const email = page.getByLabel("이메일");
  await expect(email).toBeVisible();
  await expectLight(page);
  // 공용 입력 칸의 dark: 색(흐린 바탕)이 기기 설정으로 켜지지 않는다.
  await expect(email).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.screenshot({ path: testInfo.outputPath("evidence-01-다크-기기의-교사-로그인.png") });

  await signInAsTeacher(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectLight(page);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-다크-기기의-교사-홈.png") });
});
