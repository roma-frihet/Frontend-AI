import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  MULTI_YEAR_MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  STUDENT_PROFILE,
  fillSignupAccount,
  mockApi,
  mockSupabaseAuth,
  pickSchool,
  signInCookie,
} from "./fixtures";

// 칠판의 QR을 찍으면 /join#코드 로 들어온다.

test.use({ viewport: { width: 390, height: 844 } });

const JOIN_POST = "POST /api/v1/classroom-memberships";

const setup = async (page: Page, extra: Record<string, unknown> = {}) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": STUDENT_PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
    "/api/v1/classrooms/2/report/wrong-questions": [],
    "/api/v1/classrooms/2/lessons": [],
    [JOIN_POST]: MEMBERSHIPS[0],
    ...extra,
  });
  const joins: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/classroom-memberships")) {
      joins.push(request.postDataJSON());
    }
  });
  return joins;
};

const failJoin = (page: Page, status: number, code: string) =>
  page.route("**/api/v1/classroom-memberships", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status, json: { status, title: "Error", detail: "서버 문장", code } })
      : route.fallback(),
  );

const name = STUDENT_PROFILE.profile.name;
/** 숨은 화면에도 같은 칸이 남아 있어 보이는 칸만 고른다. */
const logIn = async (page: Page, loginId = "kim_01") => {
  await page.locator("#login-id:visible").fill(loginId);
  await page.locator("#password:visible").fill("test1234");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
};
const pickOption = async (
  page: Page,
  id: string,
  label: string,
) => {
  await page.locator(`#${id}`).click();
  await page.getByRole("option", { name: label, exact: true }).click();
};
const pickNumbers = async (page: Page) => {
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
};
const joinButton = (page: Page) => page.getByRole("button", { name: "참여하기", exact: true });

test("로그인한 학생은 이름을 확인하고 한 번 눌러 참여하고, 코드는 주소에 남지 않는다", async ({
  page,
}, testInfo) => {
  const joins = await setup(page);
  await signInCookie(page);
  await page.goto("/join#KJW76K");

  await expect(page.getByText(`${name} 학생으로 참여할까요?`)).toBeVisible();
  await expect(page.getByText("수업 코드 KJW76K")).toBeAttached();
  await expect(page).toHaveURL("/join");
  await page.screenshot({ path: testInfo.outputPath("evidence-1-QR-참여.png") });
  // 저절로 참여하지 않는다.
  expect(joins).toEqual([]);

  await joinButton(page).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("'KJW76K' 수업에 참여했어요!")).toBeVisible();
  expect(joins).toEqual([{ joinCode: "KJW76K" }]);

  // 참여한 뒤에는 이 화면을 다시 열어도 코드가 없다.
  await page.goto("/join");
  await expect(page.getByText(/수업 코드를 읽지 못했어요/)).toBeVisible();
});

test("로그인하지 않았으면 로그인한 뒤 채워진 코드로 돌아온다", async ({ page }) => {
  const joins = await setup(page);
  await page.goto("/join#KJW76K");
  await expect(page).toHaveURL("/login");

  await logIn(page);

  await expect(page).toHaveURL("/join");
  await joinButton(page).click();
  await expect(page).toHaveURL("/");
  expect(joins).toEqual([{ joinCode: "KJW76K" }]);
});

test("가입을 마친 뒤에도 채워진 코드로 돌아온다", async ({ page }) => {
  await setup(page, { "POST /api/v1/student-profiles": {} });
  await page.goto("/join#KJW76K");
  await expect(page).toHaveURL("/login");
  await page.getByRole("link", { name: "회원가입" }).click();
  await expect(page).toHaveURL("/signup");
  await expect(page.locator("#password-again:visible")).toBeVisible();

  await fillSignupAccount(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickNumbers(page);
  await page.getByLabel("이름").fill("김하늘");
  await page.getByRole("button", { name: "가입하기" }).click();

  await expect(page).toHaveURL("/join");
  await expect(page.getByText("수업 코드 KJW76K")).toBeAttached();
});

test("내가 아니면 다른 학생으로 로그인해 같은 코드로 이어 간다", async ({ page }) => {
  const joins = await setup(page);
  await page.goto("/login");
  await logIn(page);
  await expect(page).toHaveURL("/");

  await page.goto("/join#KJW76K");
  await page.getByRole("button", { name: "내가 아니에요" }).click();
  await expect(page).toHaveURL("/login");
  await logIn(page, "lee_02");
  await expect(page).toHaveURL("/join");
  await expect(page.getByText("수업 코드 KJW76K")).toBeAttached();
  expect(joins).toEqual([]);
});

test("로그아웃하면 다음 학생에게 앞 학생이 찍은 코드가 남지 않는다", async ({ page }) => {
  await setup(page);
  await page.goto("/login");
  await logIn(page);
  await expect(page).toHaveURL("/");
  await page.goto("/join#KJW76K");
  await expect(joinButton(page)).toBeVisible();

  await page.goto("/mypage");
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
  await logIn(page, "lee_02");
  await expect(page).toHaveURL("/");
});

for (const [label, code, message] of [
  ["시간이 지난", "CL005", "시간이 지난 코드예요. 선생님께 새 코드를 받아 주세요."],
  ["새로 발급해 없어진", "CL002", "지금은 쓸 수 없는 코드예요. 선생님께 새 코드를 받아 주세요."],
] as const) {
  test(`${label} 코드면 새 코드를 받으라고 알려 준다`, async ({ page }, testInfo) => {
    await setup(page);
    await failJoin(page, 400, code);
    await signInCookie(page);
    await page.goto("/join#KJW76K");
    await joinButton(page).click();

    await expect(page.getByText(message)).toBeVisible();
    await expect(joinButton(page)).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("evidence-1-지난-코드.png") });
    await page.getByRole("button", { name: "홈으로 가기" }).click();
    await expect(page).toHaveURL("/");
  });
}

test("이미 참여한 수업이면 그 반으로 갈 수 있다", async ({ page }) => {
  await setup(page);
  await failJoin(page, 409, "CL003");
  await signInCookie(page);
  await page.goto("/join#KJW76K");
  await joinButton(page).click();

  await expect(page.getByText("이미 참여한 수업이에요.")).toBeVisible();
  await page.getByRole("button", { name: "수업 보러 가기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
});

test("이미 참여한 수업인데 반이 여럿이면 수업 목록으로 간다", async ({ page }) => {
  await setup(page, { "/api/v1/classroom-memberships": MULTI_YEAR_MEMBERSHIPS });
  await failJoin(page, 409, "CL003");
  await signInCookie(page);
  await page.goto("/join#KJW76K");
  await joinButton(page).click();
  await page.getByRole("button", { name: "수업 보러 가기" }).click();
  await expect(page).toHaveURL("/classrooms");
});

test("내 정보를 못 받으면 다시 시도할 수 있다", async ({ page }) => {
  await setup(page);
  let broken = true;
  await page.route("**/api/v1/student-profiles/me", (route) =>
    broken ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
  );
  await signInCookie(page);
  await page.goto("/join#KJW76K");
  await expect(page.getByText(/내 정보를 불러오지 못했어요/)).toBeVisible();
  broken = false;
  await page.getByRole("button", { name: "다시 시도" }).click();
  await expect(joinButton(page)).toBeVisible();
});
