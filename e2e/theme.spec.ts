// 다크 모드(교사·관리자 화면) — 기본은 기기 설정, 오른쪽 위 버튼으로 고정할 수 있다.

import { expect, test } from "@playwright/test";

import { SCHOOLS, mockApi } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockApi(page, { "/api/v1/schools": SCHOOLS });
});

test("기기가 다크면 처음부터 다크로 보인다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/teacher/login");
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("오른쪽 위 버튼으로 다크를 고르면 새로고침해도 유지된다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/teacher/login");
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: "화면 테마" }).click();
  await page.getByRole("menuitemradio", { name: "다크" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.getByRole("button", { name: "화면 테마" }).click();
  await page.getByRole("menuitemradio", { name: "기기 설정 따르기" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("학생 화면은 기기가 다크여도 밝게 보이고 테마 버튼이 없다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "로그인" })).toBeVisible();

  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 246, 220)");
  await expect(page.getByRole("button", { name: "화면 테마" })).toHaveCount(0);
});

test("교사 화면은 학생 화면의 그림책 테마를 쓰지 않는다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/teacher/login");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await expect(page.locator("[data-storybook]")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveCSS("background-color", "rgb(255, 246, 220)");
});
