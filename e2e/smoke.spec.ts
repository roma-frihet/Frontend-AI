import { expect, test } from "@playwright/test";

import { SCHOOL_STUBS, mockApi } from "./fixtures";

// `/`는 로그인해야 볼 수 있어서 스모크 대상이 아니다. 로그인 화면이 뜨는지로 확인한다.
test("로그인 화면이 정상 렌더링된다", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await mockApi(page, SCHOOL_STUBS);

  const response = await page.goto("/login");

  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: "로그인" })).toBeVisible();
  // 로고나 배경 그림의 주소가 틀리면 깨진 그림이 보인다.
  const broken = () =>
    page.evaluate(() =>
      [...document.images]
        .filter((img) => img.getClientRects().length > 0 && !(img.complete && img.naturalWidth > 0))
        .map((img) => img.src),
    );
  await expect.poll(broken).toEqual([]);
  expect(errors).toEqual([]);
});

test("로그인하지 않으면 학생 화면 어디로 가도 로그인 화면으로 보낸다", async ({ page }) => {
  await mockApi(page, SCHOOL_STUBS);
  for (const path of ["/", "/classrooms/2", "/shop"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login$/);
  }
});
