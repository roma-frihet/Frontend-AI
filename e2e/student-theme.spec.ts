// 학생 화면만의 테마와 껍데기(헤더, 하단 탭, 토스트, 배경).
// 학생 토큰과 글꼴은 학생 화면 안에서만 바뀌어야 한다. 교사 화면으로 새면 안 된다.

import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  MULTI_YEAR_MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  fillSignupAccount,
  mockApi,
  mockSupabaseAuth,
  pickSchool,
  signInAsTeacher,
  signInCookie,
  teacherStubs,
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

/** 새로고침하지 않고 화면 안에서 옮긴다. 앞 화면이 숨은 채 DOM에 남는다. */
const pushInApp = (page: Page, path: string) =>
  page.evaluate(
    (to) =>
      (window as unknown as { next: { router: { push(p: string): void } } }).next.router.push(to),
    path,
  );

const column = (page: Page) => page.getByTestId("student-column");
const nav = (page: Page) => page.getByRole("navigation", { name: "학생 메뉴" });

test("학생 화면은 Pretendard와 크림색 바탕을 쓴다", async ({ page }) => {
  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/login");

  await expect(column(page)).toHaveCSS("background-color", "rgb(251, 247, 238)");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /pretendard/i);
});

test("기기가 다크여도 학생 화면은 라이트이고 테마 버튼이 없다", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/login");

  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(column(page)).toHaveCSS("background-color", "rgb(251, 247, 238)");
  await expect(page.getByLabel("아이디")).toHaveCSS(
    "background-color",
    "rgb(255, 253, 249)",
  );
  await expect(page.getByRole("button", { name: "화면 테마" })).toHaveCount(0);
});

test("넓은 화면에서는 393px 열이 가운데에 온다", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/login");

  const box = (await column(page).boundingBox())!;
  expect(box.width).toBe(393);
  expect(Math.abs(box.x - (1280 - box.x - box.width))).toBeLessThanOrEqual(1);
  await expect(column(page).locator("..")).toHaveCSS("background-color", "rgb(237, 230, 214)");
});

/** 보이는 본문이 실제로 어떻게 그려졌는지. 토큰이 새면 글꼴, 색, 곡률, 높이 중 하나는 달라진다. */
const look = (page: Page) =>
  page.evaluate(() => {
    const main = [...document.querySelectorAll("main")].find((el) => el.offsetParent !== null)!;
    const pick = (el: Element) => {
      const s = getComputedStyle(el);
      return [
        s.fontFamily,
        s.fontSize,
        s.color,
        s.backgroundColor,
        s.borderRadius,
        s.borderColor,
        s.height,
      ];
    };
    return {
      root: ["--primary", "--radius", "--background"].map((key) =>
        getComputedStyle(document.documentElement).getPropertyValue(key),
      ),
      body: pick(document.body),
      parts: [...main.querySelectorAll("h1, input, button, a")].map(pick),
    };
  });

test("학생 화면을 거쳐 교사 로그인으로 가도 교사 모양이 그대로다", async ({ page }, testInfo) => {
  await mockApi(page, SCHOOL_STUBS);

  await page.goto("/teacher/login");
  await expect(page.getByLabel("이메일")).toBeVisible();
  const direct = await look(page);

  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: "로그인" })).toBeVisible();
  await pushInApp(page, "/teacher/login");
  await expect(page).toHaveURL("/teacher/login");
  await expect(page.getByLabel("이메일")).toBeVisible();

  expect(await look(page)).toEqual(direct);
  await page.screenshot({
    path: testInfo.outputPath("evidence-01-학생-화면을-거친-교사-로그인.png"),
  });
});

test("학생 선택 목록은 학생 모양이고 교사 선택 목록은 그대로다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs(SCHOOL_STUBS));
  await signInAsTeacher(page);

  // 학생 화면을 거친 뒤에도 교사 선택 목록이 그대로인지 본다.
  await page.goto("/signup");
  await expect(column(page)).toBeVisible();
  await fillSignupAccount(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();

  const popup = page.locator("[data-slot=select-content]:visible");
  await page.locator("#grade").click();
  await expect(popup).toHaveClass(/student-app/);
  await expect(popup).toHaveCSS("font-family", /pretendard/i);
  await expect(popup).toHaveCSS("color", "rgb(45, 38, 30)");
  await page.keyboard.press("Escape");
  await expect(popup).toHaveCount(0);

  await pushInApp(page, "/teacher");
  await page.getByRole("button", { name: "반 만들기" }).first().click();
  await page.getByRole("dialog").getByRole("combobox", { name: "학년", exact: true }).click();

  await expect(popup).toHaveCSS("font-family", /noto/i);
  await expect(popup).not.toHaveClass(/student-app/);
});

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
  await expect(current).toHaveCSS("color", "rgb(99, 179, 46)");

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
  await expect(toast).toHaveText("🔔 6차시 새 문제가 열렸어요!");
  await expect(toast).toHaveCSS("opacity", "1");
  await expect(toast).toHaveCSS("opacity", "0", { timeout: 4000 });
  // 지난 문구가 남으면 화면 읽기 프로그램이 다시 읽고, 같은 문구를 새로 띄워도 알리지 않는다.
  await expect(toast).toHaveText("");

  await page.getByRole("button", { name: "알림" }).click();
  await expect(toast).toHaveText("🔔 6차시 새 문제가 열렸어요!");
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
  // 언덕 둘을 뺀 여섯 개가 움직인다.
  expect((await animations()).filter((name) => name !== "none")).toHaveLength(6);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animations()).toEqual(Array(8).fill("none"));
});

/** 배경 그림의 아래쪽 끝이 화면 바닥에서 얼마나 떠 있는지(px). */
const groundGaps = (page: Page) =>
  page.getByTestId("student-background").evaluate((background) => {
    const floor = background.getBoundingClientRect().bottom;
    const gap = (name: string) =>
      Math.round(
        floor - background.querySelector(`img[src*="${name}"]`)!.getBoundingClientRect().bottom,
      );
    return [gap("hill-left"), gap("hill-right"), gap("sprout"), gap("leaf")];
  });

// 디자인 원본의 값. 언덕은 하단 탭 높이(68px)만큼 떠 있다.
const GROUND_WITH_NAV = [68, 68, 78, 120];
const GROUND_WITHOUT_NAV = [0, 0, 10, 52];

test("하단 탭이 없는 화면에서는 배경 언덕이 바닥에 닿는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAsStudent(page, "/");
  await expect(nav(page)).toBeVisible();
  expect(await groundGaps(page)).toEqual(GROUND_WITH_NAV);

  for (const path of ["/login", "/signup", "/signup/profile", "/password", "/lessons/2/1"]) {
    await page.goto(path);
    await expect(page.locator("main:visible")).toBeVisible();
    // signInCookie 상태에서도 로그인으로 튕기지 않고 그 화면이 열려야 한다.
    await expect(page).toHaveURL(path);
    // 가입 정보 화면은 세션을 읽은 뒤에야 아이디가 보인다. 그 전엔 로그인으로 튕길 수 있다.
    if (path === "/signup/profile") {
      await expect(page.getByText("kim_01", { exact: true }).first()).toBeVisible();
    }
    expect(await groundGaps(page), path).toEqual(GROUND_WITHOUT_NAV);
  }

  // 앞 화면이 숨은 채 DOM에 남아도 지금 보이는 화면을 따른다.
  await pushInApp(page, "/mypage");
  await expect(nav(page)).toBeVisible();
  await expect.poll(() => groundGaps(page)).toEqual(GROUND_WITH_NAV);
  await pushInApp(page, "/password");
  await expect(page.getByRole("heading", { name: "새 비밀번호를 정해 주세요" })).toBeVisible();
  await expect.poll(() => groundGaps(page)).toEqual(GROUND_WITHOUT_NAV);
});

test("긴 문제도 풀이 화면 안에서 끝까지 내려 볼 수 있다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await openAsStudent(page, "/lessons/2/1", {
    ...STUBS,
    "/api/v1/classrooms/2/lessons/1/attempt": {
      phase: "IN_QUESTION",
      total: 2,
      nextIndex: 0,
      current: {
        questionIndex: 0,
        remainingMillis: 30_000,
        draftOptionId: null,
        draftText: null,
        question: {
          id: 1,
          type: "MULTIPLE_CHOICE",
          content: "긴 문제 ".repeat(200),
          timeLimitSec: 30,
          options: [{ id: 1, displayOrder: 0, content: "보기" }],
        },
      },
    },
  });

  const submit = page.getByRole("button", { name: "제출" });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
  // 배경 그림에 덮이지 않고 눌린다.
  await page.getByRole("button", { name: "보기" }).click();
  await expect(submit).toBeEnabled();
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
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
  // 누른 뒤 마우스가 그대로 있어도 지금 탭은 초록이다.
  await expect(page.getByRole("tab", { name: "차시별 기록" })).toHaveCSS("color", "rgb(75, 141, 33)");
  await page.screenshot({
    path: testInfo.outputPath("evidence-02-넓은-화면의-반-화면.png"),
    animations: "disabled",
  });
});

test("초록 버튼은 키보드로 옮겨 왔을 때만 초점 테두리가 보인다", async ({ page }, testInfo) => {
  await openAsStudent(page, "/");
  const join = page.getByRole("button", { name: "참여하기" });
  // 반이 있으면 홈 맨 위 카드의 참여하기가 머리글 바로 다음 초점이다.
  await page.getByRole("link", { name: /마이페이지/ }).focus();
  await page.keyboard.press("Tab");
  await expect(join).toBeFocused();

  await expect(join).toHaveCSS("outline-style", "solid");
  await expect(join).toHaveCSS("outline-width", "2px");
  await expect(join).toHaveCSS("outline-color", "rgb(99, 179, 46)");
  // 버튼 아래 3px 그림자와 겹치지 않게 그만큼 띄운다.
  await expect(join).toHaveCSS("outline-offset", "3px");
  await expect(join).toHaveCSS("box-shadow", "rgb(75, 141, 33) 0px 3px 0px 0px");
  await page.screenshot({
    path: testInfo.outputPath("evidence-focus-button.png"),
    animations: "disabled",
  });

  await join.blur();
  // 누르면 수업 코드 창이 열리므로, 마우스를 누른 순간의 초점만 보고 버튼 밖에서 뗀다.
  await join.hover();
  await page.mouse.down();
  await expect(join).toBeFocused();
  await expect(join).toHaveCSS("outline-style", "none");
  await page.mouse.move(0, 0);
  await page.mouse.up();
});
