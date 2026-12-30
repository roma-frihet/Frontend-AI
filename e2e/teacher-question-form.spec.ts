// 문제 추가·수정 폼. 저장에 실패하거나 보기를 지웠을 때 선생님이 적은 것이 조용히 바뀌지 않아야 한다.

import { expect, test, type Page } from "@playwright/test";

import { TEACHER_QUESTIONS, mockApi, mockSupabaseAuth, signInAsTeacher, teacherStubs } from "./fixtures";

type Saved = { options: { content: string; isCorrect: boolean }[] };

/** 새 문제를 넣을 수 있는 2차시를 연다. */
const openNewQuestion = async (page: Page) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs());
  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");
  await page.getByRole("button", { name: /2차시/ }).click();
};

/** 새 문제 저장 요청을 모은다. 앞의 failures번은 500으로 실패한다. */
const watchSaves = async (page: Page, failures = 0) => {
  const saves: Saved[] = [];
  await page.route("**/api/v1/teacher/courses/2/lessons/2/questions", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    saves.push(route.request().postDataJSON());
    const failed = saves.length <= failures;
    return route.fulfill({
      status: failed ? 500 : 200,
      contentType: "application/json",
      body: JSON.stringify(
        failed
          ? { status: 500, title: "ERROR", detail: "문제를 저장하지 못했어요.", code: "TEST" }
          : TEACHER_QUESTIONS[0],
      ),
    });
  });
  return saves;
};

const chooseShortAnswer = async (page: Page) => {
  await page.getByLabel("문제 유형").click();
  await page.getByRole("option", { name: "주관식" }).click();
};

const fillThreeOptions = async (page: Page) => {
  await page.getByLabel("문제", { exact: true }).fill("광합성이 일어나는 곳은?");
  await page.getByRole("button", { name: "보기 추가" }).click();
  for (const [index, text] of ["핵", "엽록체", "세포벽"].entries()) {
    await page.getByLabel(`보기 ${index + 1}`, { exact: true }).fill(text);
  }
};

const add = (page: Page) => page.getByRole("button", { name: "문제 추가" });

test("문제 추가에 실패하면 입력한 내용이 남고 다시 눌러 저장할 수 있다", async ({ page }, testInfo) => {
  await openNewQuestion(page);
  const saves = await watchSaves(page, 1);
  await fillThreeOptions(page);
  await page.getByLabel("2번을 정답으로").check();
  await page.getByLabel("해설 (선택)").fill("엽록체에서 일어나요.");
  await add(page).click();

  // 버튼이 있는 폼 안에서 이유를 알려 준다.
  const form = page.locator("form").filter({ has: add(page) });
  await expect(form.getByRole("alert")).toHaveText("문제를 저장하지 못했어요.");
  await expect(page.getByLabel("문제", { exact: true })).toHaveValue("광합성이 일어나는 곳은?");
  await expect(page.getByLabel("보기 2", { exact: true })).toHaveValue("엽록체");
  await expect(page.getByLabel("2번을 정답으로")).toBeChecked();
  await expect(page.getByLabel("해설 (선택)")).toHaveValue("엽록체에서 일어나요.");
  await form.screenshot({ path: testInfo.outputPath("evidence-1-저장-실패.png") });

  await add(page).click();
  await expect(page.getByLabel("문제", { exact: true })).toHaveValue("");
  await expect(form.getByRole("alert")).toHaveCount(0);
  expect(saves).toHaveLength(2);
  expect(saves[1]).toEqual(saves[0]);
});

test("저장하는 동안에는 입력을 잠가 새로 적은 것이 사라지지 않게 한다", async ({ page }) => {
  await openNewQuestion(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/teacher/courses/2/lessons/2/questions", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await held;
    return route.fulfill({ json: TEACHER_QUESTIONS[0] });
  });
  await fillThreeOptions(page);
  await add(page).click();

  const content = page.getByLabel("문제", { exact: true });
  await expect(content).toBeDisabled();
  await expect(page.getByLabel("문제 유형")).toBeDisabled();
  release();
  await expect(content).toBeEnabled();
  await expect(content).toHaveValue("");
});

test("문제 수정에 실패해도 고친 내용이 남는다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs());
  await page.route("**/api/v1/teacher/questions/102", (route) => route.fulfill({ status: 500 }));
  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");
  await page.getByRole("button", { name: "1번 문제 수정" }).click();
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "수정 저장" }) });
  await form.getByLabel("보기 2", { exact: true }).fill("세포막");
  await form.getByRole("button", { name: "수정 저장" }).click();

  await expect(page.locator("main").getByRole("alert")).toBeVisible();
  await expect(form.getByLabel("보기 2", { exact: true })).toHaveValue("세포막");
});

test("정답인 보기를 지우면 정답을 다시 고르기 전에는 저장할 수 없다", async ({ page }, testInfo) => {
  await openNewQuestion(page);
  const saves = await watchSaves(page);
  await fillThreeOptions(page);
  await page.getByLabel("2번을 정답으로").check();
  await page.getByRole("button", { name: "보기 2 삭제" }).click();

  const notice = page.getByText("정답이던 보기를 지웠어요. 정답을 다시 골라 주세요.");
  await expect(notice).toBeVisible();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(add(page)).toBeDisabled();
  await page
    .locator("form")
    .filter({ has: add(page) })
    .screenshot({ path: testInfo.outputPath("evidence-1-정답-다시-고르기.png") });

  await page.getByLabel("2번을 정답으로").check();
  await expect(notice).toHaveCount(0);
  await add(page).click();
  await expect.poll(() => saves.length).toBe(1);
  expect(saves[0].options).toEqual([
    { content: "핵", isCorrect: false },
    { content: "세포벽", isCorrect: true },
  ]);
});

for (const { removed, left } of [
  { removed: 1, left: [["엽록체", true], ["세포벽", false]] },
  { removed: 3, left: [["핵", false], ["엽록체", true]] },
] as const) {
  test(`정답이 아닌 ${removed}번 보기를 지우면 원래 정답이 유지된다`, async ({ page }) => {
    await openNewQuestion(page);
    const saves = await watchSaves(page);
    await fillThreeOptions(page);
    await page.getByLabel("2번을 정답으로").check();
    await page.getByRole("button", { name: `보기 ${removed} 삭제` }).click();
    await add(page).click();

    await expect.poll(() => saves.length).toBe(1);
    expect(saves[0].options).toEqual(
      left.map(([content, isCorrect]) => ({ content, isCorrect })),
    );
  });
}

test("쉼표가 든 주관식 정답을 하나로 저장하고 답을 여러 개 넣을 수 있다", async ({ page }, testInfo) => {
  await openNewQuestion(page);
  const saves = await watchSaves(page);
  await chooseShortAnswer(page);
  await page.getByLabel("문제", { exact: true }).fill("1kg은 몇 g인가요?");
  await page.getByLabel("정답 1", { exact: true }).fill("1,000");
  await page.getByRole("button", { name: "다른 답 추가" }).click();
  await page.getByLabel("정답 2", { exact: true }).fill("1000");
  await expect(page.getByText("2개 답을 모두 정답으로 인정해요.")).toBeVisible();
  await page
    .locator("form")
    .filter({ has: add(page) })
    .screenshot({ path: testInfo.outputPath("evidence-1-답마다-한-칸.png") });
  await add(page).click();

  await expect.poll(() => saves.length).toBe(1);
  expect(saves[0].options).toEqual([
    { content: "1,000", isCorrect: true },
    { content: "1000", isCorrect: true },
  ]);
});

test("쉼표가 든 정답을 다시 열어 저장해도 쪼개지지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/courses/2/lessons/1/questions": [
        {
          ...TEACHER_QUESTIONS[0],
          type: "SHORT_ANSWER",
          options: [
            { id: 102, displayOrder: 0, content: "1,000", isCorrect: true },
            { id: 103, displayOrder: 1, content: "천", isCorrect: true },
          ],
        },
      ],
      "/api/v1/teacher/questions/102": TEACHER_QUESTIONS[0],
    }),
  );
  await signInAsTeacher(page);
  await page.goto("/teacher/prepare");
  await page.getByRole("button", { name: "1번 문제 수정" }).click();
  await expect(page.getByLabel("정답 1", { exact: true })).toHaveValue("1,000");

  const [request] = await Promise.all([
    page.waitForRequest((item) => item.method() === "PUT"),
    page.getByRole("button", { name: "수정 저장" }).click(),
  ]);
  expect((request.postDataJSON() as Saved).options).toEqual([
    { content: "1,000", isCorrect: true },
    { content: "천", isCorrect: true },
  ]);
});
