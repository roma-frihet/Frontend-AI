import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, MULTI_YEAR_MEMBERSHIPS, REPORT, SCHOOL_STUBS, pickSchool, mockApi, mockSupabaseAuth } from "./fixtures";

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

// 로그인한 뒤 반 화면으로 간다. 세션 쿠키가 남아 있어 바로 열린다.
const signInToClassroom = async (page: Page, path = "/classrooms/2") => {
  await signIn(page);
  await expect(page).toHaveURL("/");
  await page.goto(path);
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

  await signInToClassroom(page);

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

  await signInToClassroom(page);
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

  await signInToClassroom(page);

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

  await signInToClassroom(page);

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

  await signInToClassroom(page);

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

  await signInToClassroom(page);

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

  await signInToClassroom(page);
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

  await signInToClassroom(page);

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

  await signInToClassroom(page);
  await page.getByRole("tab", { name: "지난 차시" }).click();
  await page.getByRole("button", { name: /1차시/ }).click();

  await expect(page.getByText("응답 안 함")).toBeVisible();
  await expect(page.getByText("/ 2문제")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-03-지난-차시-응답-안-함.png") });
});

const CLASSROOM_STUBS = {
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": PROFILE,
  "/api/v1/classroom-memberships": MEMBERSHIPS,
  "/api/v1/classrooms/2/report/wrong-questions": [],
  "/api/v1/classrooms/2/report": REPORT,
  "/api/v1/classrooms/2/lessons": [{ lessonNumber: 1, title: "광합성", status: "FINISHED" }],
};

test("홈에는 반이 카드로 나오고 누르면 반 화면으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);

  await signIn(page);
  await page.getByRole("link", { name: "3학년 과학 5반", exact: true }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
  await expect(page.getByRole("heading", { name: /3학년 과학 5반/, level: 1 })).toBeVisible();
});

test("탭을 옮기면 주소 ?tab=이 바뀌고 새로고침해도 같은 탭이 열린다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page);

  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page).toHaveURL(/\/classrooms\/2\?tab=scores$/);

  await page.reload();
  await expect(page.getByRole("tab", { name: "차시별 기록" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("cell", { name: "1 / 2" })).toBeVisible();

  // 기본 탭으로 돌아오면 쿼리를 붙이지 않는다.
  await page.getByRole("tab", { name: "학습 리포트" }).click();
  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("탭을 옮겨도 기록이 쌓이지 않아 뒤로 가면 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signIn(page);
  await page.getByRole("link", { name: "3학년 과학 5반", exact: true }).click();

  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await page.getByRole("tab", { name: "틀린 문제" }).click();
  await page.goBack();

  await expect(page).toHaveURL("/");
});

test("반 화면 위쪽 홈 링크가 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page);

  await page.locator("main").getByRole("link", { name: "홈" }).click();

  await expect(page).toHaveURL("/");
});

test("로그인하지 않으면 반 화면에서 로그인으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);

  await page.goto("/classrooms/2");

  await expect(page).toHaveURL(/\/login$/);
});

test("내 반이 아니거나 없는 반이면 오류 상태와 홈 링크가 보인다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  // mockApi는 스텁을 항상 200으로 돌려주므로 이 요청만 404로 바꾼다.
  await page.route("**/api/v1/classrooms/99/report", (route) =>
    route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ status: 404, title: "Not Found", detail: "반을 찾을 수 없습니다.", code: "CL001" }),
    }),
  );
  await signInToClassroom(page, "/classrooms/99");

  await expect(page.getByRole("heading", { name: "반을 찾을 수 없어요" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("evidence-04-반을-찾을-수-없어요.png") });
  await page.getByRole("link", { name: "홈으로 가기" }).click();
  await expect(page).toHaveURL("/");
});

test("주소의 반 번호가 숫자가 아니면 요청 없이 오류 상태를 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page, "/classrooms/abc");

  await expect(page.getByRole("heading", { name: "반을 찾을 수 없어요" })).toBeVisible();
});

test("일시적인 서버 오류는 다시 불러오기를 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await page.route("**/api/v1/classrooms/2/report", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" }),
    }),
  );
  await signInToClassroom(page);

  await expect(page.getByRole("button", { name: "다시 불러오기" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "반을 찾을 수 없어요" })).toHaveCount(0);
});

test("제목에 학년도가 붙고, 내 반 목록에 없으면 학년도 없이 나온다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page);

  await expect(page.getByRole("heading", { name: "2026학년도 3학년 과학 5반", level: 1 })).toBeVisible();

  // 목록에는 2번 반만 있다. 3번 반 리포트가 와도 학년도는 알 수 없다.
  await page.route("**/api/v1/classrooms/3/report", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ...REPORT, classNo: 6 }),
    }),
  );
  await page.goto("/classrooms/3");
  await expect(page.getByRole("heading", { name: "3학년 과학 6반", level: 1 })).toBeVisible();
});

test("학년도 칸이 서버가 준 순서대로 위에서 아래로 나오고 칸 안 카드 순서도 그대로다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signIn(page);

  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["2026학년도", "2025학년도"]);
  const first = page.getByRole("region", { name: "2026학년도" });
  await expect(first.getByRole("link", { name: /^3학년 \S+ \d+반$/ })).toHaveText([/3학년 과학/, /3학년 수학/]);
  await expect(page.getByRole("region", { name: "2025학년도" }).getByRole("link")).toHaveText([
    /2학년 국어/,
  ]);
});

test("열린 차시가 있는 카드에만 3차시 풀기 버튼이 있고 누르면 풀이 화면으로 간다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signIn(page);

  await expect(page.getByRole("link", { name: /\d+차시 풀기$/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: "3학년 과학 5반 3차시 풀기", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "3학년 과학 5반", exact: true })).toBeVisible();
  const withButton = page.getByRole("listitem").filter({ hasText: "3학년 과학" });
  const withoutButton = page.getByRole("listitem").filter({ hasText: "3학년 수학" });
  await expect(withButton.getByRole("link", { name: "3차시 풀기" })).toBeVisible();
  await expect(withoutButton.getByRole("link")).toHaveCount(1);

  // 버튼이 없는 카드도 반 번호가 제목 바로 아래에 붙는다(행 높이가 남아도 늘어나지 않는다).
  const gap = async (card: typeof withButton) => {
    const title = await card.getByRole("link", { name: /^3학년 \S+ \d+반$/ }).boundingBox();
    const classNo = await card.getByTestId("classroom-card-class-no").boundingBox();
    if (!title || !classNo) throw new Error("카드 위치를 읽지 못했다");
    return classNo.y - (title.y + title.height);
  };
  expect(Math.abs((await gap(withButton)) - (await gap(withoutButton)))).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath("evidence-05-학년도-칸-홈.png") });

  // 키보드로 제목 링크에 오면 카드 전체에 포커스 표시가 나온다.
  const titleLink = withButton.getByRole("link", { name: "3학년 과학 5반", exact: true });
  await titleLink.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(titleLink).toBeFocused();
  const ring = await withButton.locator("div").first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(ring).not.toBe("none");
  await page.screenshot({ path: testInfo.outputPath("evidence-06-카드-키보드-포커스.png") });

  await withButton.getByRole("link", { name: "3차시 풀기" }).click();
  await expect(page).toHaveURL(/\/lessons\/2\/3$/);
});

test("카드의 버튼이 아닌 곳을 눌러도 반 화면으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signIn(page);
  // 제목 링크가 카드 전체로 늘어나 있어, 반 번호 자리를 실제 좌표로 누른다.
  const classNo = await page.getByTestId("classroom-card-class-no").first().boundingBox();
  if (!classNo) throw new Error("반 번호 위치를 읽지 못했다");
  await page.mouse.click(classNo.x + classNo.width / 2, classNo.y + classNo.height / 2);

  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("카드를 누르면 반 화면으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signIn(page);
  await page.getByRole("link", { name: "3학년 과학 5반", exact: true }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("반이 하나여도 홈은 카드 목록이다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);

  await signIn(page);

  await expect(page.getByRole("heading", { name: "2026학년도", level: 2 })).toBeVisible();
  await expect(page.getByRole("link", { name: /3학년 과학/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "문제 풀기" })).toHaveCount(0);
  // 반이 있으면 위쪽에 수업 참여하기 버튼이 보인다.
  await expect(page.getByRole("button", { name: "수업 참여하기" })).toBeVisible();
});

test("수업 참여하기로 합류하면 목록에 새 카드가 나타난다", async ({ page }) => {
  await mockSupabaseAuth(page);
  let joined = false;
  await mockApi(page, CLASSROOM_STUBS);
  // 합류 전에는 한 반, 합류 뒤에는 두 반을 돌려준다.
  await page.route("**/api/v1/classroom-memberships", (route) => {
    if (route.request().method() === "POST") {
      joined = true;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(MULTI_YEAR_MEMBERSHIPS[1]) });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(joined ? MULTI_YEAR_MEMBERSHIPS : MEMBERSHIPS),
    });
  });

  await signIn(page);
  await expect(page.getByRole("link", { name: /3학년 수학/ })).toHaveCount(0);

  await page.getByRole("button", { name: "수업 참여하기" }).click();
  await page.getByLabel("수업 코드").fill("KJW76K");
  await page.getByRole("button", { name: "참여하기", exact: true }).click();

  await expect(page.getByRole("link", { name: /3학년 수학/ })).toBeVisible();
});

test("남의 반이라 403이면 반을 찾을 수 없어요가 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await page.route("**/api/v1/classrooms/98/report", (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({ status: 403, title: "Forbidden", detail: "권한이 없습니다.", code: "AU003" }),
    }),
  );
  await signInToClassroom(page, "/classrooms/98");

  await expect(page.getByRole("heading", { name: "반을 찾을 수 없어요" })).toBeVisible();
});

test("잘못된 ?tab= 값이면 기본 탭이 열린다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page, "/classrooms/2?tab=xxx");

  await expect(page.getByRole("tab", { name: "학습 리포트" })).toHaveAttribute("aria-selected", "true");
});
