import { expect, test, type Page } from "@playwright/test";

import {
  QUESTION_STATS,
  TEACHER_LESSONS,
  mockApi,
  mockSupabaseAuth,
  signInAsTeacher,
  teacherStubs,
} from "./fixtures";

// 불러오기에 실패한 것을 "없음"으로 보여 주면 교사가 자료가 사라졌다고 오해한다.

const API = "/api/v1/teacher";
const OPEN = {
  [`${API}/courses/2/lessons`]: [
    { ...TEACHER_LESSONS[0], classrooms: [{ classroomId: 2, classNo: 5, status: "OPEN" }] },
    TEACHER_LESSONS[1],
  ],
  [`${API}/courses/2/lessons/1/question-stats`]: [{ ...QUESTION_STATS[0], status: "OPEN" }],
};

const setup = async (page: Page, stubs: Record<string, unknown> = {}) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs(stubs));
  await signInAsTeacher(page);
};

/** 이 경로의 읽기만 500으로 떨어뜨린다. */
const breakPath = async (page: Page, path: string) => {
  const state = { broken: true };
  await page.route(
    (url) => url.pathname === path,
    (route) =>
      state.broken && route.request().method() === "GET"
        ? route.fulfill({
            status: 500,
            json: { status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" },
          })
        : route.fallback(),
  );
  return state;
};

const alertIn = (page: Page) => page.getByText("잠시 문제가 생겼어요.").first();

/** [화면, 주소, 실패할 요청, 나오면 안 되는 빈 상태 안내, 다시 불러온 뒤 보이는 것] */
const SCREENS: [string, string, string, RegExp, RegExp][] = [
  ["학급 관리(내 수업)", "/teacher", `${API}/mypage`, /첫 반을 만들어 주세요/, /열린 차시 없음|마감|진행 중/],
  ["학급 관리(반 카드)", "/teacher", `${API}/classrooms/summaries`, /아직 반이 없어요/, /열린 차시 없음|마감|진행 중/],
  ["차시·문제 준비(수업)", "/teacher/prepare", `${API}/mypage`, /반을 먼저 만들어 주세요/, /광합성이 일어나는 곳은/],
  ["차시·문제 준비(차시)", "/teacher/prepare", `${API}/courses/2/lessons`, /차시를 추가하면|첫 차시를/, /광합성이 일어나는 곳은/],
  ["차시·문제 준비(문제)", "/teacher/prepare", `${API}/courses/2/lessons/1/questions`, /아직 문제가 없어요/, /광합성이 일어나는 곳은/],
  ["학생 탭", "/teacher/classrooms/2?tab=students", `${API}/classrooms/2/students`, /아직 참여한 학생이 없어요/, /김하늘/],
  ["학생별 보기(학생)", "/teacher/classrooms/2?lesson=1&view=students", `${API}/classrooms/2/students`, /아직 이 반에 학생이 없어요/, /김하늘/],
  ["학생별 보기(점수)", "/teacher/classrooms/2?lesson=1&view=students", `${API}/courses/2/scores`, /응답하지 않은 학생|응답 안 함/, /김하늘/],
  ["차시 상세 통계", "/teacher/classrooms/2?lesson=1", `${API}/courses/2/lessons/1/question-stats`, /평균 맞힌 문제/, /평균 맞힌 문제/],
  ["열기 전 차시", "/teacher/classrooms/2?lesson=2", `${API}/courses/2/lessons/2/questions`, /문제가 없어서 열 수 없어요/, /문제가 없어서 열 수 없어요/],
  ["반 비교", "/teacher/classrooms/2?lesson=1&view=compare", `${API}/courses/2/lessons/1/question-stats`, /둘 이상이면/, /반별 비교/],
  ["성적 탭", "/teacher/classrooms/2?tab=scores", `${API}/courses/2/lessons/1/question-stats`, /전체 평균/, /전체 평균/],
  ["수업 중 화면", "/teacher/classrooms/2/live?lesson=1", `${API}/courses/2/lessons/1/question-stats`, /아직 \d+명|모두 응답했어요/, /아직 \d+명|모두 응답했어요/],
  ["마이페이지", "/teacher/mypage", `${API}/mypage`, /^–$/, /다원중학교/],
];

for (const [name, path, broken, empty, loaded] of SCREENS) {
  test(`${name}: 못 불러오면 이유를 알리고 다시 불러올 수 있다`, async ({ page }) => {
    await setup(page);
    const state = await breakPath(page, broken);
    await page.goto(path);

    const main = page.locator("body");
    await expect(alertIn(page)).toBeVisible();
    await expect(main.getByText(empty)).toHaveCount(0);

    state.broken = false;
    await page.getByRole("button", { name: "다시 불러오기" }).first().click();
    await expect(main.getByText(loaded).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "다시 불러오기" })).toHaveCount(0);
  });
}

test("학생 화면 미리보기: 못 불러오면 문제가 없다고 하지 않는다", async ({ page }) => {
  await setup(page);
  const state = await breakPath(page, `${API}/courses/2/lessons/1/questions`);
  await page.goto("/teacher/classrooms/2?lesson=1");
  await page.getByRole("button", { name: "학생 화면 미리보기" }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("잠시 문제가 생겼어요.")).toBeVisible();
  await expect(dialog.getByText(/아직 문제가 없어요/)).toHaveCount(0);
  state.broken = false;
  await dialog.getByRole("button", { name: "다시 불러오기" }).click();
  await expect(dialog).toContainText("광합성이 일어나는 곳은?");
});

test("수업 중 화면은 점수를 모르면 학생을 미제출로 보여 주지 않는다", async ({ page }, testInfo) => {
  await setup(page, OPEN);
  const state = await breakPath(page, `${API}/courses/2/scores`);
  await page.goto("/teacher/classrooms/2/live?lesson=1");
  await page.getByRole("button", { name: "미제출 학생 이름 보기" }).click();

  const names = page.getByRole("region", { name: "아직 답하지 않은 학생" });
  await expect(names.getByRole("status")).toBeVisible();
  await expect(names.getByText("김하늘")).toHaveCount(0);
  await expect(names.getByText("잠시 문제가 생겼어요.")).toBeVisible();
  await expect(names.getByText("김하늘")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-1-점수를-못-받은-수업-화면.png") });

  // 김하늘은 이미 답했다.
  state.broken = false;
  await expect(names.getByText("모두 답했어요.")).toBeVisible();
});

test("한 번 받은 뒤 다시 받기에 실패하면 보던 내용을 지우지 않는다", async ({ page }) => {
  await setup(page);
  await page.goto("/teacher/classrooms/2?tab=students");
  await expect(page.getByRole("row", { name: /김하늘/ })).toBeVisible();

  await breakPath(page, `${API}/classrooms`);
  await breakPath(page, `${API}/courses/2/lessons`);
  const failed = page.waitForResponse((response) => response.status() === 500);
  await page.getByRole("tab", { name: "수업 진행" }).click();
  await failed;
  await page.waitForTimeout(2000); // 한 번 더 시도(1초 뒤)까지 실패한 다음을 본다.
  await expect(page.getByRole("heading", { name: "3학년 5반 과학" })).toBeVisible();
  await expect(page.getByRole("button", { name: "차시 보기" }).first()).toBeVisible();
});

test("수업 중 화면은 현황을 받기 전이나 처음부터 못 받는 동안 모두 응답했다거나 아직이라고 하지 않는다", async ({
  page,
}) => {
  await setup(page, OPEN);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let broken = true;
  let reads = 0;
  await page.route(
    (url) => url.pathname === `${API}/courses/2/lessons/1/question-stats`,
    async (route) => {
      reads += 1;
      await held;
      return broken
        ? route.fulfill({
            status: 500,
            json: { status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" },
          })
        : route.fallback();
    },
  );
  // 화면에 잠깐이라도 나온 글자를 모두 모은다.
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => {
      const text = document.body?.innerText ?? "";
      const wrong = /모두 응답했어요|아직 \d+명|열기 전/.exec(text);
      if (wrong) seen.push(wrong[0]);
      if (text.includes("잠시 문제가 생겼어요.")) Object.assign(window, { failedOnce: true });
      else if ("failedOnce" in window) seen.push("오류 안내가 사라짐");
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);

  await page.goto("/teacher/classrooms/2/live?lesson=1");
  await expect(page.getByText("3학년 5반, 3초마다 갱신")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("불러오는 중…");
  expect(await seen()).toEqual([]);

  release();
  await expect(alertIn(page)).toBeVisible();
  // 저절로 다시 읽는 동안에도 안내가 그대로 있다.
  const before = reads;
  await expect.poll(() => reads, { timeout: 10_000 }).toBeGreaterThan(before + 1);
  expect(await seen()).toEqual([]);

  broken = false;
  await expect(page.getByText(/모두 응답했어요|아직 \d+명/)).toBeVisible({ timeout: 10_000 });
});

test("수업 중 화면은 점수를 새로 받지 못하면 이름 목록이 늦을 수 있다고 알린다", async ({ page }) => {
  await setup(page, OPEN);
  await page.goto("/teacher/classrooms/2/live?lesson=1");
  await page.getByRole("button", { name: "미제출 학생 이름 보기" }).click();
  const names = page.getByRole("region", { name: "아직 답하지 않은 학생" });
  await expect(names.getByText("모두 답했어요.")).toBeVisible();

  const state = await breakPath(page, `${API}/courses/2/scores`);
  await expect(names.getByText(/새로 받지 못하고 있어요/)).toBeVisible({ timeout: 10_000 });
  await expect(names.getByText("모두 답했어요.")).toBeVisible();
  state.broken = false;
  await expect(names.getByText(/새로 받지 못하고 있어요/)).toHaveCount(0, { timeout: 10_000 });
});

test("차시 목록을 받는 동안에는 차시를 추가하라고 하지 않는다", async ({ page }) => {
  await setup(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname === `${API}/courses/2/lessons`,
    async (route) => {
      await held;
      return route.fallback();
    },
  );
  await page.goto("/teacher/prepare");
  await expect(page.getByRole("heading", { name: "차시", exact: true })).toBeVisible();
  await expect(page.getByText("불러오는 중…").first()).toBeVisible();
  await expect(page.getByText(/차시를 추가하면/)).toHaveCount(0);
  release();
  await expect(page.getByText(/광합성이 일어나는 곳은/).first()).toBeVisible();
});
