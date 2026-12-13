import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, REPORT, SCHOOL_STUBS, pickSchool, mockApi, mockSupabaseAuth } from "./fixtures";

// 로그인 화면을 거쳐 세션을 만든 뒤 홈으로 간다. 세션은 브라우저 쿠키에 남는다.
const signIn = async (page: Page) => {
  await page.goto("/login");
  await pickSchool(page);
  for (const [id, label] of [
    ["grade", "3학년"],
    ["class", "5반"],
    ["seat", "12번"],
  ]) {
    await page.locator(`#${id}`).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
};

const PROFILE = {
  profile: {
    schoolId: 1,
    grade: 3,
    classNumber: 5,
    seatNumber: 12,
    name: "김하늘",
    mustChangePassword: false,
  },
};

test("아직 반이 없으면 수업 참여가 먼저 나온다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": [],
  });

  await signIn(page);

  await expect(page.getByRole("heading", { name: "수업 참여하기" })).toBeVisible();
  await expect(page.getByRole("button", { name: "참여하기", exact: true })).toBeDisabled();
});

test("코드는 6자리를 다 채워야 참여할 수 있다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": [],
  });

  await signIn(page);

  const connect = page.getByRole("button", { name: "참여하기", exact: true });
  await page.getByLabel("수업 코드").fill("KJW76");
  await expect(connect).toBeDisabled();

  await page.getByLabel("수업 코드").fill("KJW76K");
  await expect(connect).toBeEnabled();
});

test("반이 있으면 리포트와 탭이 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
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
    "/api/v1/classrooms/2/report": REPORT,
    "/api/v1/classrooms/2/lessons": [
      { lessonNumber: 1, title: "광합성", status: "FINISHED" },
    ],
  });

  await signIn(page);

  await expect(
    page.getByRole("heading", { name: "3학년 과학 5반", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();

  // 미응시는 0점이 아니다. 서버가 null로 구분해 주므로 화면에서도 구분한다.
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("cell", { name: "1 / 2" })).toBeVisible();

  await page.getByRole("tab", { name: "지난 차시" }).click();
  await expect(page.getByRole("button", { name: /1차시/ })).toBeVisible();

  await page.getByRole("tab", { name: "틀린 문제" }).click();
  await expect(page.getByText("광합성에 필요한 기체는?")).toBeVisible();
  await expect(page.getByText("이산화탄소입니다.")).toBeVisible();
});

test("마감된 차시가 없으면 지난 차시 탭이 비어 있다고 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
    // 아직 열려만 있고 마감되지 않았다
    "/api/v1/classrooms/2/lessons": [
      { lessonNumber: 1, title: "광합성", status: "OPEN" },
    ],
  });

  await signIn(page);
  await page.getByRole("tab", { name: "지난 차시" }).click();

  await expect(
    page.getByText(/수업이 끝나면 정답과 해설을 여기에서 볼 수 있어요/),
  ).toBeVisible();
});

test("열린 차시를 다 풀었으면 다시 풀라고 하지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": {
      ...REPORT,
      openLesson: { ...REPORT.openLesson, phase: "DONE", nextIndex: 2 },
    },
  });

  await signIn(page);

  await expect(page.getByText("다 풀었어요.")).toBeVisible();
  await expect(page.getByRole("button", { name: "문제 풀기" })).toHaveCount(0);
});

test("열린 차시를 아직 안 풀었으면 목록·카드·점수표에 수업 후 공개 대신 풀 차례라고 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": {
      ...REPORT,
      latestScore: HIDDEN_SCORE,
      scores: [HIDDEN_SCORE],
    },
  });

  await signIn(page);

  await expect(page.getByText("풀 차례")).toBeVisible();
  await expect(page.getByText("수업 후 공개")).toHaveCount(0);
  await expect(page.getByText("응답 안 함")).toHaveCount(0);

  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("cell", { name: "풀 차례" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "수업 후 공개" })).toHaveCount(0);
});

test("아직 반이 없으면 위쪽의 수업 참여하기 버튼은 감춘다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": [],
  });

  await signIn(page);

  await expect(page.getByRole("heading", { name: "수업 참여하기" })).toBeVisible();
  await expect(page.getByRole("button", { name: "수업 참여하기" })).toHaveCount(0);
});

const HIDDEN_SCORE = {
  lessonNumber: 1,
  correctCount: null,
  questionCount: 2,
  classAverageCorrect: null,
  isScoreVisible: false,
};

test("열린 차시를 다 풀었으면 목록·카드·점수표가 수업 후 공개로 보인다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": {
      ...REPORT,
      // 다 푼 열린 차시도 서버는 수업이 끝날 때까지 숨긴다.
      openLesson: { ...REPORT.openLesson, phase: "DONE", nextIndex: 2 },
      latestScore: HIDDEN_SCORE,
      scores: [HIDDEN_SCORE],
    },
  });

  await signIn(page);

  // 카드 두 장과 최근 차시 목록에 모두 보인다.
  await expect(page.getByText("수업 후 공개")).toHaveCount(3);
  await expect(page.getByText("응답 안 함")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-리포트-수업-후-공개.png") });

  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("cell", { name: "수업 후 공개" })).toHaveCount(2);
  await expect(page.getByRole("cell", { name: "응답 안 함" })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-점수표-수업-후-공개.png") });
});

test("닫힌 차시의 숨긴 점수는 열린 차시가 없어도 수업 후 공개로 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": {
      ...REPORT,
      openLesson: null,
      latestScore: HIDDEN_SCORE,
      scores: [HIDDEN_SCORE],
    },
  });

  await signIn(page);

  await expect(page.getByText("수업 후 공개")).toHaveCount(3);
  await expect(page.getByText("풀 차례")).toHaveCount(0);
});

test("숨긴 점수는 점수 차트에서 0점으로 그려지지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": {
      ...REPORT,
      latestScore: HIDDEN_SCORE,
      scores: [
        { lessonNumber: 1, correctCount: 1, questionCount: 2, classAverageCorrect: 1.0, isScoreVisible: true },
        { ...HIDDEN_SCORE, lessonNumber: 2 },
      ],
    },
  });

  await signIn(page);
  // 점은 공개된 1차시 하나뿐이다. 2차시가 0점 점으로 그려지면 둘이 된다.
  await expect(
    page.getByRole("img", { name: /꺾은선 그래프/ }).locator("circle"),
  ).toHaveCount(2);
});

test("공개된 점수와 isScoreVisible이 없는 기존 응답은 그대로 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
  });

  await signIn(page);

  await expect(page.getByText("수업 후 공개")).toHaveCount(0);
  await expect(page.getByText("1 / 2").first()).toBeVisible();
});

test("지난 차시 결과에서 응답하지 않은 차시는 0 / N문제 대신 응답 안 함으로 보인다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
    "/api/v1/classrooms/2/lessons": [
      { lessonNumber: 1, title: "광합성", status: "FINISHED" },
    ],
    "/api/v1/classrooms/2/lessons/1/result": {
      lessonNumber: 1,
      title: "광합성",
      correctCount: null,
      questionCount: 2,
      questions: [],
    },
  });

  await signIn(page);
  await page.getByRole("tab", { name: "지난 차시" }).click();
  await page.getByRole("button", { name: /1차시/ }).click();

  await expect(page.getByText("응답 안 함")).toBeVisible();
  await expect(page.getByText("/ 2문제")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-03-지난-차시-응답-안-함.png") });
});
