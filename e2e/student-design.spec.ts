// 새 학생 디자인과 나란히 놓고 볼 스크린샷. 자료는 디자인 원본의 내용과 같게 맞춘다.

import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";

import {
  MEMBERSHIPS,
  MULTI_YEAR_MEMBERSHIPS,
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

/** 디자인 원본에서 잰 홈 카드 높이 — 인사말, 수업 참여하기, 지금 열린 문제, 최근 정답 확인 */
const HOME_CARD_HEIGHTS = [123.66, 130.25, 138.5, 152.25];

const REPORT_PATH = "/api/v1/classrooms/2/report";

/** 디자인 원본에 없는 홈의 다른 상태 — 이름, 파일 이름, 기다릴 문구, 바꿀 응답 */
const HOME_SCENES: [string, string, string | RegExp, Record<string, unknown>][] = [
  [
    "열린 문제가 없을 때",
    "home-no-open",
    /^지금은 풀 문제가 없어요/,
    {
      "/api/v1/classroom-memberships": [{ ...CLASSROOM, openLessonNumber: null }],
      [REPORT_PATH]: { ...STUBS[REPORT_PATH], openLesson: null },
    },
  ],
  [
    "공개 전 점수",
    "home-hidden-score",
    "최근 차시 정답: 수업 후 공개",
    {
      [REPORT_PATH]: {
        ...STUBS[REPORT_PATH],
        latestScore: { ...LATEST_SCORE, correctCount: null, classAverageCorrect: null, isScoreVisible: false },
      },
    },
  ],
  ["반이 없을 때", "home-no-class", "푼 차시가 여기에 쌓여요.", { "/api/v1/classroom-memberships": [] }],
  [
    "열린 반이 둘일 때",
    "home-two-open",
    "3학년 수학 2반",
    {
      "/api/v1/classroom-memberships": [
        CLASSROOM,
        { ...CLASSROOM, id: 2, classroomId: 7, subjectName: "수학", classNo: 2, openLessonNumber: 3 },
      ],
      "/api/v1/classrooms/7/report": {
        ...STUBS[REPORT_PATH],
        openLesson: { lessonNumber: 3, title: "일차방정식", questionCount: 5, phase: "IN_QUESTION", nextIndex: 2 },
      },
    },
  ],
];

/** 마이 카드 높이 — 내 정보, 참여한 수업(두 줄). 내 정보는 디자인 원본(247.25)에 아이디 줄과 학번 고치기 버튼이 더해진 값이다. */
const MY_CARD_HEIGHTS = [351.5, 158];

/** 디자인 원본에서 잰 상점 카드 높이 — 미리보기, 색상, 장신구 */
const SHOP_CARD_HEIGHTS = [220.75, 135, 118.5];

const WRONG_QUESTIONS = [
  {
    lessonNumber: 4,
    lessonTitle: "잎의 구조",
    questionIndex: 2,
    questionId: 43,
    content: "잎에서 기체가 드나드는 곳은?",
    result: "WRONG",
    correctAnswer: "기공",
    explanation: "공변세포 두 개가 기공을 여닫아요.",
  },
  {
    lessonNumber: 3,
    lessonTitle: "증산 작용",
    questionIndex: 0,
    questionId: 31,
    content: "증산 작용이 가장 활발한 때는?",
    result: "NONE",
    correctAnswer: "햇빛이 강한 낮",
    explanation: null,
  },
];

const LESSON_RESULT = {
  lessonNumber: 5,
  title: "광합성과 산물",
  correctCount: 1,
  questionCount: 2,
  questions: [
    {
      questionId: 51,
      content: "광합성이 일어나는 곳은?",
      result: "WRONG",
      selectedOptionId: 2,
      correctOptionId: 1,
      correctAnswer: "엽록체",
      options: [
        { id: 1, displayOrder: 0, content: "엽록체" },
        { id: 2, displayOrder: 1, content: "핵" },
        { id: 3, displayOrder: 2, content: "액포" },
      ],
      explanation: "엽록체의 엽록소가 빛을 받아들여요.",
    },
    {
      questionId: 52,
      content: "광합성에 필요한 기체는?",
      result: "RIGHT",
      answerText: "이산화탄소",
      correctAnswer: "이산화탄소",
      options: [],
      explanation: null,
    },
  ],
};

/** 풀이 시트에 넣을 디자인 원본의 문제 */
const QUESTION = {
  id: 61,
  type: "MULTIPLE_CHOICE",
  content: "광합성이 일어나는 곳은?",
  imageUrl: null,
  timeLimitSec: 30,
  options: ["엽록체", "미토콘드리아", "핵", "세포막"].map((content, index) => ({
    id: index + 1,
    displayOrder: index,
    content,
    imageUrl: null,
  })),
};

const LEAF_PHOTO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200" width="900" height="1200">
  <rect width="900" height="1200" fill="#dcebd2"/>
  <path d="M450 120C760 340 760 760 450 1000C140 760 140 340 450 120Z" fill="#5f9e3a"/>
  <path d="M450 150V1120M450 420L620 320M450 420L280 320M450 620L660 500M450 620L240 500M450 800L610 700M450 800L290 700" stroke="#3f7425" stroke-width="14" fill="none"/>
</svg>`;

const ANSWERED = { questionIndex: 0, byTimeout: false, selectedOptionId: 2 };

/** 디자인 원본에서 잰 보기 하나의 높이 */
const QUIZ_OPTION_HEIGHT = 52;

/** 디자인 원본에 없는 풀이 시트의 다른 단계 — 이름, 파일 이름, 보여야 할 문구, 응시 상태 */
const QUIZ_SCENES: [string, string, string, object][] = [
  ["시작 전", "quiz-ready", "1번 문제", { phase: "READY", nextTimeLimitSec: 30 }],
  [
    "제출 뒤 공개 전",
    "quiz-submitted",
    "제출했어요",
    { phase: "READY", nextIndex: 1, nextTimeLimitSec: 30, last: ANSWERED },
  ],
  [
    "정답 공개, 맞음",
    "quiz-right",
    "정답이에요",
    {
      phase: "READY",
      nextIndex: 1,
      nextTimeLimitSec: 30,
      last: { ...ANSWERED, result: "RIGHT", correctAnswer: "엽록체", explanation: "엽록체의 엽록소가 빛을 받아들여요." },
    },
  ],
  [
    "정답 공개, 틀림",
    "quiz-wrong",
    "오답이에요",
    {
      phase: "READY",
      nextIndex: 1,
      nextTimeLimitSec: 30,
      last: { ...ANSWERED, result: "WRONG", correctAnswer: "엽록체", explanation: "엽록체의 엽록소가 빛을 받아들여요." },
    },
  ],
  [
    "시간 끝",
    "quiz-timeout",
    "시간이 끝났어요",
    {
      phase: "READY",
      nextIndex: 1,
      nextTimeLimitSec: 30,
      last: { ...ANSWERED, byTimeout: true, result: "NONE", correctAnswer: "엽록체" },
    },
  ],
  [
    "다 풂, 공개 전",
    "quiz-done",
    "정답과 맞힌 개수는 수업이 끝나면 공개돼요",
    { phase: "DONE", nextIndex: 5, last: { ...ANSWERED, questionIndex: 4 } },
  ],
  [
    "다 풂, 공개됨",
    "quiz-done-score",
    "/ 5문제 맞혔어요",
    {
      phase: "DONE",
      nextIndex: 5,
      correctCount: 4,
      last: { ...ANSWERED, questionIndex: 4, result: "RIGHT", explanation: "산소를 쓰고 이산화탄소를 내보내요." },
    },
  ],
];

const openQuiz = async (page: Page, attempt: object, question: object = {}) => {
  await page.route("https://images.test/**", (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: LEAF_PHOTO }),
  );
  await open(page, "/lessons/2/6", {
    ...STUBS,
    "/api/v1/classrooms/2/lessons/6/attempt": {
      total: 5,
      nextIndex: 0,
      current: {
        questionIndex: 0,
        question: { ...QUESTION, ...question },
        remainingMillis: 30_000,
        draftOptionId: null,
        draftText: null,
      },
      ...attempt,
    },
  });
  await expect(page.locator("main:visible").getByRole("heading", { level: 1 })).toBeVisible();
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

/** 화면에 자리는 잡았지만 아직 그려지지 않은 그림 */
const pendingImages = (page: Page) =>
  page.evaluate(() =>
    [...document.images]
      .filter((img) => img.getClientRects().length > 0 && !(img.complete && img.naturalWidth > 0))
      .map((img) => img.src),
  );

const shoot = async (page: Page, testInfo: TestInfo, name: string) => {
  await page.evaluate(() => document.fonts.ready.then(() => {}));
  // 헤더는 로그인을 확인한 뒤에 그려져 page.goto가 로고를 기다려 주지 않는다. 깨진 그림이면 여기서 실패한다.
  await expect.poll(() => pendingImages(page)).toEqual([]);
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

/** 그래프 안의 글자와 그 글자가 화면에 실제로 보이는 크기, 자리 */
const chartTexts = (chart: Locator) =>
  chart.locator("text").evaluateAll((texts) =>
    texts.map((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      const scale = (el as SVGTextElement).getScreenCTM()!.a;
      return {
        text: el.textContent!,
        size: parseFloat(getComputedStyle(el).fontSize) * scale,
        left,
        right,
        top,
        bottom,
      };
    }),
  );

const expectReadableChart = async (chart: Locator) => {
  await expect(chart).toBeVisible();
  const box = (await chart.boundingBox())!;
  const texts = await chartTexts(chart);

  for (const [index, a] of texts.entries()) {
    expect(a.size, a.text).toBeGreaterThanOrEqual(11);
    expect(a.left, a.text).toBeGreaterThanOrEqual(box.x - 1);
    expect(a.right, a.text).toBeLessThanOrEqual(box.x + box.width + 1);
    expect(a.top, a.text).toBeGreaterThanOrEqual(box.y - 1);
    for (const b of texts.slice(index + 1)) {
      const overlaps =
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      expect(overlaps, `${a.text}와 ${b.text}가 겹친다`).toBe(false);
    }
  }
  return texts.map(({ text }) => text);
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

    test("헤더와 하단 탭이 디자인의 치수와 같다", async ({ page }) => {
      await open(page, "/");
      await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();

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
    });

    test("홈", async ({ page }, testInfo) => {
      await open(page, "/");
      const solve = page.getByRole("button", { name: "문제 풀기" });
      await expect(solve).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toContainText("김하늘 학생!");

      // 디자인 원본에서 잰 값. 카드 네 장, 카드 사이 10px, 좌우 8px.
      const cards = page.locator("main:visible .shadow-st-card");
      await expect(cards).toHaveCount(4);
      const boxes = await Promise.all([0, 1, 2, 3].map(async (i) => (await cards.nth(i).boundingBox())!));
      expect(boxes[0].y).toBe(68);
      for (const [index, box] of boxes.entries()) {
        expect([box.x, box.width]).toEqual([8, size.width - 16]);
        expect(box.height).toBeCloseTo(HOME_CARD_HEIGHTS[index], 0);
        if (index > 0) {
          const above = boxes[index - 1];
          expect(box.y - above.y - above.height).toBeCloseTo(10, 1);
        }
      }

      const bubble = page.getByTestId("greeting-bubble");
      await expect(bubble).toBeInViewport({ ratio: 1 });
      await expect(bubble).toHaveCSS("font-size", "11px");
      expect((await bubble.boundingBox())!.y).toBeLessThan(boxes[0].y);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", "19px");
      await expect(page.getByText("120P", { exact: true })).toHaveCSS("font-size", "13px");
      for (const title of await page.getByRole("heading", { level: 2 }).all()) {
        await expect(title).toHaveCSS("font-size", "17px");
      }
      const mascot = (await page.getByTestId("mascot").boundingBox())!;
      expect([mascot.width, mascot.height]).toEqual([104, 96]);

      await expectField(page.getByLabel("수업 코드"));
      await expect(page.getByLabel("수업 코드")).toHaveCSS("font-size", "15px");
      await expectGreenButton(page.getByRole("button", { name: "참여하기" }), 44, "12px");
      await expectGreenButton(solve, 46, "13px");
      expect((await page.getByTestId("recent-score-bar").boundingBox())!.height).toBe(10);

      await shoot(page, testInfo, "home");
    });

    test("홈: 꾸민 마스코트", async ({ page }, testInfo) => {
      await open(page, "/shop");
      for (const name of ["민트", "둥근 안경", "새싹 스카프"]) {
        await page.getByRole("button", { name }).click();
      }
      await page.getByRole("navigation", { name: "학생 메뉴" }).getByRole("link", { name: "홈" }).click();
      await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
      await expect(page.getByTestId("mascot-ribbon").filter({ visible: true })).toHaveCount(1);
      // 상점에서 띄운 토스트가 사라진 뒤에 찍는다.
      await expect(page.getByText("장신구를 미리 착용해 봤어요!")).toHaveCount(0);
      await shoot(page, testInfo, "home-dressed");
    });

    for (const [name, scene, text, changed] of HOME_SCENES) {
      test(`홈: ${name}`, async ({ page }, testInfo) => {
        await open(page, "/", { ...STUBS, ...changed });
        await expect(page.getByText(text)).toBeVisible();
        await expect(page.getByText("불러오는 중…")).toHaveCount(0);
        const { content, box } = await page
          .locator("main:visible")
          .evaluate((el) => ({ content: el.scrollWidth, box: el.clientWidth }));
        expect(content).toBeLessThanOrEqual(box);
        await shoot(page, testInfo, scene);
      });
    }

    test("로그인 화면의 로고 줄도 헤더와 같은 자리에 온다", async ({ page }, testInfo) => {
      await open(page, "/login");
      await expect(page.getByRole("heading", { level: 1, name: "로그인" })).toBeVisible();
      expect((await page.locator("header:visible").boundingBox())!.height).toBe(52);
      await shoot(page, testInfo, "login");
    });

    test("로그인: 카드, 입력 칸, 초록 버튼", async ({ page }, testInfo) => {
      await open(page, "/login");
      await expectCard(page);
      for (const id of ["login-id", "password"]) {
        await expectField(page.locator(`#${id}`));
      }

      await page.getByLabel("아이디").fill("kim_01");
      await page.getByLabel("비밀번호").fill("test1234");
      const submit = page.getByRole("button", { name: "로그인" });
      await expect(submit).toBeEnabled();
      await expectGreenButton(submit, 48, "14px");
      await expect(submit).toHaveCSS("font-size", "15.5px");
      await shoot(page, testInfo, "login-filled");
    });

    test("가입 1~3단계", async ({ page }, testInfo) => {
      await open(page, "/signup");
      await expectCard(page);
      await page.locator("#login-id:visible").fill("kim_01");
      await page.getByLabel("비밀번호", { exact: true }).fill("test1234");
      await page.getByLabel("비밀번호 확인").fill("test1234");
      const next = page.getByRole("button", { name: "다음" });
      for (const id of ["login-id", "password", "password-again"]) {
        await expectField(page.locator(`#${id}:visible`));
      }
      await expect(next).toBeEnabled();
      // "다음"을 누른 자리에 마우스가 남아 있으면 hover 색으로 보인다.
      await page.mouse.move(0, 0);
      await expectGreenButton(next, 44, "12px");
      await expect(next).toHaveCSS("font-size", "14.5px");
      await shoot(page, testInfo, "signup-1");

      await next.click();
      await pickSchool(page);
      await expect(next).toBeEnabled();
      await shoot(page, testInfo, "signup-2");

      await next.click();
      await pickNumber(page);
      await page.getByLabel("이름").fill("김하늘");
      for (const id of ["grade", "class", "seat", "name"]) {
        await expectField(page.locator(`#${id}`));
      }
      await expectPlainButton(page.getByRole("button", { name: "이전" }));
      await page.mouse.move(0, 0);
      await expectGreenButton(page.getByRole("button", { name: "가입하기" }), 44, "12px");
      await shoot(page, testInfo, "signup-3");
    });

    test("가입 정보", async ({ page }, testInfo) => {
      await open(page, "/signup/profile");
      await pickSchool(page);
      await pickNumber(page);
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

    test("수업", async ({ page }, testInfo) => {
      await open(page, "/classrooms");
      await expect(page.getByText("총 6차시 중 5차시 완료 · 평균 정답률 68%")).toBeVisible();

      // 디자인 원본에서 잰 값. 내 학급 카드는 헤더 아래 8px, 카드 사이 10px, 좌우 8px.
      const cards = page.locator("main:visible .shadow-st-card");
      const [first, second] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
      expect([first.x, first.width]).toEqual([8, size.width - 16]);
      expect(first.y).toBe(60);
      expect(second.y - first.y - first.height).toBeCloseTo(10, 1);
      await expect(cards.nth(0)).toHaveCSS("border-radius", "20px");
      await expect(cards.nth(0)).toHaveCSS("padding", "16px");
      await expect(cards.nth(1)).toHaveCSS("padding", "14px 16px");

      const chip = page.getByText("내 학급");
      await expect(chip).toHaveCSS("font-size", "11px");
      await expect(chip).toHaveCSS("color", "rgb(99, 179, 46)");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", "18px");
      await expect(page.getByText(/^총 6차시/)).toHaveCSS("font-size", "12.5px");

      const list = page.getByRole("region", { name: "차시별 기록" });
      await expect(list.getByRole("heading")).toHaveCSS("font-size", "16px");
      await expect(list.getByText("5차시 · 광합성과 산물")).toHaveCSS("font-size", "14px");
      await expect(list.getByText("5차시 · 광합성과 산물")).toHaveCSS("font-weight", "600");
      await expect(list.getByText("6차시 · 식물의 호흡")).toHaveCSS("font-weight", "700");
      await expect(list.getByText("5 / 5")).toHaveCSS("font-size", "12px");
      await expect(list.getByText("진행 중")).toHaveCSS("background-color", "rgb(99, 179, 46)");
      // 줄 높이: 위아래 10px + 칩 22px, 둘째 줄부터 위 선 1px
      expect((await list.getByRole("listitem").nth(1).boundingBox())!.height).toBe(43);

      await shoot(page, testInfo, "class");
    });

    test("반 화면 탭 네 개", async ({ page }, testInfo) => {
      await open(page, "/classrooms/2", {
        ...STUBS,
        "/api/v1/classrooms/2/report/wrong-questions": WRONG_QUESTIONS,
        "/api/v1/classrooms/2/lessons/5/result": LESSON_RESULT,
      });
      const solve = page.getByRole("button", { name: "문제 풀기" });
      await expect(solve).toBeVisible();
      await expectGreenButton(solve, 46, "13px");
      const active = page.getByRole("tab", { name: "학습 리포트" });
      expect((await active.boundingBox())!.height).toBe(40);
      await expect(active).toHaveCSS("font-size", "12.5px");
      await expect(active).toHaveCSS("color", "rgb(99, 179, 46)");
      await expect(page.getByRole("tab", { name: "지난 차시" })).toHaveCSS("color", "rgb(141, 132, 119)");
      const track = page.getByTestId("recent-score-bar");
      expect((await track.boundingBox())!.height).toBe(10);
      const heading = page.getByRole("heading", { name: "지금 열린 문제" });
      await expect(heading).toHaveCSS("font-size", "17px");

      await heading.evaluate((el) => el.scrollIntoView({ block: "start" }));
      await shoot(page, testInfo, "class-tab-report");

      for (const [tab, text, name] of [
        ["차시별 기록", "내 정답과 반 평균", "scores"],
        ["지난 차시", "결과 보기", "past"],
        ["틀린 문제", "해설", "wrong"],
      ]) {
        await page.getByRole("tab", { name: tab }).click();
        await expect(page.getByRole("tabpanel").getByText(text).first()).toBeVisible();
        await page.getByRole("tablist").evaluate((el) => el.scrollIntoView({ block: "start" }));
        await shoot(page, testInfo, `class-tab-${name}`);
      }

      await page.getByRole("tab", { name: "지난 차시" }).click();
      await page.getByRole("button", { name: /5차시/ }).click();
      const option = page.getByRole("listitem").filter({ hasText: /^엽록체정답$/ });
      await expect(option).toHaveCSS("border-top-width", "2px");
      await expect(option).toHaveCSS("border-radius", "14px");
      await expect(option).toHaveCSS("border-top-color", "rgb(99, 179, 46)");
      await expect(option).toHaveCSS("background-color", "rgb(234, 246, 225)");
      await expect(page.getByText("내가 고른 답")).toBeVisible();
      await page.getByRole("tablist").evaluate((el) => el.scrollIntoView({ block: "start" }));
      await shoot(page, testInfo, "class-tab-past-result");
    });

    test("점수 그래프 글자가 읽히는 크기이고 차시가 많아도 겹치지 않는다", async ({ page }, testInfo) => {
      const scores = Array.from({ length: 20 }, (_, index) => ({
        lessonNumber: index + 1,
        correctCount: 1 + (index % 5),
        questionCount: 5,
        classAverageCorrect: 3,
        isScoreVisible: true,
      }));
      const chart = page.getByRole("img", { name: "차시별 내 점수와 반 평균 꺾은선 그래프" });
      const heading = page.getByRole("heading", { name: "나의 변화" });

      await open(page, "/classrooms/2");
      const few = await expectReadableChart(chart);
      for (const label of ["1차시", "2차시", "3차시", "4차시", "5차시", "6차시"]) {
        expect(few).toContain(label);
      }
      await heading.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await shoot(page, testInfo, "chart-6");

      await mockApi(page, {
        ...STUBS,
        "/api/v1/classrooms/2/report": { ...STUBS["/api/v1/classrooms/2/report"], scores },
      });
      await page.reload();
      await expect(chart.locator("circle")).toHaveCount(40);
      const many = await expectReadableChart(chart);
      expect(many).toContain("1차시");
      // 축에 한 번, 말풍선에 한 번
      expect(many.filter((text) => text === "20차시")).toHaveLength(2);
      await page.addStyleTag({ content: "nextjs-portal{display:none}" });
      await heading.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await shoot(page, testInfo, "chart-20");
    });

    for (const count of [6, 20]) {
      test(`점수 그래프 말풍선이 점을 덮지 않는다(${count}차시)`, async ({ page }, testInfo) => {
        // 앞 차시는 만점이고 마지막 차시는 내 점수 40점, 반 평균 60점이다.
        const scores = Array.from({ length: count }, (_, index) => ({
          lessonNumber: index + 1,
          correctCount: index === count - 1 ? 2 : 5,
          questionCount: 5,
          classAverageCorrect: index === count - 1 ? 3 : 5,
          isScoreVisible: true,
        }));
        await open(page, "/classrooms/2", {
          ...STUBS,
          [REPORT_PATH]: { ...STUBS[REPORT_PATH], openLesson: null, scores },
        });
        const chart = page.getByRole("img", { name: "차시별 내 점수와 반 평균 꺾은선 그래프" });
        await expect(chart.locator("circle")).toHaveCount(count * 2);
        await expect(chart).toContainText("40점");
        await expectReadableChart(chart);

        const callout = (await chart.locator("rect").boundingBox())!;
        const dots = await chart.locator("circle").evaluateAll((circles) =>
          circles.map((el) => {
            const { left, right, top, bottom } = el.getBoundingClientRect();
            return { left, right, top, bottom };
          }),
        );
        const covered = dots.filter(
          (dot) =>
            dot.left < callout.x + callout.width &&
            callout.x < dot.right &&
            dot.top < callout.y + callout.height &&
            callout.y < dot.bottom,
        );
        expect(covered).toEqual([]);

        await page
          .getByRole("heading", { name: "나의 변화" })
          .evaluate((el) => el.scrollIntoView({ block: "center" }));
        await shoot(page, testInfo, `chart-callout-${count}`);
      });
    }

    test("수업 목록", async ({ page }, testInfo) => {
      await open(page, "/classrooms", {
        ...STUBS,
        "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
      });
      await expect(page.getByRole("heading", { name: "내 수업" })).toHaveCSS("font-size", "19px");
      await expect(page.getByRole("heading", { name: "2026학년도" })).toHaveCSS("font-size", "17px");
      const cards = page.locator("main:visible .shadow-st-card");
      await expect(cards).toHaveCount(3);
      const [first, second] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
      expect(second.y - first.y - first.height).toBeCloseTo(10, 1);
      await expect(cards.first().getByText("3학년 과학")).toHaveCSS("font-size", "18px");
      await shoot(page, testInfo, "class-list");
    });

    test("상점", async ({ page }, testInfo) => {
      await open(page, "/shop");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", "17px");

      // 디자인 원본에서 잰 값. 카드 세 장, 헤더 아래 8px, 카드 사이 10px, 좌우 8px.
      const cards = page.locator("main:visible .shadow-st-card");
      await expect(cards).toHaveCount(3);
      const boxes = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!));
      expect([boxes[0].x, boxes[0].y, boxes[0].width]).toEqual([8, 60, size.width - 16]);
      for (const [index, height] of SHOP_CARD_HEIGHTS.entries()) {
        expect(boxes[index].height).toBeCloseTo(height, 0);
      }
      expect(boxes[1].y - boxes[0].y - boxes[0].height).toBeCloseTo(10, 1);
      expect(boxes[2].y - boxes[1].y - boxes[1].height).toBeCloseTo(10, 1);

      const mascot = (await page.getByTestId("mascot").boundingBox())!;
      expect([mascot.width, mascot.height]).toEqual([128, 128]);
      const points = page.getByText("120P", { exact: true });
      await expect(points).toHaveCSS("font-size", "12.5px");
      await expect(points).toHaveCSS("color", "rgb(91, 125, 32)");

      const basic = page.getByRole("button", { name: "기본" });
      await expect(basic).toHaveCSS("border-top-width", "2px");
      await expect(basic).toHaveCSS("border-radius", "14px");
      await expect(basic).toHaveCSS("border-top-color", "rgb(99, 179, 46)");
      await expect(basic).toHaveCSS("background-color", "rgb(243, 251, 239)");
      await expect(basic).toHaveCSS("box-shadow", /rgba\(99, 179, 46, 0\.2\) 0px 0px 0px 2px/);
      await expect(page.getByRole("button", { name: "민트" })).toHaveCSS(
        "border-top-color",
        "rgb(234, 225, 207)",
      );
      await expect(page.getByText("기본", { exact: true })).toHaveCSS("font-size", "11px");
      await expect(page.getByText("둥근 안경")).toHaveCSS("font-size", "13px");
      await shoot(page, testInfo, "shop");

      await page.getByRole("button", { name: "민트" }).click();
      await page.getByRole("button", { name: "둥근 안경" }).click();
      await page.getByRole("button", { name: "새싹 스카프" }).click();
      await expect(page.getByTestId("mascot-ribbon")).toBeVisible();
      await expect(page.getByText("장신구를 미리 착용해 봤어요!")).toHaveCSS("opacity", "1");
      await shoot(page, testInfo, "shop-dressed");
    });

    test("마이", async ({ page }, testInfo) => {
      await open(page, "/mypage", {
        ...STUBS,
        "/api/v1/classroom-memberships": [
          CLASSROOM,
          { ...CLASSROOM, id: 2, classroomId: 7, subjectName: "수학", classNo: 2 },
        ],
      });
      const main = page.locator("main:visible");
      await expect(main.getByText("다원중학교")).toBeVisible();
      await expect(main.getByText("3학년 수학 2반")).toBeVisible();

      // 디자인 원본에서 잰 값. 내 정보와 참여한 수업 뒤에 비밀번호와 로그아웃 카드가 이어진다.
      const cards = main.locator(".shadow-st-card");
      await expect(cards).toHaveCount(4);
      const boxes = await Promise.all([0, 1, 2, 3].map(async (i) => (await cards.nth(i).boundingBox())!));
      expect(boxes[0].y).toBe(60);
      for (const [index, height] of MY_CARD_HEIGHTS.entries()) {
        expect(boxes[index].height).toBeCloseTo(height, 0);
      }
      for (const [index, box] of boxes.entries()) {
        expect([box.x, box.width]).toEqual([8, size.width - 16]);
        if (index > 0) {
          const above = boxes[index - 1];
          expect(box.y - above.y - above.height).toBeCloseTo(10, 1);
        }
      }

      await expect(main.getByRole("heading", { name: "내 정보" })).toHaveCSS("font-size", "17px");
      await expect(main.getByRole("heading", { name: "참여한 수업" })).toHaveCSS("font-size", "16px");
      await expect(main.getByText("학교", { exact: true })).toHaveCSS("font-size", "11.5px");
      await expect(main.getByText("다원중학교")).toHaveCSS("font-size", "14px");
      await expect(main.getByText("다원중학교")).toHaveCSS("font-weight", "800");
      await expect(main.getByText(/선생님께 말씀해 주세요/)).toHaveCSS("font-size", "12px");

      const rows = main.getByRole("listitem");
      for (const [index, background, line] of [
        [0, "rgb(245, 248, 255)", "rgb(226, 235, 250)"],
        [1, "rgb(242, 249, 238)", "rgb(223, 240, 214)"],
      ] as const) {
        expect((await rows.nth(index).boundingBox())!.height).toBe(43);
        await expect(rows.nth(index)).toHaveCSS("background-color", background);
        await expect(rows.nth(index)).toHaveCSS("border-top-color", line);
        await expect(rows.nth(index)).toHaveCSS("border-radius", "12px");
      }

      const change = main.getByRole("button", { name: "비밀번호 바꾸기" });
      const signOut = main.getByRole("button", { name: "로그아웃" });
      await expectPlainButton(change);
      await expectPlainButton(signOut);
      // 카드 안 가로 전체: 화면 너비에서 카드 바깥 8px, 테두리 1px, 안쪽 16px씩을 뺀 값
      expect((await signOut.boundingBox())!.width).toBe(size.width - 50);
      await shoot(page, testInfo, "my");

      await change.click();
      await page.getByLabel("새 비밀번호", { exact: true }).fill("test1234");
      await page.getByLabel("새 비밀번호 확인").fill("test1234");
      await expectField(page.locator("#password:visible"));
      await expectPlainButton(main.getByRole("button", { name: "취소" }));
      await expectGreenButton(change, 44, "12px");
      await shoot(page, testInfo, "my-password-open");
    });

    test("마이: 참여한 수업이 없을 때", async ({ page }, testInfo) => {
      await open(page, "/mypage", { ...STUBS, "/api/v1/classroom-memberships": [] });
      await expect(page.getByRole("link", { name: "수업 참여하러 가기" })).toBeVisible();
      await expect(page.locator("main:visible").getByText("다원중학교")).toBeVisible();
      await shoot(page, testInfo, "my-no-class");
    });

    test("풀이: 객관식", async ({ page }, testInfo) => {
      await openQuiz(page, { phase: "IN_QUESTION" });
      const sheet = page.locator("main:visible");
      await expect(sheet).toHaveCSS("border-radius", "24px");
      await expect(sheet).toHaveCSS("background-color", "rgb(251, 247, 238)");
      await expect(sheet).toHaveCSS("border-top-color", "rgb(239, 230, 213)");
      const box = (await sheet.boundingBox())!;
      expect([box.x, box.width]).toEqual([8, size.width - 16]);
      expect(box.y + box.height).toBeCloseTo(size.height - 8, 0);

      const chip = sheet.getByText("6차시 · 1 / 5문제");
      await expect(chip).toHaveCSS("font-size", "11px");
      await expect(chip).toHaveCSS("color", "rgb(75, 141, 33)");
      await expect(chip).toHaveCSS("background-color", "rgb(234, 246, 225)");
      const title = sheet.getByRole("heading", { level: 1, name: "광합성이 일어나는 곳은?" });
      await expect(title).toHaveCSS("font-size", "17px");
      await expect(title).toHaveCSS("font-weight", "800");
      const close = sheet.getByRole("button", { name: "나가기" });
      const closeBox = (await close.boundingBox())!;
      expect([closeBox.width, closeBox.height]).toEqual([32, 32]);
      await expect(close).toHaveCSS("border-top-color", "rgb(229, 220, 201)");

      // 디자인 원본에서 잰 값. 보기 52px 안팎, 사이 8px, 마지막 보기와 제출 사이 16px.
      const options = sheet.getByRole("listitem").getByRole("button");
      await expect(options).toHaveCount(4);
      const boxes = await Promise.all([0, 1, 2, 3].map(async (i) => (await options.nth(i).boundingBox())!));
      for (const [index, option] of boxes.entries()) {
        expect(option.height).toBeCloseTo(QUIZ_OPTION_HEIGHT, 0);
        if (index > 0) {
          expect(option.y - boxes[index - 1].y - boxes[index - 1].height).toBeCloseTo(8, 1);
        }
      }
      const first = options.first();
      await expect(first).toHaveCSS("border-radius", "14px");
      await expect(first).toHaveCSS("border-top-width", "2px");
      await expect(first).toHaveCSS("border-top-color", "rgb(231, 222, 201)");
      await expect(first).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await expect(first).toHaveCSS("font-size", "14.5px");
      await expect(first.getByText("1", { exact: true })).toHaveCSS("font-size", "12px");

      const submit = sheet.getByRole("button", { name: "제출" });
      const submitBox = (await submit.boundingBox())!;
      expect(submitBox.y - boxes[3].y - boxes[3].height).toBeCloseTo(16, 1);
      await expectGreenButton(submit, 48, "14px");
      await expect(submit).toHaveCSS("font-size", "15.5px");
      await shoot(page, testInfo, "quiz");

      await first.click();
      await expect(first).toHaveCSS("border-top-color", "rgb(99, 179, 46)");
      await expect(first).toHaveCSS("background-color", "rgb(234, 246, 225)");
      await expect(submit).toBeEnabled();
      await shoot(page, testInfo, "quiz-selected");
    });

    test("풀이: 주관식", async ({ page }, testInfo) => {
      await openQuiz(
        page,
        { phase: "IN_QUESTION", nextIndex: 1 },
        { type: "SHORT_ANSWER", content: "광합성에 필요한 기체는?", options: [] },
      );
      const answer = page.getByLabel("답", { exact: true });
      await expectField(answer);
      // 16px보다 작으면 아이폰이 누를 때 화면을 확대한다.
      await expect(answer).toHaveCSS("font-size", "16px");
      await answer.fill("이산화탄소");
      await shoot(page, testInfo, "quiz-short");
    });

    test("풀이: 사진 문제", async ({ page }, testInfo) => {
      await openQuiz(
        page,
        { phase: "IN_QUESTION" },
        {
          content: "사진 속 잎에서 광합성이 일어나는 곳은?",
          imageUrl: "https://images.test/leaf.svg",
        },
      );
      await expect(page.getByRole("img", { name: "문제 사진" })).toHaveCSS("opacity", "1");
      const box = (await page.locator("main:visible").boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(8);
      expect(box.y + box.height).toBeCloseTo(size.height - 8, 0);
      await shoot(page, testInfo, "quiz-photo");
    });

    for (const [name, scene, text, attempt] of QUIZ_SCENES) {
      test(`풀이: ${name}`, async ({ page }, testInfo) => {
        await openQuiz(page, { current: null, ...attempt });
        await expect(page.locator("main:visible")).toContainText(text);
        await expect(page.locator("main:visible")).toHaveCSS("border-radius", "24px");
        await shoot(page, testInfo, scene);
      });
    }

    test("토스트가 하단 탭 위에 검은 알약으로 뜬다", async ({ page }, testInfo) => {
      await open(page, "/");
      await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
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
