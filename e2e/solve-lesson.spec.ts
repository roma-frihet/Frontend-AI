import { expect, test, type Page, type Route } from "@playwright/test";

import { MEMBERSHIPS, REPORT, fakeAccessToken, mockApi, mockSupabaseAuth, signInCookie } from "./fixtures";

// 문제 풀기는 서버의 응시 상태(phase)를 따라간다.
// 여기서는 그 상태를 테스트가 직접 쥐고 화면이 제대로 따라오는지만 본다.

const QUESTION = {
  id: 102,
  type: "MULTIPLE_CHOICE",
  content: "광합성이 일어나는 곳은?",
  imageUrl: null,
  timeLimitSec: 30,
  options: [
    { id: 102, displayOrder: 0, content: "엽록체", imageUrl: null },
    { id: 103, displayOrder: 1, content: "미토콘드리아", imageUrl: null },
  ],
};

type AttemptState = Record<string, unknown>;

/** 응시 상태를 테스트가 바꿔 가며 돌려준다. 시작·제출은 요청만 받아 기록한다. */
const mockAttempt = async (page: Page, initial: AttemptState) => {
  const state = { current: initial };
  const calls: string[] = [];

  const json = (route: Route, body: unknown) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });

  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;

    if (path.includes("/attempt")) {
      if (/\/(start|submit|draft)$/.test(path)) {
        calls.push(`${route.request().method()} ${path.split("/attempt")[1]}`);
        // 서버는 시작과 제출에도 응시 상태 전체를 돌려준다.
        return json(route, path.endsWith("/draft") ? {} : state.current);
      }
      return json(route, state.current);
    }

    return json(route, {});
  });

  // 세션을 심어 둬 로그인 화면을 거치지 않는다.
  await page.addInitScript((token) => {
    const session = {
      access_token: token,
      refresh_token: "test-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: "test-user", aud: "authenticated", app_metadata: {} },
    };
    document.cookie = `sb-127-auth-token=base64-${btoa(JSON.stringify(session))}; path=/`;
  }, fakeAccessToken());

  return { state, calls };
};

test("시작하기 전에는 문제 본문이 보이지 않는다", async ({ page }) => {
  await mockAttempt(page, {
    phase: "READY",
    total: 2,
    nextIndex: 0,
    nextTimeLimitSec: 30,
  });

  await page.goto("/lessons/2/1");

  await expect(page.getByRole("heading", { name: "1번 문제" })).toBeVisible();
  await expect(page.getByText("제한 시간은 30초예요", { exact: false })).toBeVisible();

  // 미리 보고 준비하면 타이머가 의미가 없다. 본문도 보기도 없어야 한다.
  await expect(page.getByText(QUESTION.content)).toHaveCount(0);
  await expect(page.getByText("엽록체")).toHaveCount(0);
});

test("문제를 풀면 타이머와 보기가 나오고, 답을 골라야 제출할 수 있다", async ({ page }) => {
  const { state } = await mockAttempt(page, {
    phase: "IN_QUESTION",
    total: 2,
    nextIndex: 0,
    current: {
      questionIndex: 0,
      question: QUESTION,
      remainingMillis: 30_000,
      draftOptionId: null,
      draftText: null,
    },
  });
  void state;

  await page.goto("/lessons/2/1");

  await expect(page.getByText(QUESTION.content)).toBeVisible();
  await expect(page.getByText("남은 시간")).toBeVisible();

  const submit = page.getByRole("button", { name: "제출" });
  await expect(submit).toBeDisabled();

  await page.getByRole("button", { name: "엽록체" }).click();
  await expect(submit).toBeEnabled();
});

test("답을 고르면 임시 저장을 보낸다", async ({ page }) => {
  const { calls } = await mockAttempt(page, {
    phase: "IN_QUESTION",
    total: 2,
    nextIndex: 0,
    current: {
      questionIndex: 0,
      question: QUESTION,
      remainingMillis: 30_000,
      draftOptionId: null,
      draftText: null,
    },
  });

  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "엽록체" }).click();

  // 제출을 못 누른 채 시간이 지나도 이 답이 인정되어야 한다.
  await expect.poll(() => calls.some((call) => call.includes("draft"))).toBe(true);
});

test("새로고침해도 임시 저장해 둔 답이 복원된다", async ({ page }) => {
  await mockAttempt(page, {
    phase: "IN_QUESTION",
    total: 2,
    nextIndex: 0,
    current: {
      questionIndex: 0,
      question: QUESTION,
      remainingMillis: 12_000,
      draftOptionId: 103,
      draftText: null,
    },
  });

  await page.goto("/lessons/2/1");

  await expect(page.getByRole("button", { name: "미토콘드리아" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: "제출" })).toBeEnabled();
});

test("제출하면 정답과 해설이 바로 보인다", async ({ page }) => {
  await mockAttempt(page, {
    phase: "READY",
    total: 2,
    nextIndex: 1,
    nextTimeLimitSec: 20,
    last: {
      questionIndex: 0,
      result: "WRONG",
      byTimeout: false,
      selectedOptionId: 103,
      correctOptionId: 102,
      correctAnswer: "엽록체",
      explanation: "엽록체에서 일어납니다.",
    },
  });

  await page.goto("/lessons/2/1");

  await expect(page.getByText("오답이에요")).toBeVisible();
  await expect(page.getByText("엽록체", { exact: true })).toBeVisible();
  await expect(page.getByText("엽록체에서 일어납니다.")).toBeVisible();
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
});

test("시간이 지나 채점되면 그렇다고 알려 준다", async ({ page }) => {
  await mockAttempt(page, {
    phase: "DONE",
    total: 2,
    nextIndex: 2,
    correctCount: 1,
    last: {
      questionIndex: 1,
      result: "NONE",
      byTimeout: true,
      correctAnswer: "이산화탄소",
      explanation: "이산화탄소입니다.",
    },
  });

  await page.goto("/lessons/2/1");

  await expect(page.getByText("시간이 끝났어요")).toBeVisible();
  await expect(page.getByText(/시간이 끝나서 마지막으로 적은 답으로 채점했어요/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "이 차시를 다 풀었어요" })).toBeVisible();
  await expect(page.getByText("/ 2문제 맞혔어요")).toBeVisible();
});

test("긴 문제에서 제출에 실패하면 이유가 스크롤하지 않아도 보인다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await mockAttempt(page, inQuestion({ content: "광합성이 가장 활발한 곳은 어디인가요? ".repeat(12) }));
  await page.route("**/attempt/questions/0/submit", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" }),
    }),
  );
  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "엽록체" }).click();
  await page.getByRole("button", { name: "제출" }).click();
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toHaveText("잠시 문제가 생겼어요.");
  await page.getByRole("main").evaluate((el) => el.scrollTo(0, 0));
  await expect(alert).toBeInViewport({ ratio: 1 });
});

test("고르자마자 제출하면 늦은 임시 저장이 뒤따라 나가지 않는다", async ({ page }) => {
  const { calls } = await mockAttempt(page, {
    phase: "IN_QUESTION",
    total: 2,
    nextIndex: 0,
    current: {
      questionIndex: 0,
      question: QUESTION,
      remainingMillis: 30_000,
      draftOptionId: null,
      draftText: null,
    },
  });

  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "엽록체" }).click();
  await page.getByRole("button", { name: "제출" }).click();
  await expect.poll(() => calls.some((call) => call.includes("submit"))).toBe(true);

  // 제출한 문제에 임시 저장이 가면 서버가 409로 거절한다(운영에서 확인).
  await page.waitForTimeout(1500);
  const submitAt = calls.findIndex((call) => call.includes("submit"));
  expect(calls.slice(submitAt).some((call) => call.includes("draft"))).toBe(false);
});

test("정답 공개 전에는 오답이라 하지 않고 제출했다고만 알려 준다", async ({ page }, testInfo) => {
  await mockAttempt(page, {
    phase: "READY",
    total: 2,
    nextIndex: 1,
    nextTimeLimitSec: 20,
    last: { questionIndex: 0, byTimeout: false, selectedOptionId: 103 },
  });

  await page.goto("/lessons/2/1");

  await expect(page.getByText("제출했어요")).toBeVisible();
  await expect(page.getByText("정답은 수업이 끝나면 공개돼요")).toBeVisible();
  await expect(page.getByText("오답이에요")).toHaveCount(0);
  await expect(page.getByText("마감")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-제출-완료-공개-안내.png") });
});

test("맞힌 개수가 아직 없으면 0문제로 보이지 않는다", async ({ page }, testInfo) => {
  await mockAttempt(page, {
    phase: "DONE",
    total: 2,
    nextIndex: 2,
    last: { questionIndex: 1, byTimeout: false, selectedOptionId: 102 },
  });

  await page.goto("/lessons/2/1");

  await expect(page.getByRole("heading", { name: "이 차시를 다 풀었어요" })).toBeVisible();
  // 정답 안내와 맞힌 개수 안내가 따로 두 번 나오지 않고 한 문장으로 한 번만 나온다.
  await expect(page.getByText("정답과 맞힌 개수는 수업이 끝나면 공개돼요")).toHaveCount(1);
  await expect(page.getByText("정답은 수업이 끝나면 공개돼요")).toHaveCount(0);
  await expect(page.getByText("수업이 끝나면 공개돼요")).toHaveCount(1);
  await expect(page.getByText("/ 2문제 맞혔어요")).toHaveCount(0);
  await expect(page.getByText("마감")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-맞힌-개수-공개-안내.png") });
});

test("풀이 화면의 나가기는 그 반의 반 화면으로 간다", async ({ page }) => {
  await mockAttempt(page, { phase: "READY", total: 2, nextIndex: 0, nextTimeLimitSec: 30 });

  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "나가기" }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("공개 전에 시간이 끝나 넘어간 문제는 제출했다고 하지 않는다", async ({ page }, testInfo) => {
  await mockAttempt(page, {
    phase: "READY",
    total: 2,
    nextIndex: 1,
    nextTimeLimitSec: 30,
    last: { questionIndex: 0, byTimeout: true },
  });
  await page.goto("/lessons/2/1");

  await expect(page.getByText("시간이 끝났어요")).toBeVisible();
  await expect(page.getByText("정답은 수업이 끝나면 공개돼요")).toBeVisible();
  await expect(page.getByText("제출했어요")).toHaveCount(0);
  await expect(page.getByText(/정답이에요|오답이에요/)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-1-시간-초과.png") });
});

test("푸는 중에 나가려 하면 시간이 계속 흐른다고 알리고 한 번 묻는다", async ({ page }, testInfo) => {
  await mockAttempt(page, inQuestion());
  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "엽록체" }).click();
  await page.getByRole("button", { name: "나가기" }).click();

  const dialog = page.getByRole("dialog", { name: "문제를 풀다가 나갈까요?" });
  await expect(dialog).toContainText("나가 있는 동안에도 남은 시간은 계속 흘러요.");
  await page.screenshot({
    path: testInfo.outputPath("evidence-1-나가기-확인.png"),
    animations: "disabled",
  });
  await dialog.getByRole("button", { name: "계속 풀기" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL("/lessons/2/1");
  await expect(page.getByRole("button", { name: "엽록체" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "나가기" }).click();
  await dialog.getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
});

test("나갈지 묻는 동안 시간이 끝나면 창이 닫히고 다음 단계로 넘어간다", async ({ page }) => {
  const { state } = await mockAttempt(page, {
    ...inQuestion(),
    current: { ...inQuestion().current, remainingMillis: 1500 },
  });
  await page.goto("/lessons/2/1");
  // 문제가 뜨기 전의 나가기는 묻지 않고 바로 나간다. 문제가 보인 뒤에 누른다.
  await expect(page.getByRole("button", { name: "엽록체" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toBeVisible();
  state.current = {
    phase: "READY",
    total: 2,
    nextIndex: 1,
    nextTimeLimitSec: 30,
    last: { questionIndex: 0, byTimeout: true },
  };
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "2번 문제" })).toBeVisible();
});

test("다 풀었으면 반으로 돌아가기가 그 반의 반 화면으로 간다", async ({ page }) => {
  await mockAttempt(page, {
    phase: "DONE",
    total: 2,
    nextIndex: 2,
    last: { questionIndex: 1, byTimeout: false, selectedOptionId: 102 },
  });

  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "반으로 돌아가기" }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("지금은 풀 수 없으면 반으로 돌아가기가 그 반의 반 화면으로 간다", async ({ page }) => {
  await mockAttempt(page, { phase: "READY", total: 2, nextIndex: 0, nextTimeLimitSec: 30 });
  await page.route("**/api/v1/classrooms/2/lessons/1/attempt", (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ status: 409, title: "Conflict", detail: "열린 차시가 아니에요.", code: "LS001" }),
    }),
  );

  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "반으로 돌아가기" }).click();

  await expect(page).toHaveURL(/\/classrooms\/2$/);
});

test("남은 시간은 매초가 아니라 얼마 남지 않았을 때와 끝났을 때만 읽어 준다", async ({ page }) => {
  await page.clock.install();
  await mockAttempt(page, inQuestion());
  await page.goto("/lessons/2/1");
  const timer = page.getByRole("timer");
  await expect(timer).toHaveText(/^\d+초$/);
  await expect(timer).not.toHaveAttribute("aria-live");

  const spoken = page.getByRole("main").getByRole("status");
  await expect(spoken).toHaveText("");
  await page.clock.runFor(10_000);
  await expect(spoken).toHaveText("");
  await page.clock.runFor(12_000);
  await expect(spoken).toHaveText("시간이 얼마 남지 않았어요.");
  await page.clock.runFor(10_000);
  await expect(spoken).toHaveText("시간이 끝났어요.");
});

/** 켜 둔 동안 응시 상태 읽기(GET .../attempt)만 실패시킨다. */
const breakReads = async (page: Page, status: number, code = "SV001") => {
  const reads = { broken: true };
  await page.route("**/attempt", (route) =>
    reads.broken
      ? route.fulfill({ status, json: { status, title: "Error", detail: "서버 문장", code } })
      : route.fallback(),
  );
  return reads;
};

/** 켜 둔 동안 시작이나 제출만 실패시킨다. */
const breakWrites = async (page: Page, kind: "start" | "submit", status: number, code = "SV001") => {
  const writes = { broken: true };
  await page.route(`**/attempt/questions/*/${kind}`, (route) =>
    writes.broken
      ? route.fulfill({ status, json: { status, title: "Error", detail: "서버 문장", code } })
      : route.fallback(),
  );
  return writes;
};

test("제출하지 못해도 고른 답이 남고, 다시 누르면 이어진다", async ({ page }, testInfo) => {
  const { state } = await mockAttempt(page, inQuestion());
  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "엽록체" }).click();
  await page.route("**/submit", (route) => route.abort("internetdisconnected"), { times: 1 });
  await page.getByRole("button", { name: "제출" }).click();

  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "보내지 못했어요. 연결을 확인하고 다시 눌러 주세요.",
  );
  await expect(page.getByRole("button", { name: "엽록체" })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: testInfo.outputPath("evidence-1-제출-실패.png") });

  state.current = { phase: "READY", total: 5, nextIndex: 1, nextTimeLimitSec: 30 };
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.getByRole("heading", { name: "2번 문제" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("시작하거나 제출한 뒤 다시 읽을 수 없어도 문제와 다음 화면이 나온다", async ({ page }) => {
  const { state } = await mockAttempt(page, {
    phase: "READY",
    total: 5,
    nextIndex: 0,
    nextTimeLimitSec: 30,
  });
  await page.goto("/lessons/2/1");
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
  await breakReads(page, 503);

  state.current = inQuestion();
  await page.getByRole("button", { name: "시작" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("button", { name: "엽록체" }).click();

  state.current = { phase: "READY", total: 5, nextIndex: 1, nextTimeLimitSec: 30 };
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.getByRole("heading", { name: "2번 문제" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

for (const [name, code, latest, heading] of [
  ["다음 문제로 넘어갔으면", "LS013", { phase: "READY", total: 5, nextIndex: 1, nextTimeLimitSec: 30 }, "2번 문제"],
  ["마지막 문제였으면", "LS016", { phase: "DONE", total: 1, nextIndex: 1 }, "이 차시를 다 풀었어요"],
] as const) {
  test(`시작의 응답을 놓친 사이 ${name} 다시 눌렀을 때 지금 상태로 맞춰진다`, async ({ page }) => {
    const { state } = await mockAttempt(page, {
      phase: "READY",
      total: 5,
      nextIndex: 0,
      nextTimeLimitSec: 30,
    });
    await page.goto("/lessons/2/1");
    await expect(page.getByRole("button", { name: "시작" })).toBeVisible();

    state.current = latest;
    await breakWrites(page, "start", 409, code);
    await page.getByRole("button", { name: "시작" }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });
}

test("거절된 까닭이 그대로면 서버의 안내를 보여 준다", async ({ page }) => {
  await mockAttempt(page, { phase: "READY", total: 5, nextIndex: 0, nextTimeLimitSec: 30 });
  await page.goto("/lessons/2/1");
  await breakWrites(page, "start", 409, "LS002");
  await page.getByRole("button", { name: "시작" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("서버 문장");
});

test("시간이 끝난 뒤 다시 읽기에 실패해도 연결이 돌아오면 저절로 넘어간다", async ({
  page,
}, testInfo) => {
  const { state } = await mockAttempt(page, {
    ...inQuestion(),
    current: { ...inQuestion().current, remainingMillis: 1500 },
  });
  await page.goto("/lessons/2/1");
  await expect(page.getByRole("button", { name: "엽록체" })).toBeVisible();
  const reads = await breakReads(page, 503);
  await page.waitForResponse((response) => response.status() === 503);
  await page.waitForResponse((response) => response.status() === 503);
  await expect(page.getByRole("button", { name: "엽록체" })).toBeVisible();
  const notice = page.getByText("연결이 불안정해요. 다시 확인하고 있어요.");
  await expect(notice).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("evidence-1-다시-확인하는-중.png") });

  state.current = { phase: "READY", total: 5, nextIndex: 1, nextTimeLimitSec: 30 };
  reads.broken = false;
  await expect(page.getByRole("heading", { name: "2번 문제" })).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test("처음부터 못 읽었으면 닫힌 차시라고 하지 않고 다시 시도할 수 있다", async ({ page }, testInfo) => {
  await mockAttempt(page, inQuestion());
  const reads = await breakReads(page, 503);
  await page.goto("/lessons/2/1");

  await expect(page.getByText("문제를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.")).toBeVisible();
  await expect(page.getByText(/지금은 풀 수 없어요/)).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-1-첫-읽기-실패.png") });
  reads.broken = false;
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.getByRole("button", { name: "엽록체" })).toBeVisible();
});

test("푸는 중에 차시가 닫히면 풀 수 없다고 알린다", async ({ page }) => {
  await mockAttempt(page, inQuestion());
  await page.goto("/lessons/2/1");
  await page.getByRole("button", { name: "엽록체" }).click();
  await breakReads(page, 409, "LS002");
  await breakWrites(page, "submit", 409, "LS002");
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.getByText(/지금은 풀 수 없어요/)).toBeVisible();
});

/** 풀고 있는 문제 하나. question으로 문제를 바꾼다. */
const inQuestion = (question: object = {}) => ({
  phase: "IN_QUESTION",
  total: 5,
  nextIndex: 0,
  current: {
    questionIndex: 0,
    question: { ...QUESTION, ...question },
    remainingMillis: 30_000,
    draftOptionId: null,
    draftText: null,
  },
});

test("주관식도 같은 시트에서 답을 적고 제출한다", async ({ page }) => {
  await mockAttempt(
    page,
    inQuestion({ type: "SHORT_ANSWER", content: "광합성에 필요한 기체는?", options: [] }),
  );
  const submits: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/submit")) submits.push(request.postDataJSON());
  });

  await page.goto("/lessons/2/6");

  const sheet = page.getByRole("main");
  await expect(sheet.getByRole("heading", { level: 1 })).toHaveText("광합성에 필요한 기체는?");
  await expect(sheet.getByText("6차시 · 1 / 5문제")).toBeVisible();
  const submit = sheet.getByRole("button", { name: "제출" });
  await expect(submit).toBeDisabled();

  const answer = sheet.getByLabel("답", { exact: true });
  // 16px보다 작으면 아이폰이 누를 때 화면을 확대해 문제와 제출 버튼이 밀려난다.
  expect(await answer.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await answer.fill(" 이산화탄소 ");
  await submit.click();
  await expect.poll(() => submits).toEqual([{ optionId: null, text: "이산화탄소" }]);
});

test("사진이 있는 긴 문제도 제출 버튼이 늘 보이고 마지막 보기를 가리지 않는다", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { calls } = await mockAttempt(
    page,
    inQuestion({
      content: "사진 속 식물에서 광합성이 가장 활발한 곳을 찾아 보세요. ".repeat(6),
      imageUrl: "https://images.test/leaf.svg",
      options: ["엽록체", "미토콘드리아", "핵", "세포막"].map((content, index) => ({
        id: 102 + index,
        displayOrder: index,
        content: `${content}에서 일어나요. `.repeat(4),
      })),
    }),
  );
  await page.route("https://images.test/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="green"/></svg>',
    }),
  );
  await page.goto("/lessons/2/6");

  const sheet = page.getByRole("main");
  await expect(sheet.getByRole("img", { name: "문제 사진" })).toHaveCSS("opacity", "1");
  const box = (await sheet.boundingBox())!;
  // 풀이 화면은 화면 전체를 쓴다.
  expect(box.y).toBe(0);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  const { content, height } = await sheet.evaluate((el) => ({
    content: el.scrollHeight,
    height: el.clientHeight,
  }));
  expect(content).toBeGreaterThan(height);

  const submit = sheet.getByRole("button", { name: "제출" });
  const last = sheet.getByRole("button", { name: /세포막/ });
  await expect(submit).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: testInfo.outputPath("evidence-1-긴-문제의-제출.png") });
  await sheet.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(submit).toBeInViewport({ ratio: 1 });
  const lastBox = (await last.boundingBox())!;
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual((await submit.boundingBox())!.y);

  await last.click();
  await submit.click();
  await expect.poll(() => calls.some((call) => call.includes("submit"))).toBe(true);
});

test("낸 문제 수만큼 진행 칸이 채워지고, 새로고침해도 그대로이며, 문제가 많아도 넘치지 않는다", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const last = { questionIndex: 1, byTimeout: true };
  const { state } = await mockAttempt(page, { ...inQuestion(), total: 5, nextIndex: 1 });
  await page.goto("/lessons/2/1");
  await expect(page.getByRole("img", { name: "5문제 중 1문제를 냈어요" })).toBeVisible();
  await page.getByRole("button", { name: "엽록체" }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: testInfo.outputPath("evidence-1-진행-칸과-보기-체크.png") });

  state.current = { phase: "READY", total: 5, nextIndex: 2, nextTimeLimitSec: 30, last };
  await page.getByRole("button", { name: "제출" }).click();
  const progress = page.getByRole("img", { name: "5문제 중 2문제를 냈어요" });
  await expect(progress).toBeVisible();
  await page.reload();
  await expect(progress).toBeVisible();

  for (const total of [14, 20]) {
    state.current = { phase: "READY", total, nextIndex: 7, nextTimeLimitSec: 30, last };
    await page.reload();
    await expect(page.getByRole("img", { name: `${total}문제 중 7문제를 냈어요` })).toBeInViewport({
      ratio: 1,
    });
    await expect(page.getByRole("button", { name: "나가기" })).toBeInViewport({ ratio: 1 });
  }
});

/** 사진이 있는 문제를 푸는 중. 사진을 몇 번 받았는지 센다. */
const openPhotoQuestion = async (page: Page, remainingMillis = 30_000) => {
  const attempt = inQuestion({ imageUrl: "https://images.test/leaf.svg" });
  const { state } = await mockAttempt(page, {
    ...attempt,
    current: { ...attempt.current, remainingMillis },
  });
  const downloads = { count: 0 };
  await page.route("https://images.test/**", (route) => {
    downloads.count += 1;
    return route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="green"/></svg>',
    });
  });
  await page.goto("/lessons/2/1");
  return { state, downloads };
};

test("사진을 크게 봐도 남은 시간이 보이고, 닫으면 고른 답이 그대로 있다", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { downloads } = await openPhotoQuestion(page);
  await page.getByRole("button", { name: "엽록체" }).click();

  const zoom = page.getByRole("dialog", { name: "문제 사진 크게 보기" });
  const big = zoom.getByRole("img", { name: "문제 사진" });
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => zoom.getByRole("button", { name: "닫기" }).click(),
    () => big.click(),
    // 뒤로 가면 나갈지 묻지 않고 사진만 닫는다.
    () => page.goBack(),
  ]) {
    await page.getByRole("button", { name: "문제 사진 크게 보기" }).click();
    await expect(big).toBeInViewport({ ratio: 1 });
    await expect(zoom.getByRole("timer")).toBeInViewport({ ratio: 1 });
    await close();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "엽록체" })).toHaveAttribute("aria-pressed", "true");
  }
  // 사진 주소는 시간이 지나면 열리지 않는다. 크게 볼 때 새로 받지 않는다.
  expect(downloads.count).toBe(1);

  await page.getByRole("button", { name: "문제 사진 크게 보기" }).click();
  await expect(big).toBeInViewport({ ratio: 1 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: testInfo.outputPath("evidence-1-사진-크게-보기.png") });
});

test("사진을 크게 보는 동안 시간이 끝나면 사진이 닫히고 다음 단계로 넘어간다", async ({ page }) => {
  const { state } = await openPhotoQuestion(page, 2500);
  await page.getByRole("button", { name: "문제 사진 크게 보기" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  state.current = {
    phase: "READY",
    total: 2,
    nextIndex: 1,
    nextTimeLimitSec: 30,
    last: { questionIndex: 0, byTimeout: true },
  };
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "시작" })).toBeEnabled();
  await page.getByRole("button", { name: "시작" }).click({ trial: true });
});

test("공개 전에는 정답이라는 말도 포인트도 보이지 않는다", async ({ page }) => {
  const last = { questionIndex: 0, byTimeout: false, selectedOptionId: 102 };
  const { state } = await mockAttempt(page, { phase: "READY", total: 2, nextIndex: 1, last });
  await page.goto("/lessons/2/1");
  await expect(page.getByText("제출했어요")).toBeVisible();
  await expect(page.getByText(/정답이에요|오답이에요|\+10P/)).toHaveCount(0);

  state.current = { phase: "DONE", total: 2, nextIndex: 2, last };
  await page.reload();
  await expect(page.getByRole("heading", { name: "이 차시를 다 풀었어요" })).toBeVisible();
  await expect(page.getByText(/정답이에요|오답이에요|\+10P/)).toHaveCount(0);

  // 공개된 뒤에도 포인트는 주지 않는다.
  state.current = { phase: "DONE", total: 2, nextIndex: 2, correctCount: 2, last: { ...last, result: "RIGHT" } };
  await page.reload();
  await expect(page.getByText("정답이에요")).toBeVisible();
  await expect(page.getByText(/\+10P/)).toHaveCount(0);
});

test("제출 결과가 몇 번 문제의 것인지 결과 맨 위에 적는다", async ({ page }, testInfo) => {
  const last = { questionIndex: 0, byTimeout: false, selectedOptionId: 103 };
  const { state } = await mockAttempt(page, { phase: "READY", total: 2, nextIndex: 1, last });
  await page.goto("/lessons/2/1");

  // 시트 제목은 다음에 풀 문제이고, 결과는 방금 낸 문제의 것이다.
  await expect(page.getByRole("heading", { level: 1, name: "2번 문제" })).toBeVisible();
  const headline = page.getByText("제출했어요", { exact: true });
  await expect(headline.locator("xpath=preceding-sibling::*")).toHaveText(["1번 문제"]);
  await page.screenshot({ path: testInfo.outputPath("evidence-01-제출-결과의-문제-번호.png") });

  for (const [result, text] of [
    ["RIGHT", "정답이에요"],
    ["WRONG", "오답이에요"],
    ["NONE", "시간이 끝났어요"],
  ]) {
    state.current = { phase: "READY", total: 2, nextIndex: 1, last: { ...last, result } };
    await page.reload();
    await expect(
      page.getByText(text, { exact: true }).locator("xpath=preceding-sibling::*"),
    ).toHaveText(["1번 문제"]);
  }

  // 다 푼 화면에는 마지막 문제의 번호가 나온다.
  state.current = { phase: "DONE", total: 2, nextIndex: 2, last: { ...last, questionIndex: 1 } };
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "이 차시를 다 풀었어요" })).toBeVisible();
  await expect(headline.locator("xpath=preceding-sibling::*")).toHaveText(["2번 문제"]);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-다-푼-화면의-문제-번호.png") });
});

test("풀이 화면은 두 손가락으로 확대할 수 있고 다른 학생 화면은 그대로다", async ({ page }) => {
  await mockAttempt(page, { phase: "READY", total: 2, nextIndex: 0, nextTimeLimitSec: 30 });
  const viewport = page.locator('meta[name="viewport"]');

  await page.goto("/login");
  await expect(viewport).toHaveAttribute("content", /maximum-scale=1/);
  await page.goto("/lessons/2/1");
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
  await expect(viewport).toHaveCount(1);
  await expect(viewport).toHaveAttribute("content", "width=device-width, initial-scale=1");
});

test("문제 풀기를 눌러 들어가면 확대 제한이 풀리고 나가면 다시 붙는다", async ({ page }) => {
  const viewport = page.locator('meta[name="viewport"]');
  await openLessonApp(page, async () => {
    await expect(viewport).toHaveAttribute("content", /maximum-scale=1/);
  });
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
  await expect(viewport).toHaveCount(1);
  await expect(viewport).toHaveAttribute("content", "width=device-width, initial-scale=1");

  await page.getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
  await expect(viewport).toHaveCount(1);
  await expect(viewport).toHaveAttribute("content", /maximum-scale=1/);
});

/** 6차시가 열린 반. 응시 상태를 따라 리포트의 phase가 바뀐다. 제출하면 다 푼 것이 된다. */
const openLessonApp = async (page: Page, onHome = async () => {}) => {
  const phase = { current: "READY" };
  await mockSupabaseAuth(page);
  await mockApi(page, {
    "/api/v1/student-profiles/me": { profile: { name: "김하늘", mustChangePassword: false } },
    "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], openLessonNumber: 6 }],
    "/api/v1/classrooms/2/lessons": [{ lessonNumber: 6, title: "식물의 호흡", status: "OPEN" }],
  });
  const reply = (route: Route, body: unknown) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/api/v1/classrooms/2/report", (route) =>
    reply(route, {
      ...REPORT,
      openLesson: { lessonNumber: 6, title: "식물의 호흡", questionCount: 1, phase: phase.current, nextIndex: 0 },
    }),
  );
  await page.route("**/api/v1/classrooms/2/lessons/6/attempt**", (route) =>
    reply(
      route,
      phase.current === "READY"
        ? { phase: "READY", total: 1, nextIndex: 0, nextTimeLimitSec: 30 }
        : phase.current === "IN_QUESTION"
          ? { ...inQuestion(), total: 1 }
          : { phase: "DONE", total: 1, nextIndex: 1, last: { questionIndex: 0, byTimeout: false } },
    ),
  );
  await page.route("**/attempt/questions/0/*", (route) => {
    const path = route.request().url();
    if (path.endsWith("/start")) phase.current = "IN_QUESTION";
    if (path.endsWith("/submit")) phase.current = "DONE";
    // 서버는 시작과 제출에도 응시 상태 전체를 돌려준다. 위의 응시 상태 응답을 그대로 쓴다.
    return route.fallback();
  });
  await signInCookie(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
  await onHome();
  await page.getByRole("button", { name: "문제 풀기" }).click();
  await expect(page).toHaveURL("/lessons/2/6");
};

test("다 풀고 돌아오면 반 화면과 홈에 문제 풀기가 남지 않는다", async ({ page }) => {
  const reads = { report: 0, "classroom-memberships": 0 };
  page.on("request", (request) => {
    const name = request.url().split("/").pop()!;
    if (name in reads) reads[name as keyof typeof reads] += 1;
  });
  await openLessonApp(page);
  const before = { ...reads };
  await page.getByRole("button", { name: "시작" }).click();
  await page.getByRole("button", { name: "엽록체" }).click();
  // 푸는 동안에는 다시 읽지 않고, 다 풀었을 때 한 번만 읽는다.
  expect(reads).toEqual(before);
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.getByRole("heading", { name: "이 차시를 다 풀었어요" })).toBeVisible();
  const once = { report: before.report + 1, "classroom-memberships": before["classroom-memberships"] + 1 };
  await expect.poll(() => reads).toEqual(once);
  await page.getByRole("button", { name: "반으로 돌아가기" }).click();

  await expect(page).toHaveURL("/classrooms/2");
  // 반 화면은 다 푼 차시의 열린 문제 카드를 감춘다.
  await expect(page.getByRole("heading", { name: "지금 열린 문제" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /문제 풀기|이어서 풀기/ })).toHaveCount(0);

  await page.getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("다 풀었어요.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /문제 풀기|이어서 풀기/ })).toHaveCount(0);
  expect(reads).toEqual(once);
});

const leaveDialog = (page: Page) => page.getByRole("dialog", { name: "문제를 풀다가 나갈까요?" });

test("푸는 중에 뒤로 가면 머물러 묻고, 나가면 이어서 풀기로 바뀐다", async ({ page }, testInfo) => {
  await openLessonApp(page);
  await page.getByRole("button", { name: "시작" }).click();
  const option = page.getByRole("button", { name: "엽록체" });
  await option.click();

  await page.goBack();
  await expect(leaveDialog(page)).toBeVisible();
  await expect(page).toHaveURL("/lessons/2/6");
  await page.screenshot({
    path: testInfo.outputPath("evidence-1-뒤로-가기-확인.png"),
    animations: "disabled",
  });
  await leaveDialog(page).getByRole("button", { name: "계속 풀기" }).click();
  await expect(leaveDialog(page)).toHaveCount(0);
  await expect(option).toHaveAttribute("aria-pressed", "true");

  // 창이 떠 있을 때 뒤로 가면 창만 닫힌다. 몇 번을 해도 나가지 않는다.
  for (const asking of [true, false, true]) {
    await page.goBack();
    await expect(leaveDialog(page)).toHaveCount(asking ? 1 : 0);
    await expect(page).toHaveURL("/lessons/2/6");
  }

  await leaveDialog(page).getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
  await expect(page.getByRole("button", { name: "이어서 풀기" })).toBeVisible();
  // 나간 뒤의 뒤로 가기는 풀이 화면으로 돌아오지 않는다.
  await page.goBack();
  await expect(page).toHaveURL("/");

  // 돌아오면 창은 닫혀 있고, 다시 뒤로 가도 묻는다.
  await page.getByRole("button", { name: "이어서 풀기" }).click();
  await expect(page.getByRole("button", { name: "제출" })).toBeVisible();
  await expect(leaveDialog(page)).toHaveCount(0);
  await page.goBack();
  await expect(leaveDialog(page)).toBeVisible();
});

test("새로고침한 뒤에도 뒤로 가면 묻고, 나가면 한 번에 나간다", async ({ page }) => {
  await openLessonApp(page);
  await page.getByRole("button", { name: "시작" }).click();
  await expect(page.getByRole("button", { name: "제출" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "제출" })).toBeVisible();

  await page.goBack();
  await expect(leaveDialog(page)).toBeVisible();
  // 빠르게 두 번 눌러도 반 화면을 지나쳐 더 뒤로 가지 않는다.
  await leaveDialog(page)
    .getByRole("button", { name: "나가기" })
    .evaluate((button: HTMLElement) => {
      button.click();
      button.click();
    });
  await expect(page).toHaveURL("/classrooms/2");
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("시작하기 전과 다 푼 뒤에는 뒤로 가기 한 번으로 묻지 않고 나간다", async ({ page }) => {
  await openLessonApp(page);
  await expect(page.getByRole("button", { name: "시작" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");

  await page.getByRole("button", { name: "문제 풀기" }).click();
  await page.getByRole("button", { name: "시작" }).click();
  await page.getByRole("button", { name: "엽록체" }).click();
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.getByRole("heading", { name: "이 차시를 다 풀었어요" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

/** 다음 시작·제출 요청 하나를 붙들어 둔다. 돌려받은 함수를 부르면 서버가 처리하고 응답한다. */
const holdRequest = async (page: Page, action: "start" | "submit") => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/attempt/questions/0/${action}`, async (route) => {
    await held;
    await route.fallback();
  });
  return () => release();
};

/** 리포트를 다 읽은 횟수를 센다. 나가면서 읽은 옛 상태가 먼저 도착한 뒤에 요청을 끝내려고 쓴다. */
const countReports = (page: Page) => {
  const reads = { report: 0 };
  page.on("requestfinished", (request) => {
    if (request.url().endsWith("/classrooms/2/report")) reads.report += 1;
  });
  return reads;
};

test("제출이 끝나기 전에 나가도 끝난 뒤에는 다 풀었다고 보인다", async ({ page }) => {
  await openLessonApp(page);
  await page.getByRole("button", { name: "시작" }).click();
  await page.getByRole("button", { name: "엽록체" }).click();
  const release = await holdRequest(page, "submit");
  const reads = countReports(page);
  await page.getByRole("button", { name: "제출" }).click();
  await expect(page.getByRole("button", { name: "내는 중…" })).toBeVisible();
  await page.getByRole("button", { name: "나가기" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "나가기" }).click();

  await expect(page).toHaveURL("/classrooms/2");
  await expect.poll(() => reads.report).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "이어서 풀기" })).toBeVisible();
  release();
  await expect(page.getByRole("heading", { name: "지금 열린 문제" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /문제 풀기|이어서 풀기/ })).toHaveCount(0);

  await page.getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("다 풀었어요.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /문제 풀기|이어서 풀기/ })).toHaveCount(0);
});

test("시작이 끝나기 전에 뒤로 가도 끝난 뒤에는 이어서 풀기로 바뀐다", async ({ page }) => {
  await openLessonApp(page);
  const release = await holdRequest(page, "start");
  const reads = countReports(page);
  await page.getByRole("button", { name: "시작" }).click();
  await expect(page.getByRole("button", { name: "여는 중…" })).toBeVisible();
  await page.goBack();

  await expect(page).toHaveURL("/");
  await expect.poll(() => reads.report).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: "문제 풀기" })).toBeVisible();
  release();
  await expect(page.getByRole("button", { name: "이어서 풀기" })).toBeVisible();
});

test("답을 고르지 않은 채 시간이 끝나도 새로고침 없이 넘어간다", async ({ page }) => {
  const { state } = await mockAttempt(page, {
    phase: "IN_QUESTION",
    total: 2,
    nextIndex: 0,
    current: { questionIndex: 0, question: QUESTION, remainingMillis: 1000 },
  });

  await page.goto("/lessons/2/1");
  // 서버는 마감 뒤 유예 시간이 지나야 확정한다. 0초 직후에 다시 읽으면 아직 푸는 중이다.
  await expect(page.getByText("0초", { exact: true })).toBeVisible();
  await page.waitForResponse((response) => response.url().endsWith("/attempt"));
  await expect(page.getByText(QUESTION.content)).toBeVisible();

  state.current = {
    phase: "READY",
    total: 2,
    nextIndex: 1,
    nextTimeLimitSec: 30,
    last: { questionIndex: 0, byTimeout: true },
  };

  await expect(page.getByRole("heading", { name: "2번 문제" })).toBeVisible();
  // 확정된 뒤에는 더 묻지 않는다.
  let extra = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/attempt")) extra += 1;
  });
  await page.waitForTimeout(2500);
  expect(extra).toBe(0);
});

test("시간이 끝난 뒤 응답이 느려도 요청을 겹쳐 보내지 않는다", async ({ page }) => {
  await mockAttempt(page, {
    phase: "IN_QUESTION",
    total: 2,
    nextIndex: 0,
    current: { questionIndex: 0, question: QUESTION, remainingMillis: 1000 },
  });
  await page.goto("/lessons/2/1");
  await expect(page.getByText(QUESTION.content)).toBeVisible();

  let sent = 0;
  await page.route("**/attempt", async (route) => {
    sent += 1;
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ phase: "READY", total: 2, nextIndex: 1, nextTimeLimitSec: 30 }),
    });
  });

  await expect(page.getByRole("heading", { name: "2번 문제" })).toBeVisible({ timeout: 10_000 });
  expect(sent).toBe(1);
});
