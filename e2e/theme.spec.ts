// 다크 모드 — 기본은 기기 설정, 오른쪽 위 버튼으로 고정할 수 있다.
// 학생 화면은 라이트 고정이라 교사 로그인에서 본다(학생 쪽은 student-theme.spec.ts).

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
