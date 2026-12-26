// 새 학생 디자인과 나란히 놓고 볼 스크린샷. 자료는 디자인 원본의 내용과 같게 맞춘다.

import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

import {
  MEMBERSHIPS,
  SCHOOL_STUBS,
  mockApi,
  mockSupabaseAuth,
  pickSchool,
  signInCookie,
} from "./fixtures";

const LESSON_TITLES = [
  "세포의 구조",
  "뿌리와 물 흡수",
  "증산 작용",
  "잎의 구조",
  "광합성과 산물",
  "식물의 호흡",
];

const CLASSROOM = {
  ...MEMBERSHIPS[0],
  openLessonNumber: 6,
  joinedAt: "2026-03-04T09:00:00+09:00",
};

const LATEST_SCORE = {
  lessonNumber: 5,
  correctCount: 5,
  questionCount: 5,
  classAverageCorrect: 3.6,
  isScoreVisible: true,
};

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
  "/api/v1/classroom-memberships": [CLASSROOM],
  "/api/v1/classrooms/2/report/wrong-questions": [],
  "/api/v1/classrooms/2/report": {
    classroomId: 2,
    classNo: 5,
    grade: 3,
    subjectName: "과학",
    openLesson: {
      lessonNumber: 6,
      title: "식물의 호흡",
      questionCount: 5,
      phase: "READY",
      nextIndex: 0,
    },
    latestScore: LATEST_SCORE,
    scores: [
      ...[2, 3, 3, 4].map((correctCount, index) => ({
        lessonNumber: index + 1,
        correctCount,
        questionCount: 5,
        classAverageCorrect: 3.0,
        isScoreVisible: true,
      })),
      LATEST_SCORE,
      {
        lessonNumber: 6,
        correctCount: null,
        questionCount: 5,
        classAverageCorrect: null,
        isScoreVisible: false,
      },
    ],
    totalCorrectCount: 17,
    totalQuestionCount: 25,
    recentWrongQuestions: [],
  },
  "/api/v1/classrooms/2/lessons": LESSON_TITLES.map((title, index) => ({
    lessonNumber: index + 1,
    title,
    status: index === 5 ? "OPEN" : "FINISHED",
  })),
};

const open = async (page: Page, path: string, stubs: Record<string, unknown> = STUBS) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signInCookie(page);
  await page.goto(path);
  // 개발 서버의 Next 표시가 하단 탭을 가린다.
  await page.addStyleTag({ content: "nextjs-portal{display:none}" });
};

const shoot = async (page: Page, testInfo: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  await page.screenshot({
    path: testInfo.outputPath(`evidence-${name}-${page.viewportSize()!.width}.png`),
    animations: "disabled",
  });
};

const pickNumber = async (page: Page) => {
  for (const [id, label] of [
    ["grade", "3학년"],
    ["class", "5반"],
    ["seat", "12번"],
  ]) {
    await page.locator(`#${id}`).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
  await expect(page.locator("[data-slot=select-content]:visible")).toHaveCount(0);
};

const expectCard = async (page: Page) => {
  const card = page.locator("main:visible > div").first();
  await expect(card).toHaveCSS("border-radius", "20px");
  await expect(card).toHaveCSS("border-top-color", "rgb(239, 230, 213)");
};

/** 입력 칸과 선택 칸은 같은 치수다. */
const expectField = async (field: Locator) => {
  expect((await field.boundingBox())!.height).toBe(44);
  await expect(field).toHaveCSS("border-radius", "12px");
  await expect(field).toHaveCSS("background-color", "rgb(255, 253, 249)");
};

const expectGreenButton = async (button: Locator, height: number, radius: string) => {
  expect((await button.boundingBox())!.height).toBe(height);
  await expect(button).toHaveCSS("border-radius", radius);
  await expect(button).toHaveCSS("background-color", "rgb(99, 179, 46)");
  await expect(button).toHaveCSS("box-shadow", /rgb\(75, 141, 33\) 0px 3px 0px/);
};

const expectPlainButton = async (button: Locator) => {
  expect((await button.boundingBox())!.height).toBe(44);
  await expect(button).toHaveCSS("border-radius", "12px");
  await expect(button).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(button).toHaveCSS("border-top-color", "rgb(229, 220, 201)");
};

for (const size of [
  { width: 390, height: 844 },
  { width: 393, height: 852 },
]) {
  test.describe(`${size.width}x${size.height}`, () => {
    test.use({ viewport: size });

    test("헤더와 하단 탭이 디자인의 치수와 같다", async ({ page }, testInfo) => {
      await open(page, "/");
      await expect(page.getByRole("link", { name: /3학년 과학 5반/ })).toBeVisible();

      // 디자인 원본에서 잰 값. 헤더 52px, 아이콘 버튼 36px, 하단 탭 71.5px(위 선 포함).
      const header = page.locator("header:visible");
      expect((await header.boundingBox())!.height).toBe(52);
      const bell = (await page.getByRole("button", { name: "알림" }).boundingBox())!;
      expect([bell.width, bell.height]).toEqual([36, 36]);
      await expect(header.getByText("다시봄")).toHaveCSS("font-size", "20px");
      await expect(header.getByText("다시봄")).toHaveCSS("color", "rgb(90, 62, 36)");

      const nav = page.getByRole("navigation", { name: "학생 메뉴" });
      const box = (await nav.boundingBox())!;
      expect(box.height).toBe(71.5);
      expect(box.y + box.height).toBe(size.height);
      await expect(nav.getByText("홈")).toHaveCSS("font-size", "11px");
      // 교사 화면의 antialiased를 물려받으면 작은 글자가 디자인보다 가늘어진다.
      await expect(nav.getByText("홈")).toHaveCSS("-webkit-font-smoothing", "auto");
      await expect(nav.getByRole("link", { name: "수업" })).toHaveCSS("color", "rgb(141, 132, 119)");

      await shoot(page, testInfo, "home");
    });

    test("로그인 화면의 로고 줄도 헤더와 같은 자리에 온다", async ({ page }, testInfo) => {
      await open(page, "/login");
      await expect(page.getByRole("heading", { level: 1, name: "로그인" })).toBeVisible();
      expect((await page.locator("header:visible").boundingBox())!.height).toBe(52);
      await shoot(page, testInfo, "login");
    });

    test("로그인: 카드, 입력 칸, 선택 칸, 초록 버튼", async ({ page }, testInfo) => {
      await open(page, "/login");
      await expectCard(page);
      for (const id of ["grade", "class", "seat", "password"]) {
        await expectField(page.locator(`#${id}`));
      }
      await expectField(page.getByRole("searchbox", { name: "학교 검색" }));

      await pickSchool(page);
      await pickNumber(page);
      await page.getByLabel("비밀번호").fill("test1234");
      const submit = page.getByRole("button", { name: "로그인" });
      await expect(submit).toBeEnabled();
      await expectGreenButton(submit, 48, "14px");
      await expect(submit).toHaveCSS("font-size", "15.5px");
      await shoot(page, testInfo, "login-filled");

      await page.locator("#grade").click();
      await expect(page.getByRole("option", { name: "3학년", exact: true })).toBeVisible();
      await shoot(page, testInfo, "login-select");
    });

    test("가입 1~3단계", async ({ page }, testInfo) => {
      await open(page, "/signup");
      await expectCard(page);
      await pickSchool(page);
      const next = page.getByRole("button", { name: "다음" });
      await expect(next).toBeEnabled();
      await expectGreenButton(next, 44, "12px");
      await expect(next).toHaveCSS("font-size", "14.5px");
      await shoot(page, testInfo, "signup-1");

      await next.click();
      await pickNumber(page);
      await page.getByLabel("이름").fill("김하늘");
      for (const id of ["grade", "class", "seat", "name"]) {
        await expectField(page.locator(`#${id}`));
      }
      await expectPlainButton(page.getByRole("button", { name: "이전" }));
      await shoot(page, testInfo, "signup-2");

      await next.click();
      await page.getByLabel("비밀번호", { exact: true }).fill("test1234");
      await page.getByLabel("비밀번호 확인").fill("test1234");
      await expectField(page.locator("#password"));
      await expectGreenButton(page.getByRole("button", { name: "가입하기" }), 44, "12px");
      await shoot(page, testInfo, "signup-3");
    });

    test("가입 정보", async ({ page }, testInfo) => {
      await open(page, "/signup/profile");
      await page.getByLabel("이름").fill("김하늘");
      await expectCard(page);
      await expectField(page.locator("#name"));
      await expectGreenButton(page.getByRole("button", { name: "저장하고 시작하기" }), 48, "14px");
      await shoot(page, testInfo, "signup-profile");
    });

    test("새 비밀번호", async ({ page }, testInfo) => {
      await open(page, "/password");
      await page.getByLabel("새 비밀번호", { exact: true }).fill("test1234");
      await page.getByLabel("새 비밀번호 확인").fill("test1234");
      await expectCard(page);
      await expectField(page.locator("#password"));
      await expectGreenButton(
        page.getByRole("button", { name: "비밀번호 바꾸고 시작하기" }),
        48,
        "14px",
      );
      await shoot(page, testInfo, "password");
    });

    test("토스트가 하단 탭 위에 검은 알약으로 뜬다", async ({ page }, testInfo) => {
      await open(page, "/");
      await expect(page.getByRole("link", { name: /3학년 과학 5반/ })).toBeVisible();
      await page.getByRole("button", { name: "알림" }).click();

      const toast = page.getByRole("status").filter({ hasText: "6차시 새 문제가 열렸어요!" });
      await expect(toast).toHaveCSS("opacity", "1");
      await expect(toast).toHaveCSS("font-size", "13px");
      await expect(toast).toHaveCSS("color", "rgb(255, 255, 255)");
      const box = (await toast.boundingBox())!;
      expect(size.height - box.y - box.height).toBeCloseTo(84, 0);
      expect(box.x + box.width / 2).toBeCloseTo(size.width / 2, 0);

      await shoot(page, testInfo, "toast");
    });
  });
}
