// 교사는 이메일로 계정을 만들고 가입 신청을 보낸 뒤, 관리자가 승인하면 교사 화면에 들어온다.
// 로그인 직후 갈 곳은 토큰의 app_metadata.role로 갈린다.

import { expect, test, type Page } from "@playwright/test";

import { SCHOOL_STUBS, pickSchool, mockApi, mockSupabaseAuth, teacherStubs } from "./fixtures";

const APPLICATION = {
  id: 7,
  email: "new@example.com",
  schoolId: 1,
  schoolName: "다원중학교",
  name: "새 선생님",
  status: "PENDING",
  rejectReason: null,
  emailVerifiedAt: null,
  reviewedAt: null,
  createdAt: "2026-11-28T09:00:00+09:00",
};

/** 내 신청 응답을 테스트 중에 바꿀 수 있게 따로 잡는다(뒤에 건 route가 먼저 잡는다). */
const mockMyApplication = async (page: Page, current: () => unknown) => {
  await page.route("**/api/v1/teacher-applications/me", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(route.request().method() === "PUT" ? {} : { application: current() }),
    }),
  );
};

const signIn = async (page: Page) => {
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("new@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
};

test("계정을 만들고 학교와 이름을 보내면 승인을 기다린다", async ({ page }) => {
  const auth = await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);
  let application: unknown = null;
  await mockMyApplication(page, () => application);

  await page.goto("/teacher/login");
  await page.getByRole("link", { name: "교사 계정 만들기" }).click();
  await expect(page).toHaveURL("/teacher/signup");

  await page.getByLabel("이메일").fill("new@example.com");
  await page.getByLabel("비밀번호", { exact: true }).fill("test1234");
  await page.getByLabel("비밀번호 확인").fill("test9999");
  await page.getByRole("button", { name: "계정 만들기" }).click();
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();

  await page.getByLabel("비밀번호 확인").fill("test1234");
  await page.getByRole("button", { name: "계정 만들기" }).click();
  await expect(page).toHaveURL("/teacher/apply");
  expect(auth.some((request) => request.url.includes("/signup"))).toBe(true);

  const put = page.waitForRequest(
    (request) =>
      request.method() === "PUT" && request.url().endsWith("/api/v1/teacher-applications/me"),
  );
  await pickSchool(page);
  await page.getByLabel("이름").fill("새 선생님");
  application = APPLICATION;
  await page.getByRole("button", { name: "신청하기" }).click();

  expect((await put).postDataJSON()).toEqual({ schoolId: 1, name: "새 선생님" });
  await expect(page.getByRole("heading", { name: "승인을 기다리고 있어요" })).toBeVisible();
  await expect(page.getByText("새 선생님")).toBeVisible();
});

test("학생 도메인 주소로는 교사 계정을 만들 수 없다", async ({ page }) => {
  const authRequests = await mockSupabaseAuth(page);
  await page.goto("/teacher/signup");
  await page.getByLabel("이메일").fill(" Kim_01@Students.Roma-Frihet.App ");
  await page.getByLabel("비밀번호", { exact: true }).fill("test1234");
  await page.getByLabel("비밀번호 확인").fill("test1234");
  await page.getByRole("button", { name: "계정 만들기" }).click();
  await expect(page.getByText("학생 계정으로는 교사 신청을 할 수 없어요.")).toBeVisible();
  await expect(page).toHaveURL("/teacher/signup");
  expect(authRequests).toHaveLength(0);
});

test("기다리다 승인되면 세션을 새로 받고 교사 화면으로 간다", async ({ page }) => {
  let approved = false;
  const auth = await mockSupabaseAuth(page, () => (approved ? "teacher" : undefined));
  await mockApi(page, teacherStubs());
  await mockMyApplication(page, () => ({ ...APPLICATION, status: approved ? "APPROVED" : "PENDING" }));

  await signIn(page);
  await expect(page).toHaveURL("/teacher/apply");
  await expect(page.getByRole("heading", { name: "승인을 기다리고 있어요" })).toBeVisible();

  approved = true;
  await page.getByRole("button", { name: "승인됐는지 확인하기" }).click();

  await expect(page).toHaveURL("/teacher");
  expect(auth.some((request) => request.url.includes("grant_type=refresh_token"))).toBe(true);
});

test("아직 대기 중이면 확인한 시각과 함께 승인 전이라고 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {});
  await mockMyApplication(page, () => APPLICATION);

  await signIn(page);
  await page.getByRole("button", { name: "승인됐는지 확인하기" }).click();
  await expect(page.getByRole("status").filter({ hasText: "아직 승인 전이에요" })).toBeVisible();
  await expect(page).toHaveURL("/teacher/apply");
});

test("다른 계정으로 로그인한 채 계정을 만들러 오면 로그아웃된다고 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page, "admin");
  await mockApi(page, { "/api/v1/admin/teacher-applications": { content: [], pageInfo: {} } });
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("admin@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL("/admin");

  await page.goto("/teacher/signup");
  await expect(page.getByText("지금 admin@example.com으로 로그인돼 있어요")).toBeVisible();
});

test("반려되면 사유를 보여 주고 다시 신청할 수 있다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);
  await mockMyApplication(page, () => ({
    ...APPLICATION,
    status: "REJECTED",
    rejectReason: "학교 이메일로 다시 신청해 주세요.",
  }));

  await signIn(page);
  await expect(page.getByRole("heading", { name: "신청이 반려됐어요" })).toBeVisible();
  await expect(page.getByText("학교 이메일로 다시 신청해 주세요.")).toBeVisible();
  // 지난 신청 내용이 채워져 있어 바로 다시 보낼 수 있다.
  await expect(page.getByLabel("이름")).toHaveValue("새 선생님");
  await expect(page.getByRole("button", { name: "다시 신청하기" })).toBeEnabled();
});

test("권한이 해제된 계정은 다시 신청할 수 없다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {});
  await mockMyApplication(page, () => ({ ...APPLICATION, status: "REVOKED" }));

  await signIn(page);
  await expect(page.getByRole("heading", { name: "교사 권한이 해제됐어요" })).toBeVisible();
  await expect(page.getByRole("button", { name: /신청/ })).toHaveCount(0);
});

test("역할이 없는 계정은 교사 화면에 들어오면 가입 신청으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {});
  await mockMyApplication(page, () => null);

  await signIn(page);
  await expect(page).toHaveURL("/teacher/apply");
  await page.goto("/teacher");
  await expect(page).toHaveURL("/teacher/apply");
});
