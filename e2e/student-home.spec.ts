import { expect, test, type Page, type Route } from "@playwright/test";

import { MEMBERSHIPS, MULTI_YEAR_MEMBERSHIPS, REPORT, SCHOOL_STUBS, pickSchool, mockApi, mockSupabaseAuth, signInCookie } from "./fixtures";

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

// 로그인한 뒤 수업 탭으로 간다.
const signInToClassTab = async (page: Page) => {
  await signIn(page);
  await expect(page).toHaveURL("/");
  await page.goto("/classrooms");
};

const studentNav = (page: Page) => page.getByRole("navigation", { name: "학생 메뉴" });

// 로그인한 뒤 반 화면으로 간다. 세션 쿠키가 남아 있어 바로 열린다.
const signInToClassroom = async (page: Page, path = "/classrooms/2") => {
  await signIn(page);
  await expect(page).toHaveURL("/");
  await page.goto(path);
};

/** 하단 탭 위에 뜨는 짧은 알림 */
const expectToast = (page: Page, message: string) =>
  expect(page.getByRole("status").filter({ hasText: message })).toHaveCSS("opacity", "1");

/** 반이 있는 홈에서 맨 위 카드의 참여하기가 여는 수업 코드 창 */
const joinDialog = (page: Page) => page.getByRole("dialog", { name: "수업 코드를 입력해 주세요" });
const openJoinDialog = async (page: Page) => {
  await page.getByRole("button", { name: "참여하기", exact: true }).click();
  await expect(joinDialog(page)).toBeVisible();
  return joinDialog(page);
};

/** 수업 참여 요청의 본문을 모은다. 응답은 mockApi가 준다. */
const joinRequests = (page: Page) => {
  const bodies: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/v1/classroom-memberships"))
      bodies.push(request.postDataJSON());
  });
  return bodies;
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

  const joins = joinRequests(page);
  await signIn(page);

  await expect(page.getByRole("heading", { name: "수업 참여하기" })).toBeVisible();
  await page.getByRole("button", { name: "참여하기", exact: true }).click();
  await expectToast(page, "수업 코드 6자리를 입력해 주세요.");
  expect(joins).toEqual([]);
});

test("코드는 6자리를 다 채워야 참여할 수 있다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": [],
    "POST /api/v1/classroom-memberships": MEMBERSHIPS[0],
  });

  const joins = joinRequests(page);
  await signIn(page);

  const connect = page.getByRole("button", { name: "참여하기", exact: true });
  await page.getByLabel("수업 코드").fill("KJW76");
  await connect.click();
  await expectToast(page, "수업 코드 6자리를 입력해 주세요.");
  expect(joins).toEqual([]);

  await page.getByLabel("수업 코드").fill("KJW76K");
  await connect.click();
  await expectToast(page, "✨ 'KJW76K' 수업에 참여했어요!");
  expect(joins).toEqual([{ joinCode: "KJW76K" }]);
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

  // 처음 탭은 차시별 기록이다. 마감된 차시는 눌러서 정답과 해설을 본다.
  await expect(page.getByRole("tab", { name: "차시별 기록" })).toHaveAttribute("aria-selected", "true");
  await expect(records(page)).toContainText(["1 / 2"]);
  await expect(page.getByRole("button", { name: "1차시 · 광합성 정답과 해설 보기" })).toBeVisible();

  await page.getByRole("tab", { name: "틀린 문제" }).click();
  await expect(page.getByText("광합성에 필요한 기체는?")).toBeVisible();
  await expect(page.getByText("이산화탄소입니다.")).toBeVisible();
});

test("마감되지 않은 차시는 차시별 기록에서 눌러 정답을 볼 수 없다", async ({ page }) => {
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

  await expect(records(page)).toContainText(["1차시 · 광합성"]);
  await expect(page.getByRole("button", { name: /정답과 해설 보기/ })).toHaveCount(0);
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

  // 다 푼 차시는 차시별 기록에만 남고, 위의 열린 문제 카드는 사라진다.
  await expect(records(page)).toContainText(["1차시"]);
  await expect(page.getByRole("heading", { name: "지금 열린 문제" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /문제 풀기|이어서 풀기/ })).toHaveCount(0);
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
  await expect(records(page).filter({ hasText: "풀 차례" })).toHaveCount(1);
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

  // 차시는 차시별 기록 한 곳에만 보인다.
  await expect(page.getByText("수업 후 공개")).toHaveCount(1);
  await expect(records(page).filter({ hasText: "수업 후 공개" })).toHaveCount(1);
  await expect(page.getByText("응답 안 함")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-차시별-기록-수업-후-공개.png") });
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

  await expect(page.getByText("수업 후 공개")).toHaveCount(1);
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
  await page.getByRole("tab", { name: "성적 변화" }).click();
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
  await page.getByRole("button", { name: "1차시 · 광합성 정답과 해설 보기" }).click();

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

test("수업 탭에는 반이 카드로 나오고 누르면 반 화면으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signInToClassTab(page);
  await page.getByRole("link", { name: /3학년 과학 5반/ }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
  await expect(page.getByRole("heading", { name: /3학년 과학 5반/, level: 1 })).toBeVisible();
});

test("탭을 옮기면 주소 ?tab=이 바뀌고 새로고침해도 같은 탭이 열린다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page);

  await page.getByRole("tab", { name: "성적 변화" }).click();
  await expect(page).toHaveURL(/\/classrooms\/2\?tab=growth$/);

  await page.reload();
  await expect(page.getByRole("tab", { name: "성적 변화" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("img", { name: /꺾은선 그래프/ })).toBeVisible();

  // 기본 탭으로 돌아오면 쿼리를 붙이지 않는다.
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("탭을 옮겨도 기록이 쌓이지 않아 뒤로 가면 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signIn(page);
  await expect(page).toHaveURL("/");
  await studentNav(page).getByRole("link", { name: "수업", exact: true }).click();
  await expect(page).toHaveURL("/classrooms");

  await page.getByRole("tab", { name: "성적 변화" }).click();
  await page.getByRole("tab", { name: "틀린 문제" }).click();
  await expect(page).toHaveURL("/classrooms?tab=wrong");
  await page.goBack();

  await expect(page).toHaveURL("/");
});

test("하단 홈 탭이 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassroom(page);

  await studentNav(page).getByRole("link", { name: "홈", exact: true }).click();

  await expect(page).toHaveURL("/");
});

test("로그인하지 않으면 반 화면에서 로그인으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);

  await page.goto("/classrooms/2");

  await expect(page).toHaveURL(/\/login$/);
});

test("내 반이 아니거나 없는 반이면 오류 상태와 수업 탭 링크가 보인다", async ({ page }, testInfo) => {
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
  await expect(
    page.getByText("내 반이 아니거나 지워진 반이에요. 수업 탭에서 반을 다시 골라 주세요."),
  ).toBeVisible();
  await page.getByRole("link", { name: "수업 탭으로 가기" }).click();
  await expect(page).toHaveURL("/classrooms");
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

  await signInToClassTab(page);

  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["2026학년도", "2025학년도"]);
  const first = page.getByRole("region", { name: "2026학년도" });
  await expect(first.getByRole("link")).toHaveText([/3학년 과학/, /3학년 수학/]);
  await expect(page.getByRole("region", { name: "2025학년도" }).getByRole("link")).toHaveText([
    /2학년 국어/,
  ]);
});

test("열린 차시가 있는 카드에만 지금 3차시 칩이 보인다", async ({ page }, testInfo) => {
  // 화면이 뜨는 동안(0.22초) 카드가 움직여 위치를 잴 수 없다.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signInToClassTab(page);

  await expect(page.getByText(/^지금 \d+차시$/)).toHaveText(["지금 3차시"]);
  const withChip = page.getByRole("link", { name: "3학년 과학 5반 지금 3차시" });
  const withoutChip = page.getByRole("link", { name: /^3학년 수학 \d+반$/ });
  await expect(withChip).toBeVisible();
  await expect(withoutChip).toBeVisible();

  // 칩이 없는 카드도 반 번호가 제목 바로 아래에 붙는다(행 높이가 남아도 늘어나지 않는다).
  const gap = async (card: typeof withChip) => {
    const title = await card.locator("span").first().boundingBox();
    const classNo = await card.getByTestId("classroom-card-class-no").boundingBox();
    if (!title || !classNo) throw new Error("카드 위치를 읽지 못했다");
    return classNo.y - (title.y + title.height);
  };
  expect(Math.abs((await gap(withChip)) - (await gap(withoutChip)))).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath("evidence-05-학년도-칸-수업.png") });
});

test("카드를 누르면 반 화면으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });

  await signInToClassTab(page);
  await page.getByRole("link", { name: /3학년 과학/ }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("반이 하나여도 홈에는 반 목록이 없고 참여 카드가 늘 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);

  await signIn(page);

  // 점수까지 다 받은 뒤에 본다.
  await expect(page.getByText("최근 차시 정답: 1 / 2문제")).toBeVisible();
  await expect(page.getByRole("heading", { name: /학년도/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /3학년 과학/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "문제 풀기" })).toHaveCount(0);
  await expect(page.getByText("선생님께 수업 코드를 받았나요?")).toBeVisible();
  await expect(page.getByRole("button", { name: "참여하기", exact: true })).toBeVisible();
});

test("수업 참여하기로 합류하면 수업 탭 목록에 새 카드가 나타난다", async ({ page }) => {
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
  await studentNav(page).getByRole("link", { name: "수업", exact: true }).click();
  await expect(page.getByText("내 학급")).toBeVisible();
  await expect(page.getByRole("link", { name: /3학년 수학/ })).toHaveCount(0);

  await studentNav(page).getByRole("link", { name: "홈", exact: true }).click();
  const dialog = await openJoinDialog(page);
  await dialog.getByLabel("수업 코드").fill("kjw76k");
  await dialog.getByRole("button", { name: "참여하기", exact: true }).click();
  await expectToast(page, "✨ 'KJW76K' 수업에 참여했어요!");
  // 참여하면 창이 닫힌다.
  await expect(joinDialog(page)).toHaveCount(0);

  await studentNav(page).getByRole("link", { name: "수업", exact: true }).click();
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

  await expect(page.getByRole("tab", { name: "차시별 기록" })).toHaveAttribute("aria-selected", "true");
});

test("반이 하나면 수업 탭이 바로 그 반을 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  await signInToClassTab(page);

  await expect(
    page.getByRole("heading", { name: "2026학년도 3학년 과학 5반", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("내 학급")).toBeVisible();
  await expect(page).toHaveURL("/classrooms");
});

test("반이 둘 이상이면 수업 탭이 학년도별 목록을 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...CLASSROOM_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS,
  });
  await signInToClassTab(page);

  await expect(page.getByRole("heading", { name: "내 수업", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["2026학년도", "2025학년도"]);
  await page.getByRole("link", { name: /3학년 과학/ }).click();
  await expect(page).toHaveURL("/classrooms/2");
  await expect(page.getByText("내 학급")).toBeVisible();

  await studentNav(page).getByRole("link", { name: "수업", exact: true }).click();
  await expect(page).toHaveURL("/classrooms");
  await expect(page.getByRole("heading", { name: "내 수업", level: 1 })).toBeVisible();
});

test("반이 없으면 수업 탭이 참여할 곳을 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, { ...CLASSROOM_STUBS, "/api/v1/classroom-memberships": [] });
  await signInToClassTab(page);

  await expect(
    page.getByText("선생님께 받은 수업 코드를 넣으면 여기에 수업이 생겨요."),
  ).toBeVisible();
  await page.getByRole("link", { name: "수업 참여하러 가기" }).click();
  await expect(page).toHaveURL("/");
});

test("반 목록을 못 받으면 수업 탭에서 다시 불러올 수 있다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  let broken = true;
  await page.route("**/api/v1/classroom-memberships", (route) =>
    broken
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" }),
        })
      : route.fallback(),
  );
  await signInToClassTab(page);

  const retry = page.getByRole("button", { name: "다시 불러오기" });
  await expect(retry).toBeVisible();
  broken = false;
  await retry.click();
  await expect(page.getByText("내 학급")).toBeVisible();
});

/** 디자인 원본과 같은 자료. 여섯 차시 중 다섯이 끝났고 6차시가 열려 있다. */
const SIX_LESSONS = ["세포의 구조", "뿌리와 물 흡수", "증산 작용", "잎의 구조", "광합성과 산물", "식물의 호흡"].map(
  (title, index) => ({ lessonNumber: index + 1, title, status: index === 5 ? "OPEN" : "FINISHED" }),
);
const SIX_REPORT = {
  ...REPORT,
  openLesson: { lessonNumber: 6, title: "식물의 호흡", questionCount: 5, phase: "READY", nextIndex: 0 },
  latestScore: { lessonNumber: 5, correctCount: 5, questionCount: 5, classAverageCorrect: 3.6, isScoreVisible: true },
  scores: [
    ...[2, 3, 3, 4, 5].map((correctCount, index) => ({
      lessonNumber: index + 1,
      correctCount,
      questionCount: 5,
      classAverageCorrect: 3.6,
      isScoreVisible: true,
    })),
    { ...HIDDEN_SCORE, lessonNumber: 6, questionCount: 5 },
  ],
  totalCorrectCount: 17,
  totalQuestionCount: 25,
};
const SIX_STUBS = {
  ...CLASSROOM_STUBS,
  "/api/v1/classrooms/2/report": SIX_REPORT,
  "/api/v1/classrooms/2/lessons": SIX_LESSONS,
};

const records = (page: Page) => page.getByRole("region", { name: "차시별 기록" }).getByRole("listitem");

test("내 학급 카드에 차시 수와 평균 정답률이 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SIX_STUBS);
  await signInToClassroom(page);

  await expect(
    page.getByText("총 6차시 중 5차시 완료 · 평균 정답률 68%", { exact: true }),
  ).toBeVisible();
});

test("푼 문제가 없으면 내 학급 카드에 평균 정답률을 적지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SIX_STUBS,
    "/api/v1/classrooms/2/report": { ...SIX_REPORT, totalCorrectCount: 0, totalQuestionCount: 0 },
  });
  await signInToClassroom(page);

  await expect(page.getByText("총 6차시 중 5차시 완료", { exact: true })).toBeVisible();
  await expect(page.getByText(/평균 정답률/)).toHaveCount(0);
});

test("차시별 기록은 최신 차시부터 다섯 개 보이고 나머지는 더 보기로 편다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SIX_STUBS);
  await signInToClassroom(page);

  const names = ["6차시 · 식물의 호흡", "5차시 · 광합성과 산물", "4차시 · 잎의 구조", "3차시 · 증산 작용", "2차시 · 뿌리와 물 흡수"];
  await expect(records(page)).toHaveCount(5);
  for (const [index, name] of names.entries()) await expect(records(page).nth(index)).toContainText(name);
  // 80% 이상은 초록, 아래는 파랑
  for (const [index, color] of [
    [1, "rgb(75, 141, 33)"],
    [2, "rgb(75, 141, 33)"],
    [3, "rgb(47, 111, 202)"],
    [4, "rgb(47, 111, 202)"],
  ] as const) {
    await expect(records(page).nth(index).getByText(/ \/ 5$/)).toHaveCSS("color", color);
  }

  // 열린 차시는 위의 열린 문제 카드에서 푼다. 기록에서는 누를 수 없다.
  await expect(page.getByRole("button", { name: /6차시.*정답과 해설 보기/ })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-차시별-기록-다섯-개.png") });

  await page.getByRole("button", { name: "이전 차시 더 보기 (1개)" }).click();
  await expect(records(page)).toHaveCount(6);
  await expect(records(page).nth(5)).toContainText("1차시 · 세포의 구조");
  await page.getByRole("button", { name: "접기" }).click();
  await expect(records(page)).toHaveCount(5);
});

test("차시 목록을 못 받아도 점수로 기록을 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": { ...REPORT, openLesson: null },
  });
  await signInToClassroom(page);

  await expect(records(page)).toHaveCount(1);
  await expect(records(page)).toContainText(["1차시"]);
  await expect(records(page)).toContainText(["1 / 2"]);
  await expect(page.getByText("평균 정답률 50%", { exact: true })).toBeVisible();
});

test("점수가 없는 차시는 이름만 보이고 응답하지 않은 차시는 0점으로 보이지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SIX_STUBS,
    "/api/v1/classrooms/2/report": {
      ...SIX_REPORT,
      openLesson: null,
      scores: [{ lessonNumber: 5, correctCount: null, questionCount: 5, classAverageCorrect: 3.6, isScoreVisible: true }],
    },
  });
  await signInToClassroom(page);

  await expect(records(page).nth(0)).toHaveText("6차시 · 식물의 호흡");
  await expect(records(page).nth(1)).toHaveText("5차시 · 광합성과 산물반 평균 3.6개응답 안 함›");
});

/** 6차시가 열린 반 하나. 디자인 원본의 홈과 같은 자료다. */
const HOME_STUBS = {
  ...SIX_STUBS,
  "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], openLessonNumber: 6 }],
};
const openHome = async (page: Page, stubs: Record<string, unknown> = HOME_STUBS) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signInCookie(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /학생!/ })).toBeVisible();
};
const homeReport = (report: object) => ({ ...HOME_STUBS, "/api/v1/classrooms/2/report": report });

const openCard = (page: Page) => page.getByRole("region", { name: "지금 열린 문제" });
const scoreCard = (page: Page) => page.getByRole("region", { name: "최근 정답 확인" });
const resultCard = (page: Page) => page.getByRole("region", { name: /새 결과가 나왔어요/ });
const scoreBar = (page: Page) => scoreCard(page).getByTestId("recent-score-bar").locator("div");
const SERVER_ERROR = {
  status: 500,
  contentType: "application/json",
  body: JSON.stringify({ status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" }),
};

test("홈에 인사말과 카드 네 개가 순서대로 보인다", async ({ page }, testInfo) => {
  await openHome(page);

  await expect(page.getByRole("heading", { level: 1 })).toContainText("김하늘 학생!");
  await expect(page.getByText("선생님께 수업 코드를 받았나요?")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    /지금 열린 문제$/,
    /새 결과가 나왔어요$/,
  ]);
  await expect(page.locator("main:visible .shadow-st-card")).toHaveCount(4);
  await expect(page.getByText("120P", { exact: true })).toBeVisible();
  await expect(resultCard(page)).toContainText("최근 차시 정답: 5 / 5문제");
  await page.screenshot({ path: testInfo.outputPath("evidence-06-홈.png") });
});

test("홈에서 열린 차시의 문제 풀기를 누르면 그 차시로 간다", async ({ page }) => {
  await openHome(page);

  await expect(openCard(page)).toContainText("6차시 · 식물의 호흡");
  // 반이 하나면 어느 반인지 적지 않는다.
  await expect(openCard(page)).not.toContainText("3학년 과학 5반");
  await openCard(page).getByRole("button", { name: "문제 풀기" }).click();
  await expect(page).toHaveURL("/lessons/2/6");
});

test("열린 반이 둘이면 반 이름과 함께 묶음 두 개가 보인다", async ({ page }) => {
  await openHome(page, {
    ...HOME_STUBS,
    "/api/v1/classroom-memberships": [
      { ...MEMBERSHIPS[0], openLessonNumber: 6 },
      // 반 번호는 음수일 수도 있고, 지난 학년도 반도 열려 있을 수 있다.
      { ...MEMBERSHIPS[0], id: 2, classroomId: -7, schoolYear: 2025, subjectName: "수학", classNo: 2, openLessonNumber: 3 },
    ],
    "/api/v1/classrooms/-7/report": {
      ...REPORT,
      openLesson: { ...REPORT.openLesson, lessonNumber: 3, title: "일차방정식" },
    },
  });

  const items = openCard(page).getByRole("listitem");
  await expect(items).toHaveText([
    "3학년 과학 5반6차시 · 식물의 호흡문제 풀기",
    "3학년 수학 2반3차시 · 일차방정식문제 풀기",
  ]);
  await items.nth(1).getByRole("button", { name: "문제 풀기" }).click();
  await expect(page).toHaveURL("/lessons/-7/3");
});

test("풀던 차시는 이어서 풀기로 보이고 다 푼 차시는 목록에서 빠진다", async ({ page }) => {
  await openHome(page, {
    ...HOME_STUBS,
    "/api/v1/classroom-memberships": [
      { ...MEMBERSHIPS[0], openLessonNumber: 6 },
      { ...MEMBERSHIPS[0], id: 2, classroomId: 7, subjectName: "수학", openLessonNumber: 1 },
    ],
    "/api/v1/classrooms/2/report": {
      ...SIX_REPORT,
      openLesson: { ...SIX_REPORT.openLesson, phase: "IN_QUESTION", nextIndex: 2 },
    },
    "/api/v1/classrooms/7/report": {
      ...REPORT,
      openLesson: { ...REPORT.openLesson, phase: "DONE", nextIndex: 2 },
    },
  });

  const items = openCard(page).getByRole("listitem");
  await expect(items).toHaveCount(1);
  await expect(openCard(page)).not.toContainText("1차시");
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toHaveCount(0);
  await items.nth(0).getByRole("button", { name: "이어서 풀기" }).click();
  await expect(page).toHaveURL("/lessons/2/6");
});

test("열린 차시를 다 풀었으면 칭찬하고 버튼을 두지 않는다", async ({ page }) => {
  await openHome(page, homeReport({ ...SIX_REPORT, openLesson: { ...SIX_REPORT.openLesson, phase: "DONE" } }));
  await expect(openCard(page)).toContainText("열린 문제를 다 풀었어요. 잘했어요! 👏");
  await expect(openCard(page).getByRole("listitem")).toHaveCount(0);
  await expect(openCard(page).getByRole("button")).toHaveCount(0);
});

test("열린 차시가 많으면 세 개만 보이고 나머지는 더 보기로 편다", async ({ page }, testInfo) => {
  const ids = [2, 7, 9, 11];
  await openHome(page, {
    ...HOME_STUBS,
    "/api/v1/classroom-memberships": ids.map((classroomId, index) => ({
      ...MEMBERSHIPS[0],
      id: index + 1,
      classroomId,
      classNo: index + 1,
      openLessonNumber: 6,
    })),
    ...Object.fromEntries(ids.map((id) => [`/api/v1/classrooms/${id}/report`, SIX_REPORT])),
  });

  const items = openCard(page).getByRole("listitem");
  await expect(items).toHaveCount(3);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-열린-문제-세-개.png") });
  await openCard(page).getByRole("button", { name: "열린 문제 1개 더 보기" }).click();
  await expect(items).toHaveCount(4);
  await expect(openCard(page).getByRole("button", { name: /더 보기/ })).toHaveCount(0);
});

test("열린 차시가 없거나 방금 닫혔으면 풀 문제가 없다고 알려 준다", async ({ page }) => {
  const empty = "지금은 풀 문제가 없어요. 선생님이 열어 주면 여기에 보여요.";
  await openHome(page, { ...HOME_STUBS, "/api/v1/classroom-memberships": MEMBERSHIPS });
  await expect(openCard(page)).toContainText(empty);

  // 반 목록을 받은 뒤 선생님이 차시를 닫았다.
  await mockApi(page, homeReport({ ...SIX_REPORT, openLesson: null }));
  await page.reload();
  await expect(openCard(page)).toContainText(empty);
  await expect(openCard(page).getByRole("button")).toHaveCount(0);
});

test("공개된 점수가 80% 이상이면 칭찬이 보이고 미만이면 없다", async ({ page }) => {
  const latest = (correctCount: number) =>
    homeReport({
      ...SIX_REPORT,
      scores: SIX_REPORT.scores.map((score) => (score.lessonNumber === 5 ? { ...score, correctCount } : score)),
    });
  await openHome(page, latest(4));
  await expect(resultCard(page)).toContainText("최근 차시 정답: 4 / 5문제");
  await expect(resultCard(page)).toContainText("80%");
  await expect(resultCard(page)).toContainText("오늘의 학습도 참 잘했어요! 👍");

  await mockApi(page, latest(3));
  await page.reload();
  await expect(resultCard(page)).toContainText("최근 차시 정답: 3 / 5문제");
  await expect(resultCard(page)).toContainText("60%");
  await expect(resultCard(page)).not.toContainText("잘했어요");
});

test("공개 전 점수만 있으면 새 결과 카드가 뜨지 않는다", async ({ page }) => {
  // 서버가 실수로 숫자를 함께 보내도 공개된 결과로 치지 않는다.
  const leaked = { ...HIDDEN_SCORE, correctCount: 5, questionCount: 5, classAverageCorrect: 3.6 };
  await openHome(
    page,
    homeReport({
      ...SIX_REPORT,
      scores: SIX_REPORT.scores.map((score) => ({ ...score, ...leaked, lessonNumber: score.lessonNumber })),
    }),
  );
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await expect(resultCard(page)).toHaveCount(0);
});

test("새 결과는 닫거나 자세히 보면 다시 뜨지 않는다", async ({ page }, testInfo) => {
  await openHome(page);
  await expect(resultCard(page)).toContainText("5차시");
  await expect(resultCard(page)).toContainText("최근 차시 정답: 5 / 5문제");
  await page.screenshot({ path: testInfo.outputPath("evidence-02-새-결과.png") });

  await resultCard(page).getByRole("button", { name: "닫기" }).click();
  await expect(resultCard(page)).toHaveCount(0);
  await page.reload();
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await expect(resultCard(page)).toHaveCount(0);

  // 다음 차시 결과가 공개되면 다시 뜨고, 자세히 보기로 반 화면에 간다.
  const seven = { ...SIX_REPORT.scores[4], lessonNumber: 7, correctCount: 4 };
  await mockApi(page, homeReport({ ...SIX_REPORT, scores: [...SIX_REPORT.scores, seven] }));
  await page.reload();
  await expect(resultCard(page)).toContainText("7차시");
  await resultCard(page).getByRole("button", { name: "자세히 보기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
  await studentNav(page).getByRole("link", { name: "홈", exact: true }).click();
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await expect(resultCard(page)).toHaveCount(0);
});

test("가장 최근 학년도의 점수만 쓴다", async ({ page }) => {
  const noScore = { ...REPORT, openLesson: null, latestScore: null, scores: [] };
  const stubs = {
    ...HOME_STUBS,
    "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS.map((item) => ({ ...item, openLessonNumber: null })),
    "/api/v1/classrooms/2/report": noScore,
    "/api/v1/classrooms/7/report": noScore,
    "/api/v1/classrooms/9/report": SIX_REPORT,
  };
  await openHome(page, stubs);
  await expect(openCard(page)).toContainText("지금은 풀 문제가 없어요");
  // 지난 학년도 반(9번)에만 점수가 있으면 새 결과로 띄우지 않는다.
  await expect(resultCard(page)).toHaveCount(0);

  // 같은 학년도 안에서는 점수가 있는 첫 반을 쓴다.
  await mockApi(page, { ...stubs, "/api/v1/classrooms/7/report": { ...REPORT, openLesson: null } });
  await page.reload();
  await expect(resultCard(page)).toContainText("최근 차시 정답: 1 / 2문제");
});

test("참여하기를 누르면 가운데에 수업 코드 창이 뜨고 닫기로 닫힌다", async ({ page }, testInfo) => {
  await openHome(page);
  await expect(page.getByText("선생님께 수업 코드를 받았나요?")).toBeVisible();
  const dialog = await openJoinDialog(page);
  await expect(dialog.getByLabel("수업 코드")).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath("evidence-01-수업-코드-창.png") });

  await dialog.getByRole("button", { name: "닫기" }).click();
  await expect(joinDialog(page)).toHaveCount(0);
  await openJoinDialog(page);
  await page.keyboard.press("Escape");
  await expect(joinDialog(page)).toHaveCount(0);
});

test("수업 코드는 영문과 숫자 6자리만 받고, 다 넣기 전에는 참여할 수 없다", async ({ page }, testInfo) => {
  await openHome(page);
  const joins = joinRequests(page);
  const dialog = await openJoinDialog(page);
  const code = dialog.getByLabel("수업 코드");
  const submit = dialog.getByRole("button", { name: "참여하기", exact: true });

  await expect(submit).toBeDisabled();
  // 소문자는 대문자로 바꾸고, 한글·기호·공백은 받지 않는다.
  await code.fill("kj-w 7한6");
  await expect(code).toHaveValue("KJW76");
  await expect(submit).toBeDisabled();
  await code.press("Enter");
  await code.fill("kjw76kx");
  await expect(code).toHaveValue("KJW76K");
  await expect(submit).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath("evidence-02-코드-입력.png") });
  expect(joins).toEqual([]);
});

test("참여하지 못하면 서버 안내가 창에 남는다", async ({ page }, testInfo) => {
  await openHome(page);
  await page.route("**/api/v1/classroom-memberships", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ status: 404, title: "Not Found", detail: "수업 코드를 다시 확인해 주세요.", code: "CL002" }),
        })
      : route.fallback(),
  );
  const dialog = await openJoinDialog(page);
  await dialog.getByLabel("수업 코드").fill("KJW76K");
  await dialog.getByRole("button", { name: "참여하기", exact: true }).click();

  await expect(dialog.getByRole("alert")).toHaveText("수업 코드를 다시 확인해 주세요.");
  await expect(dialog.getByLabel("수업 코드")).toHaveValue("KJW76K");
  await expect(page.getByText(/수업에 참여했어요/)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-03-참여-오류.png") });
});

test("상점에서 고른 색과 장신구가 홈 마스코트에 보인다", async ({ page }, testInfo) => {
  await openHome(page);
  await studentNav(page).getByRole("link", { name: "상점", exact: true }).click();
  await page.getByRole("button", { name: "민트" }).click();
  await page.getByRole("button", { name: "둥근 안경" }).click();
  await page.getByRole("button", { name: "새싹 스카프" }).click();
  await studentNav(page).getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL("/");

  const seen = (testId: string) => page.getByTestId(testId).filter({ visible: true });
  await expect(seen("mascot")).toHaveCount(1);
  await expect(seen("mascot-body")).toHaveCount(3);
  for (const part of await seen("mascot-body").all()) await expect(part).toHaveCSS("fill", "rgb(185, 234, 213)");
  await expect(seen("mascot-glasses")).toHaveCount(1);
  await expect(seen("mascot-ribbon")).toHaveCount(1);
  await page.screenshot({ path: testInfo.outputPath("evidence-08-꾸민-홈.png") });

  await page.reload();
  await expect(seen("mascot-body").first()).toHaveCSS("fill", "rgb(255, 217, 66)");
  await expect(seen("mascot-glasses")).toHaveCount(0);
});

test("반 목록이나 리포트를 못 받으면 홈에서 다시 불러올 수 있다", async ({ page }) => {
  let broken = "classrooms/2/report";
  await mockSupabaseAuth(page);
  await mockApi(page, HOME_STUBS);
  await page.route("**/api/v1/**", (route) =>
    broken && route.request().url().endsWith(broken) ? route.fulfill(SERVER_ERROR) : route.fallback(),
  );
  await signInCookie(page);
  await page.goto("/");

  // 실패가 "풀 문제가 없어요"나 "푼 차시가 쌓여요"로 보이면 안 된다.
  await expect(openCard(page).getByRole("alert")).toHaveText("잠시 문제가 생겼어요.");
  await expect(resultCard(page)).toHaveCount(0);
  await expect(page.getByText(/풀 문제가 없어요|여기에 쌓여요/)).toHaveCount(0);
  broken = "";
  await openCard(page).getByRole("button", { name: "다시 불러오기" }).click();
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await expect(resultCard(page)).toContainText("5 / 5문제");

  broken = "classroom-memberships";
  await page.reload();
  const retry = page.getByRole("button", { name: "다시 불러오기" });
  await expect(retry).toHaveCount(1);
  // 반 목록을 못 받아도 수업 참여는 할 수 있다.
  await expect(page.getByText("선생님께 수업 코드를 받았나요?")).toBeVisible();
  broken = "";
  await retry.click();
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
});

/** 주소가 path로 끝나는 요청을 고칠 때까지 500으로 돌려준다. */
const breakApi = async (page: Page, path: string) => {
  let broken = true;
  await page.route("**/api/v1/**", (route) =>
    broken && route.request().url().endsWith(path) ? route.fulfill(SERVER_ERROR) : route.fallback(),
  );
  return () => {
    broken = false;
  };
};

const WRONG_STUBS = {
  ...SIX_STUBS,
  "/api/v1/classrooms/2/report/wrong-questions": [
    { lessonNumber: 1, lessonTitle: "광합성", questionIndex: 1, questionId: 103, content: "광합성에 필요한 기체는?", result: "WRONG", correctAnswer: "이산화탄소" },
  ],
  "/api/v1/classrooms/2/lessons/5/result": {
    lessonNumber: 5,
    title: "광합성과 산물",
    correctCount: 0,
    questionCount: 1,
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
        ],
      },
    ],
  },
};

for (const [name, path, tab, empty, loaded] of [
  ["틀린 문제 목록", "/report/wrong-questions", "wrong", /아직 틀린 문제가 없어요/, "광합성에 필요한 기체는?"],
] as const) {
  test(`${name}을 못 받으면 비었다고 하지 않고 다시 불러오게 한다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    await mockApi(page, WRONG_STUBS);
    const fix = await breakApi(page, path);
    await signInToClassroom(page, `/classrooms/2?tab=${tab}`);

    const panel = page.getByRole("tabpanel");
    await expect(panel.getByRole("alert")).toHaveText("잠시 문제가 생겼어요.");
    await expect(panel.getByText(empty)).toHaveCount(0);
    fix();
    await panel.getByRole("button", { name: "다시 불러오기" }).click();
    await expect(panel.getByText(loaded)).toBeVisible();
  });
}

test("지난 차시 결과를 못 받으면 다시 불러오게 하고, 정답 보기를 글자로도 알린다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, WRONG_STUBS);
  const fix = await breakApi(page, "/lessons/5/result");
  await signInToClassroom(page);
  await page.getByRole("button", { name: /5차시/ }).click();

  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("alert")).toHaveText("잠시 문제가 생겼어요.");
  await expect(panel.getByRole("button", { name: "차시 목록" })).toBeVisible();
  fix();
  await panel.getByRole("button", { name: "다시 불러오기" }).click();

  // 색만으로 정답을 알리지 않는다.
  await expect(panel.getByRole("listitem").filter({ hasText: /^엽록체/ })).toHaveText("엽록체정답");
  await expect(panel.getByRole("listitem").filter({ hasText: /^핵/ })).toHaveText("핵내가 고른 답");
});

test("닫았지만 마감하지 않은 차시도 총 차시 수에 들어간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SIX_STUBS,
    // 4차시는 닫혀 있어 차시 목록에 없고 점수 기록에만 있다.
    "/api/v1/classrooms/2/lessons": SIX_LESSONS.filter((lesson) => lesson.lessonNumber !== 4),
  });
  await signInToClassroom(page);

  await expect(
    page.getByText("총 6차시 중 4차시 완료 · 평균 정답률 68%", { exact: true }),
  ).toBeVisible();
});

test("수업 탭은 불러오는 중, 오류, 빈 상태에도 제목이 있다", async ({ page }) => {
  const title = page.getByRole("heading", { name: "내 수업", level: 1 });
  await mockSupabaseAuth(page);
  await mockApi(page, { ...CLASSROOM_STUBS, "/api/v1/classroom-memberships": [] });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let status: "held" | "broken" | "ok" = "held";
  await page.route("**/api/v1/classroom-memberships", async (route) => {
    if (status === "held") await held;
    return status === "broken" ? route.fulfill(SERVER_ERROR) : route.fallback();
  });
  await signInCookie(page);
  await page.goto("/classrooms");

  await expect(page.locator("main:visible").getByText("불러오는 중…")).toBeVisible();
  await expect(title).toHaveCount(1);
  status = "broken";
  release();
  await expect(page.getByRole("button", { name: "다시 불러오기" })).toBeVisible();
  await expect(title).toHaveCount(1);
  status = "ok";
  await page.getByRole("button", { name: "다시 불러오기" }).click();
  await expect(page.getByRole("link", { name: "수업 참여하러 가기" })).toBeVisible();
  await expect(title).toHaveCount(1);
});

test("반 화면도 리포트를 받기 전과 실패했을 때 제목이 비지 않는다", async ({ page }) => {
  const title = page.getByRole("heading", { name: "내 수업", level: 1 });
  await mockSupabaseAuth(page);
  await mockApi(page, CLASSROOM_STUBS);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/classrooms/2/report", async (route) => {
    await held;
    return route.fulfill(SERVER_ERROR);
  });
  await signInCookie(page);
  await page.goto("/classrooms");

  await expect(page.getByText("내 학급")).toBeVisible();
  await expect(title).toHaveCount(1);
  release();
  await expect(page.getByRole("button", { name: "다시 불러오기" })).toBeVisible();
  await expect(title).toHaveCount(1);
});

test("반 화면에서도 풀던 차시는 이어서 풀기로 들어간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SIX_STUBS,
    "/api/v1/classrooms/2/report": {
      ...SIX_REPORT,
      openLesson: { ...SIX_REPORT.openLesson, phase: "IN_QUESTION", nextIndex: 2 },
    },
  });
  await signInToClassroom(page);

  await expect(page.getByRole("button", { name: "문제 풀기" })).toHaveCount(0);
  await page.getByRole("button", { name: "이어서 풀기" }).click();
  await expect(page).toHaveURL("/lessons/2/6");
});

test("서버가 숨긴 점수의 숫자를 함께 보내도 반 화면 어디에도 나오지 않는다", async ({ page }) => {
  const leaked = { ...HIDDEN_SCORE, lessonNumber: 2, correctCount: 77, questionCount: 99, classAverageCorrect: 88 };
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SIX_STUBS,
    "/api/v1/classrooms/2/report": {
      ...SIX_REPORT,
      openLesson: null,
      latestScore: leaked,
      scores: [{ ...SIX_REPORT.latestScore, lessonNumber: 1 }, leaked],
    },
  });
  await signInToClassroom(page);

  const main = page.locator("main:visible");
  await expect(records(page).filter({ hasText: "수업 후 공개" })).toHaveCount(1);
  await expect(main).not.toContainText(/77|88|99/);

  await page.getByRole("tab", { name: "성적 변화" }).click();
  const chart = page.getByRole("img", { name: /꺾은선 그래프/ });
  // 점은 공개된 1차시의 내 점수와 반 평균뿐이다.
  await expect(chart.locator("circle")).toHaveCount(2);
  await expect(chart).toContainText("100점");
  await expect(chart).not.toContainText("78점");
  await expect(main).not.toContainText(/77|88|99/);
});

/** 20차시를 모두 마감한 반. 기록을 펼치면 한 화면보다 길다. */
const MANY_LESSONS_STUBS = {
  ...WRONG_STUBS,
  "/api/v1/classrooms/2/lessons": Array.from({ length: 20 }, (_, index) => ({
    lessonNumber: index + 1,
    title: `${index + 1}번째 수업`,
    status: "FINISHED",
  })),
  "/api/v1/classrooms/2/lessons/18/result": { ...WRONG_STUBS["/api/v1/classrooms/2/lessons/5/result"], lessonNumber: 18 },
  "/api/v1/classrooms/2/report": {
    ...SIX_REPORT,
    openLesson: null,
    scores: Array.from({ length: 20 }, (_, index) => ({
      lessonNumber: index + 1,
      correctCount: 1 + (index % 5),
      questionCount: 5,
      classAverageCorrect: 3,
      isScoreVisible: true,
    })),
  },
};

test("내려도 탭은 위에 붙어 있고, 탭을 누르면 그 탭의 처음 화면으로 돌아간다", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockSupabaseAuth(page);
  await mockApi(page, MANY_LESSONS_STUBS);
  await signInToClassroom(page);

  const main = page.locator("main:visible");
  const tablist = page.getByRole("tablist");
  const sticky = tablist.locator("xpath=../..");
  await page.getByRole("button", { name: "이전 차시 더 보기 (15개)" }).click();
  await expect(records(page)).toHaveCount(15);
  await expect(sticky).not.toHaveAttribute("data-stuck");

  await main.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect(sticky).toHaveAttribute("data-stuck", "true");
  const mainTop = (await main.boundingBox())!.y;
  // 탭은 본문 맨 위에서 위 틈 4px와 선 1px 아래에 붙는다.
  const tabTop = (await tablist.boundingBox())!.y - mainTop;
  expect(tabTop).toBeGreaterThanOrEqual(0);
  expect(tabTop).toBeLessThanOrEqual(6);
  // 붙으면 흰 카드에서 화면 배경색으로 바뀐다.
  await expect(tablist.locator("..")).toHaveCSS("background-color", "rgb(251, 247, 238)");
  await page.screenshot({ path: testInfo.outputPath("evidence-02-내려도-붙어-있는-탭.png") });

  // 지금 탭을 다시 눌러도 펼친 기록을 접고 탭 바로 아래로 올라간다.
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(records(page)).toHaveCount(5);
  await expect.poll(async () => (await records(page).first().boundingBox())!.y).toBeGreaterThan(mainTop);

  // 차시의 정답과 해설을 펼쳤다가 탭을 누르면 목록으로 돌아온다.
  await page.getByRole("button", { name: "18차시 · 18번째 수업 정답과 해설 보기" }).click();
  await expect(page.getByRole("button", { name: "차시 목록" })).toBeVisible();
  await page.getByRole("tab", { name: "차시별 기록" }).click();
  await expect(page.getByRole("button", { name: "차시 목록" })).toHaveCount(0);
  await expect(records(page)).toHaveCount(5);
});

test("반이 하나일 때 수업 탭에서 새로고침해도 보던 탭이 열린다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, WRONG_STUBS);
  await signInCookie(page);
  await page.goto("/classrooms?tab=wrong");
  await expect(page.getByText("광합성에 필요한 기체는?")).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL("/classrooms?tab=wrong");
  await expect(page.getByRole("tab", { name: "틀린 문제" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("광합성에 필요한 기체는?")).toBeVisible();
});

const reply = (route: Route, body: unknown) =>
  route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });

/**
 * 반 목록과 2번 반의 리포트를 테스트가 바꿔 가며 돌려주는 홈. null이면 500이다.
 * 반에 참여하면 반 목록을 다시 읽으므로, 수업 코드를 내서 재조회를 일으킨다.
 */
const openLiveHome = async (page: Page) => {
  const live: { list: object[] | null; report: object | null } = {
    list: HOME_STUBS["/api/v1/classroom-memberships"],
    report: SIX_REPORT,
  };
  const reads = { list: 0, report: 0 };
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...HOME_STUBS,
    "/api/v1/classrooms/7/report": { ...REPORT, openLesson: null },
  });
  await page.route("**/api/v1/classroom-memberships", (route) => {
    if (route.request().method() === "POST") return reply(route, MULTI_YEAR_MEMBERSHIPS[1]);
    reads.list += 1;
    return live.list ? reply(route, live.list) : route.fulfill(SERVER_ERROR);
  });
  await page.route("**/api/v1/classrooms/2/report", (route) => {
    reads.report += 1;
    return live.report ? reply(route, live.report) : route.fulfill(SERVER_ERROR);
  });
  await signInCookie(page);
  await page.goto("/");
  await expect(resultCard(page)).toContainText("최근 차시 정답: 5 / 5문제");
  return { live, reads };
};

const join = async (page: Page) => {
  const dialog = await openJoinDialog(page);
  await dialog.getByLabel("수업 코드").fill("KJW76K");
  await dialog.getByRole("button", { name: "참여하기", exact: true }).click();
};

test("이미 받은 반 목록과 리포트는 다시 읽다 실패해도 그대로 보인다", async ({ page }) => {
  const { live, reads } = await openLiveHome(page);
  live.list = null;
  await join(page);
  // 한 번 더 시도한 뒤 실패로 끝난다.
  await expect.poll(() => reads.list).toBe(3);
  await page.waitForTimeout(300);
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await expect(resultCard(page)).toContainText("5 / 5문제");
  await expect(page.getByRole("button", { name: "다시 불러오기" })).toHaveCount(0);

  await studentNav(page).getByRole("link", { name: "수업", exact: true }).click();
  await expect(page.getByText("내 학급")).toBeVisible();
  await expect.poll(() => reads.list).toBe(5);
  await page.waitForTimeout(300);
  await expect(page.getByText("내 학급")).toBeVisible();
  await expect(page.getByRole("button", { name: "다시 불러오기" })).toHaveCount(0);

  // 문제를 풀다 나오면 반 화면이 리포트를 다시 읽는다.
  live.report = null;
  const before = reads.report;
  await page.getByRole("button", { name: "문제 풀기" }).click();
  await page.getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
  await expect.poll(() => reads.report).toBeGreaterThan(before);
  await page.waitForTimeout(1500);
  await expect(page.getByRole("heading", { level: 1, name: /3학년 과학 5반/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "다시 불러오기" })).toHaveCount(0);
});

test("다른 반에 참여하는 사이 열린 차시도 홈에 나온다", async ({ page }) => {
  const { live, reads } = await openLiveHome(page);
  live.list = [{ ...MEMBERSHIPS[0], openLessonNumber: null }];
  live.report = { ...SIX_REPORT, openLesson: null };
  await page.reload();
  await expect(openCard(page)).toContainText("지금은 풀 문제가 없어요");

  // 7번 반에 참여하는 사이 2번 반의 6차시가 열렸다.
  live.list = [{ ...MEMBERSHIPS[0], openLessonNumber: 6 }, MULTI_YEAR_MEMBERSHIPS[1]];
  live.report = SIX_REPORT;
  const before = reads.report;
  await join(page);
  await expect(openCard(page)).toContainText("6차시 · 식물의 호흡");
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  // 한 번만 다시 읽고 멈춘다.
  await page.waitForTimeout(1000);
  expect(reads.report).toBe(before + 1);
});

test("앞 차시가 닫히고 다음 차시가 열리면 홈이 새 차시를 보여 준다", async ({ page }) => {
  const { live, reads } = await openLiveHome(page);
  await expect(openCard(page)).toContainText("6차시 · 식물의 호흡");

  live.list = [{ ...MEMBERSHIPS[0], openLessonNumber: 7 }];
  live.report = { ...SIX_REPORT, openLesson: { ...SIX_REPORT.openLesson, lessonNumber: 7, title: "꽃과 열매" } };
  const before = reads.report;
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/classrooms/2/report", async (route) => {
    await held;
    await route.fallback();
  });
  await join(page);
  // 새 리포트가 오기 전에는 닫힌 6차시를 풀라고 하지 않는다.
  await expect(openCard(page)).toContainText("불러오는 중…");
  await expect(openCard(page)).not.toContainText("6차시");
  await expect(openCard(page)).not.toContainText("풀 문제가 없어요");
  release();
  await expect(openCard(page)).toContainText("7차시 · 꽃과 열매");
  await page.waitForTimeout(1000);
  expect(reads.report).toBe(before + 1);
});

test("옛 리포트를 다시 읽지 못하면 되풀이하지 않고 다시 불러오기를 보여 준다", async ({ page }) => {
  const { live, reads } = await openLiveHome(page);
  live.list = [{ ...MEMBERSHIPS[0], openLessonNumber: 7 }];
  live.report = null;
  const before = reads.report;
  await join(page);
  const retry = openCard(page).getByRole("button", { name: "다시 불러오기" });
  await expect(retry).toBeVisible();
  await expect(openCard(page)).not.toContainText("6차시");
  await page.waitForTimeout(2500);
  // 다시 읽기 한 번과 그 재시도 한 번
  expect(reads.report).toBe(before + 2);

  live.report = { ...SIX_REPORT, openLesson: { ...SIX_REPORT.openLesson, lessonNumber: 7, title: "꽃과 열매" } };
  await retry.click();
  await expect(openCard(page)).toContainText("7차시 · 꽃과 열매");
});

test("다른 화면에서 반 목록만 새로 받고 홈에 들어가도 새로 열린 차시가 나온다", async ({ page }) => {
  const live: { list: object[]; report: object } = {
    list: [MEMBERSHIPS[0], MULTI_YEAR_MEMBERSHIPS[1]],
    report: { ...SIX_REPORT, openLesson: null },
  };
  const reads = { list: 0, report: 0 };
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...HOME_STUBS,
    "/api/v1/classrooms/7/report": { ...REPORT, openLesson: null },
  });
  await page.route("**/api/v1/classroom-memberships", (route) => {
    reads.list += 1;
    return reply(route, live.list);
  });
  await page.route("**/api/v1/classrooms/2/report", (route) => {
    reads.report += 1;
    return reply(route, live.report);
  });
  await signInCookie(page);
  await page.clock.install();

  // 홈을 거치지 않고 수업 탭에서 시작한다. 반 목록을 받고 30초 뒤에 리포트를 받는다.
  await page.goto("/classrooms");
  const card = page.getByRole("link", { name: /3학년 과학/ });
  await expect(card).toBeVisible();
  await page.clock.fastForward(30_000);
  await card.click();
  await expect(page.getByText("내 학급")).toBeVisible();
  await expect.poll(() => reads).toEqual({ list: 1, report: 1 });

  // 6차시가 열린다. 반 목록은 60초가 지나 마이 화면에서 새로 받고, 리포트는 아직 60초가 안 됐다.
  live.list = [{ ...MEMBERSHIPS[0], openLessonNumber: 6 }, MULTI_YEAR_MEMBERSHIPS[1]];
  live.report = SIX_REPORT;
  await page.clock.fastForward(35_000);
  await studentNav(page).getByRole("link", { name: "마이", exact: true }).click();
  await expect(page).toHaveURL("/mypage");
  await expect.poll(() => reads).toEqual({ list: 2, report: 1 });

  await studentNav(page).getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expect(openCard(page)).toContainText("6차시 · 식물의 호흡");
  await expect(openCard(page).getByRole("button", { name: "문제 풀기" })).toBeVisible();
  // 한 번만 다시 읽고 멈춘다.
  await page.waitForTimeout(1000);
  expect(reads).toEqual({ list: 2, report: 2 });
});

test("참여한 뒤 반 목록을 기다리는 동안 버튼이 잠기지 않는다", async ({ page }) => {
  await openHome(page);
  await expect(resultCard(page)).toContainText("5 / 5문제");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/classroom-memberships", async (route) => {
    if (route.request().method() === "POST") return reply(route, MEMBERSHIPS[0]);
    await held;
    await route.fallback();
  });
  await join(page);
  await expectToast(page, "✨ 'KJW76K' 수업에 참여했어요!");
  // 참여하면 창은 목록을 기다리지 않고 바로 닫히고, 위쪽 참여하기도 다시 누를 수 있다.
  await expect(joinDialog(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "참여하기", exact: true })).toBeEnabled();
  release();
});

test("참여 응답을 기다리는 동안 다시 눌러도 요청은 한 번이다", async ({ page }) => {
  await openHome(page);
  const joins = joinRequests(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/classroom-memberships", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    await reply(route, MEMBERSHIPS[0]);
  });
  await join(page);
  const button = joinDialog(page).getByRole("button", { name: "참여하는 중…" });
  await expect(button).toBeDisabled();
  await button.click({ force: true });
  await joinDialog(page).getByLabel("수업 코드").press("Enter");
  release();
  await expectToast(page, "✨ 'KJW76K' 수업에 참여했어요!");
  expect(joins).toEqual([{ joinCode: "KJW76K" }]);
});

test("이름을 못 받아도 인사말은 한 줄로 남는다", async ({ page }) => {
  await openHome(page);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toContainText("김하늘 학생!");
  // 나타나는 동안 크기가 변하는 효과에 흔들리지 않는 값으로 잰다.
  const heightOf = () => title.evaluate((el) => (el as HTMLElement).offsetHeight);
  const height = await heightOf();

  let failures = 0;
  await page.route("**/api/v1/student-profiles/me", (route) => {
    failures += 1;
    return route.fulfill(SERVER_ERROR);
  });
  await page.reload();
  await expect.poll(() => failures).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(300);
  await expect(title).toHaveText("반가워요, 학생! 👋");
  expect(await heightOf()).toBe(height);
});
