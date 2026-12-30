import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  MULTI_YEAR_MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  TEACHER_CLASSROOMS,
  TEACHER_LESSONS,
  mockApi,
  mockSupabaseAuth,
  signInAsTeacher,
  signInCookie,
  teacherStubs,
} from "./fixtures";

// 학생은 수업 중 자기 폰으로 들어온다. 좁은 화면에서 가로로 밀리면 못 쓴다.
// 교사 화면도 248px 사이드바를 그대로 두면 본문이 140px만 남는다.

test.use({ viewport: { width: 390, height: 844 } });

test("교사 수업 코드와 진행 중인 차시가 좁은 화면에서 넘치지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/classrooms": [
        {
          ...TEACHER_CLASSROOMS[0],
          joinCode: "WWWWWW",
          joinCodeExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        },
      ],
      "/api/v1/teacher/courses/2/lessons": [
        { ...TEACHER_LESSONS[0], classrooms: [{ classroomId: 2, classNo: 5, status: "OPEN" }] },
      ],
    }),
  );
  await signInAsTeacher(page);

  await page.goto("/teacher/classrooms/2");
  await expect(page.getByRole("link", { name: "수업 화면 띄우기" })).toBeVisible();
  await expectNoOverflow(page, "교사 반 수업 진행(코드, 진행 중)");

  await page.getByRole("link", { name: "크게 보기" }).click();
  await expect(page.getByRole("region", { name: "수업 코드" }).getByText("WWWWWW")).toBeVisible();
  await expectNoOverflow(page, "교사 수업 코드 크게 보기");
});

/** 가로로 넘치는 만큼과, 넘치게 만든 요소를 함께 돌려준다. */
const overflow = (page: Page) =>
  page.evaluate(() => ({
    over: document.documentElement.scrollWidth - window.innerWidth,
    culprits: [...document.querySelectorAll("*")]
      .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 3)
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}[${(el.className || "").toString().slice(0, 45)}]`,
      ),
  }));

const expectNoOverflow = async (page: Page, name: string) => {
  const result = await overflow(page);
  expect(result.over, `${name} → ${JSON.stringify(result.culprits)}`).toBeLessThanOrEqual(
    0,
  );
};

/** 학생 화면은 본문이 안쪽에서 스크롤돼 문서 너비만으로는 넘침을 못 잡는다. 본문 너비도 본다. */
const expectStudentNoOverflow = async (page: Page, name: string) => {
  await expectNoOverflow(page, name);
  const main = await page
    .locator("main:visible")
    .evaluate((el) => ({ content: el.scrollWidth, box: el.clientWidth }));
  expect(main.content, `${name} 본문`).toBeLessThanOrEqual(main.box);
};

// 긴 글이 들어가야 진짜로 밀리는지 알 수 있다.
const LONG = "아주 긴 문장이 들어왔을 때도 줄이 바뀌어야 합니다 ".repeat(4);

const STUDENT_STUBS = {
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": {
    profile: {
      schoolId: 1,
      grade: 3,
      classNumber: 5,
      seatNumber: 12,
      name: "김하늘",
      mustChangePassword: false,
    },
  },
  "/api/v1/classroom-memberships": MEMBERSHIPS,
  "/api/v1/classrooms/2/report": REPORT,
  "/api/v1/classrooms/2/report/wrong-questions": [],
  "/api/v1/classrooms/2/lessons": [
    { lessonNumber: 1, title: "광합성", status: "FINISHED" },
  ],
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
        content: LONG,
        timeLimitSec: 30,
        options: [
          { id: 1, displayOrder: 0, content: LONG },
          { id: 2, displayOrder: 1, content: "짧은 보기" },
        ],
      },
    },
  },
};

/** 경로를 열고 내용(shown)을 다 받은 뒤에 잰다. 로딩이나 오류 화면을 재면 넘침을 놓친다. */
const openLoaded = async (page: Page, path: string, shown: string | RegExp) => {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("불러오는 중…").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("status", { name: "불러오는 중…" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "다시 불러오기" })).toHaveCount(0);
  await expect(page.getByText(shown).filter({ visible: true }).first()).toBeVisible();
  // 로그인 화면으로 튕기면 다른 화면을 재게 된다.
  expect(new URL(page.url()).pathname).toBe(path.split(/[?#]/)[0]);
};

test("학생 화면이 좁은 화면에서 넘치지 않는다", async ({ page }) => {
  test.slow();
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...STUDENT_STUBS,
    // 열린 반이 둘이면 홈의 줄이 가장 길다.
    "/api/v1/classroom-memberships": [2, 7].map((classroomId) => ({
      ...MEMBERSHIPS[0],
      id: classroomId,
      classroomId,
      openLessonNumber: 1,
    })),
    "/api/v1/classrooms/7/report": REPORT,
  });
  await signInCookie(page);

  for (const [name, path, shown] of [
    ["홈", "/", "문제 풀기"],
    ["반 화면", "/classrooms/2", "1차시 · 광합성"],
    ["상점", "/shop", "둥근 안경"],
    ["마이페이지", "/mypage", "3학년 과학 5반"],
    ["가입 정보", "/signup/profile", "kim_01"],
    ["비밀번호 변경", "/password", "새 비밀번호를 정해 주세요"],
    ["문제 풀기", "/lessons/2/1", "짧은 보기"],
    ["QR 참여", "/join#WWWWWW", "학생으로 참여할까요?"],
  ] as const) {
    await test.step(name, async () => {
      await openLoaded(page, path, shown);
      await expectStudentNoOverflow(page, `학생 ${name}`);
    });
  }

  await mockApi(page, { ...STUDENT_STUBS, "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS });
  await openLoaded(page, "/classrooms", "2025학년도");
  await expectStudentNoOverflow(page, "학생 수업(카드 여러 개)");
});

test("교사 화면이 좁은 화면에서 넘치지 않는다", async ({ page }) => {
  test.slow();
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs());
  await signInAsTeacher(page);

  for (const [name, path, shown] of [
    ["학급 관리", "/teacher", "1차시까지 마감"],
    ["반 수업 진행", "/teacher/classrooms/2", "문제 넣으러 가기"],
    ["차시 상세", "/teacher/classrooms/2?lesson=1", "평균 맞힌 문제"],
    ["반 비교", "/teacher/classrooms/2?lesson=1&view=compare", "반별 비교"],
    ["학생", "/teacher/classrooms/2?tab=students", "김하늘"],
    ["성적", "/teacher/classrooms/2?tab=scores", /전체 평균/],
    ["수업 중 화면", "/teacher/classrooms/2/live?lesson=1", /모두 응답했어요|아직 \d+명/],
    ["차시·문제 준비", "/teacher/prepare", /광합성이 일어나는 곳은/],
    ["마이페이지", "/teacher/mypage", "다원중학교"],
  ] as const) {
    await test.step(name, async () => {
      await openLoaded(page, path, shown);
      await expectNoOverflow(page, `교사 ${name}`);
    });
  }
});
