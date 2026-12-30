// 화면은 라이트 하나뿐이다. 기기가 다크이거나 예전에 다크를 골라 둔 브라우저에서도 똑같이 보여야 한다.
// 일부 색만 어두워지면 글자를 읽을 수 없다. 정한 색을 적지 않고, 라이트 기기에서 본 색과 견준다.

import { expect, test, type Page } from "@playwright/test";

import { SCHOOL_STUBS, mockApi, mockSupabaseAuth, signInAsTeacher, teacherStubs } from "./fixtures";

/** 보이는 글자, 입력 칸, 버튼의 글자색과 바탕색 */
const colors = (page: Page) =>
  page.evaluate(() => ({
    scheme: getComputedStyle(document.documentElement).colorScheme,
    parts: [document.body, ...document.querySelectorAll("h1, h2, input, button, a")]
      .filter((el) => el === document.body || el.getClientRects().length > 0)
      .filter((el) => !el.closest("nextjs-portal"))
      .map((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]),
  }));

test("다크로 쓰던 기기에서도 학생과 교사 화면이 라이트 기기와 똑같이 보인다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs(SCHOOL_STUBS));
  await page.emulateMedia({ reducedMotion: "reduce" });

  const read = async (path: string, title: string) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText("불러오는 중…")).toHaveCount(0);
    return colors(page);
  };
  const readAll = async () => {
    const student = await read("/login", "로그인");
    const login = await read("/teacher/login", "로그인");
    await signInAsTeacher(page);
    const home = await read("/teacher", "학급 관리");
    await page.context().clearCookies();
    return { student, login, home };
  };

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  const light = await readAll();
  expect(light.home.scheme).toBe("light");

  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  // 테마 버튼이 있던 때 다크를 고른 기록
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  expect(await readAll()).toEqual(light);
});
