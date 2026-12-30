// 학생 화면의 공용 껍데기 — 하단 탭, 알림 토스트, 배경의 움직임, 넓은 화면, 키보드 초점.

import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  MULTI_YEAR_MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  mockApi,
  mockSupabaseAuth,
  signInCookie,
} from "./fixtures";

const STUBS = {
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": {
    profile: {
      schoolId: 1,
      schoolName: "다원중학교",
      grade: 3,
      classNumber: 5,
      seatNumber: 12,
      studentNumber: "30512",
      name: "김하늘",
      mustChangePassword: false,
    },
  },
  "/api/v1/classroom-memberships": MEMBERSHIPS,
  "/api/v1/classrooms/2/report": REPORT,
  "/api/v1/classrooms/2/lessons/1/attempt": {
    phase: "READY",
    total: 2,
    nextIndex: 0,
    nextTimeLimitSec: 30,
  },
};

const openAsStudent = async (page: Page, path: string, stubs: Record<string, unknown> = STUBS) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signInCookie(page);
  await page.goto(path);
};

const column = (page: Page) => page.getByTestId("student-column");
const nav = (page: Page) => page.getByRole("navigation", { name: "학생 메뉴" });

test("하단 탭 네 개가 정한 경로를 가리키고 지금 탭을 알린다", async ({ page }) => {
  await openAsStudent(page, "/");

  for (const [name, href] of [
    ["홈", "/"],
    ["수업", "/classrooms"],
    ["상점", "/shop"],
    ["마이", "/mypage"],
  ]) {
    await expect(nav(page).getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
  const current = nav(page).locator("[aria-current=page]");
  await expect(current).toHaveCount(1);
  await expect(current).toHaveText("홈");

  await nav(page).getByRole("link", { name: "마이", exact: true }).click();
  await expect(page).toHaveURL("/mypage");
  await expect(nav(page).locator("[aria-current=page]")).toHaveText("마이");
});

test("로그인, 가입, 비밀번호, 문제 풀이에는 하단 탭이 없다", async ({ page }) => {
  await openAsStudent(page, "/login");
  await expect(page.getByRole("heading", { level: 1, name: "로그인" })).toBeVisible();
  await expect(nav(page)).toHaveCount(0);

  await page.goto("/signup");
  await expect(page.getByRole("heading", { level: 1, name: "학생 회원가입" })).toBeVisible();
  await expect(nav(page)).toHaveCount(0);

  await page.goto("/password");
  await expect(page.getByRole("heading", { level: 1, name: "새 비밀번호를 정해 주세요" })).toBeVisible();
  await expect(nav(page)).toHaveCount(0);

  await page.goto("/lessons/2/1");
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
  await expect(nav(page)).toHaveCount(0);
});

test("알림을 누르면 열린 차시를 토스트로 알려 준다", async ({ page }) => {
  await openAsStudent(page, "/", {
    ...STUBS,
    "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], openLessonNumber: 6 }],
  });
  // 반 목록을 다 받은 뒤에 눌러야 한다.
  await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await page.getByRole("button", { name: "알림" }).click();

  const toast = column(page).locator("> [role=status]");
  await expect(toast).toHaveText("6차시 새 문제가 열렸어요!");
  await expect(toast).toHaveCSS("opacity", "1");
  await expect(toast).toHaveCSS("opacity", "0", { timeout: 4000 });
  // 지난 문구가 남으면 화면 읽기 프로그램이 다시 읽고, 같은 문구를 새로 띄워도 알리지 않는다.
  await expect(toast).toHaveText("");

  await page.getByRole("button", { name: "알림" }).click();
  await expect(toast).toHaveText("6차시 새 문제가 열렸어요!");
  await expect(toast).toHaveCSS("opacity", "1");
});

test("열린 차시가 없으면 새 알림이 없다고 알려 준다", async ({ page }) => {
  await openAsStudent(page, "/");
  await expect(page.getByText(/^지금은 풀 문제가 없어요/)).toBeVisible();
  await page.getByRole("button", { name: "알림" }).click();

  await expect(page.getByRole("status").filter({ hasText: "새 알림이 없어요." })).toHaveCSS(
    "opacity",
    "1",
  );
});

test("동작 줄이기를 켜면 배경이 움직이지 않는다", async ({ page }) => {
  const animations = () =>
    page
      .getByTestId("student-background")
      .locator("img")
      .evaluateAll((images) => images.map((image) => getComputedStyle(image).animationName));

  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/login");
  expect((await animations()).some((name) => name !== "none")).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect((await animations()).every((name) => name === "none")).toBe(true);
});

/** 본문 밖으로 나가거나 글자가 잘린 요소, 서로 겹친 카드를 모은다. */
const layoutProblems = (page: Page) =>
  page.locator("main:visible").evaluate((main) => {
    const name = (el: Element) => `${el.tagName.toLowerCase()} "${el.textContent!.slice(0, 20)}"`;
    const area = main.getBoundingClientRect();
    const outside = [...main.querySelectorAll<HTMLElement>("*")]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && (box.left < area.left - 1 || box.right > area.right + 1);
      })
      .map((el) => `밖: ${name(el)}`);
    const cut = [...main.querySelectorAll<HTMLElement>("h1, h2, p, button, a, li, td, th")]
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
      .map((el) => `잘림: ${name(el)}`);
    const cards = [...main.querySelectorAll(".shadow-card, .shadow-st-card")];
    const overlapped = cards.flatMap((a, i) =>
      cards.slice(i + 1).flatMap((b) => {
        const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        const apart =
          x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top;
        return apart ? [] : [`겹침: ${name(a)} / ${name(b)}`];
      }),
    );
    return { cards: cards.length > 0, problems: [...outside, ...cut, ...overlapped] };
  });

test("넓은 화면에서도 수업 목록과 반 화면의 카드가 겹치거나 잘리지 않는다", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAsStudent(page, "/classrooms", {
    ...STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
    "/api/v1/classrooms/2/report/wrong-questions": [
      {
        lessonNumber: 1,
        lessonTitle: "광합성",
        questionIndex: 1,
        questionId: 103,
        content: "광합성에 필요한 기체는?",
        result: "WRONG",
        correctAnswer: "이산화탄소",
        explanation: "이산화탄소입니다.",
      },
    ],
    "/api/v1/classrooms/2/lessons": [{ lessonNumber: 1, title: "광합성", status: "FINISHED" }],
  });
  await expect(page.getByRole("heading", { name: "2025학년도" })).toBeVisible();
  expect(await layoutProblems(page), "수업 목록").toEqual({ cards: true, problems: [] });

  await page.getByRole("link", { name: /3학년 과학/ }).click();
  await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
  for (const [tab, content] of [
    ["차시별 기록", "1차시 · 광합성"],
    ["성적 변화", "차시별 점수 추이와 반 평균을 함께 비교해요."],
    ["틀린 문제", "이산화탄소입니다."],
  ]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("tabpanel").getByText(content, { exact: true }).first()).toBeVisible();
    expect(await layoutProblems(page), tab).toEqual({ cards: true, problems: [] });
  }
  await page.screenshot({
    path: testInfo.outputPath("evidence-02-넓은-화면의-반-화면.png"),
    animations: "disabled",
  });
});

test("키보드로 옮기면 지금 어느 버튼에 있는지 테두리로 보인다", async ({ page }, testInfo) => {
  await openAsStudent(page, "/");
  const join = page.getByRole("button", { name: "참여하기" });
  // 카드가 나오기 전에 Tab을 누르면 다른 곳으로 간다.
  await expect(join).toBeVisible();
  // 반이 있으면 홈 맨 위 카드의 참여하기가 머리글 바로 다음 초점이다.
  await page.getByRole("link", { name: /마이페이지/ }).focus();
  await page.keyboard.press("Tab");
  await expect(join).toBeFocused();
  await expect(join).not.toHaveCSS("outline-style", "none");
  await page.screenshot({
    path: testInfo.outputPath("evidence-focus-button.png"),
    animations: "disabled",
  });
});
