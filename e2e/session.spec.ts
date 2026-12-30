// 화면을 켜 둔 동안 로그인이 끝나거나, 서버가 로그인을 인정하지 않거나, 연결이 끊겨 확인하지 못할 때.

import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  REPORT,
  STUDENT_PROFILE,
  TEACHER_CLASSROOMS,
  TEACHER_LESSONS,
  TEACHER_MYPAGE,
  fakeAccessToken,
  mockApi,
  mockSupabaseAuth,
  signInCookie,
  type TestRole,
} from "./fixtures";

const ATTEMPT = "/api/v1/classrooms/2/lessons/1/attempt";
const SOLVING = {
  phase: "IN_QUESTION",
  total: 1,
  nextIndex: 0,
  current: {
    questionIndex: 0,
    remainingMillis: 30_000,
    draftOptionId: null,
    draftText: null,
    question: {
      id: 102,
      type: "MULTIPLE_CHOICE",
      content: "광합성이 일어나는 곳은?",
      imageUrl: null,
      timeLimitSec: 30,
      options: [
        { id: 102, displayOrder: 0, content: "엽록체", imageUrl: null },
        { id: 103, displayOrder: 1, content: "미토콘드리아", imageUrl: null },
      ],
    },
  },
};
const STUDENT = {
  "/api/v1/student-profiles/me": STUDENT_PROFILE,
  "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], openLessonNumber: 1 }],
  "/api/v1/classrooms/2/report": REPORT,
  [ATTEMPT]: SOLVING,
};
const TEACHER = {
  "/api/v1/teacher/mypage": TEACHER_MYPAGE,
  "/api/v1/teacher/classrooms": TEACHER_CLASSROOMS,
  "/api/v1/teacher/courses/2/lessons": TEACHER_LESSONS,
};

const greeting = (page: Page, name = "김하늘") =>
  page.getByRole("heading", { level: 1, name: new RegExp(`${name} 학생!`) });

const signIn = async (page: Page, loginId = "kim_01") => {
  await page.locator("#login-id:visible").fill(loginId);
  await page.locator("#password:visible").fill("test1234");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
};

/** 토큰을 보고 거절할지 정한다. 거절한 요청의 토큰을 순서대로 돌려준다. */
const rejectTokens = async (page: Page, rejects: (token: string) => boolean) => {
  const rejected: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const token = (await route.request().headerValue("authorization")) ?? "";
    if (!rejects(token)) return route.fallback();
    rejected.push(token);
    return route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ status: 401, title: "UNAUTHORIZED", detail: "인증이 필요합니다.", code: "AU001" }),
    });
  });
  return rejected;
};

/** 이미 만료된 토큰을 심는다. 화면을 열면 새로 받으려 한다. */
const signInExpired = (page: Page) =>
  page.addInitScript((token) => {
    if (document.cookie.includes("sb-127-auth-token")) return;
    const session = {
      access_token: token,
      refresh_token: "test-refresh-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) - 60,
      user: { id: "test-user", aud: "authenticated", app_metadata: {} },
    };
    document.cookie = `sb-127-auth-token=base64-${btoa(JSON.stringify(session))}; path=/`;
  }, fakeAccessToken());

test("다른 탭에서 로그아웃하면 켜 둔 홈과 문제 풀이 화면도 로그인으로 간다", async ({ page, context }) => {
  const solving = await context.newPage();
  for (const tab of [page, solving]) {
    await mockSupabaseAuth(tab);
    await mockApi(tab, STUDENT);
  }
  await page.goto("/login");
  await signIn(page);
  await expect(greeting(page)).toBeVisible();
  await solving.goto("/lessons/2/1");
  await expect(solving.getByRole("button", { name: /엽록체/ })).toBeVisible();

  const third = await context.newPage();
  await mockSupabaseAuth(third);
  await mockApi(third, STUDENT);
  await third.goto("/mypage");
  await third.getByRole("button", { name: "로그아웃" }).click();

  for (const tab of [third, page, solving]) await expect(tab).toHaveURL("/login");
});

test("다른 탭에서 다른 학생이 로그인하면 켜 둔 화면도 그 학생으로 바뀐다", async ({ page, context }) => {
  await mockSupabaseAuth(page);
  const stubs: Record<string, unknown> = { ...STUDENT };
  await mockApi(page, stubs);
  await page.goto("/login");
  await signIn(page);
  await expect(greeting(page)).toBeVisible();

  const next = { profile: { ...STUDENT_PROFILE.profile, name: "이서준", loginId: "lee_02" } };
  stubs["/api/v1/student-profiles/me"] = next;
  const other = await context.newPage();
  await mockSupabaseAuth(other);
  await mockApi(other, { ...STUDENT, "/api/v1/student-profiles/me": next });
  await other.goto("/login");
  await signIn(other, "lee_02");

  await expect(greeting(other, "이서준")).toBeVisible();
  await expect(greeting(page, "이서준")).toBeVisible();
  await expect(page.locator("main:visible")).not.toContainText("김하늘");
});

/** 한 탭에서 김하늘이 쓰는 동안 다른 탭에서 이서준이 로그인한다. */
const otherStudentSignsIn = async (page: Page, stubs: Record<string, unknown>) => {
  stubs["/api/v1/student-profiles/me"] = {
    profile: { ...STUDENT_PROFILE.profile, name: "이서준", loginId: "lee_02" },
  };
  const other = await page.context().newPage();
  await mockSupabaseAuth(other);
  await mockApi(other, stubs);
  await other.goto("/login");
  await signIn(other, "lee_02");
  await expect(other).not.toHaveURL("/login");
};

test("참여를 묻는 동안 다른 탭에서 계정이 바뀌면 그 학생의 이름으로 다시 묻는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  const stubs: Record<string, unknown> = { ...STUDENT };
  await mockApi(page, stubs);
  await page.goto("/login");
  await signIn(page);
  await expect(greeting(page)).toBeVisible();
  await page.goto("/join#ABC234");
  await expect(page.getByText("김하늘 학생으로 참여할까요?")).toBeVisible();

  await otherStudentSignsIn(page, stubs);
  await expect(page.getByText("이서준 학생으로 참여할까요?")).toBeVisible();
  await expect(page.getByText("김하늘 학생으로 참여할까요?")).toHaveCount(0);
});

test("새 비밀번호를 적는 동안 다른 탭에서 계정이 바뀌면 적은 값이 남지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  const stubs: Record<string, unknown> = { ...STUDENT };
  await mockApi(page, stubs);
  await page.goto("/login");
  await signIn(page);
  await expect(greeting(page)).toBeVisible();
  await page.goto("/password");
  const password = page.getByLabel("새 비밀번호", { exact: true });
  await password.fill("mine-1234");

  await otherStudentSignsIn(page, stubs);
  await expect(password).toHaveValue("");
});

test("가입 정보를 적는 동안 로그인이 끝나면 로그인으로 간다", async ({ page }) => {
  await signInCookie(page);
  await mockSupabaseAuth(page);
  await mockApi(page, {});
  await page.goto("/signup/profile");
  await expect(page.getByText("kim_01")).toBeVisible();

  const other = await page.context().newPage();
  await mockSupabaseAuth(other);
  await mockApi(other, STUDENT);
  await other.goto("/mypage");
  await other.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
});

for (const path of ["/lessons/2/1", "/password"]) {
  test(`로그인하지 않고 ${path}로 들어오면 로그인으로 간다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    await mockApi(page, {});
    await page.goto(path);
    await expect(page).toHaveURL("/login");
  });
}

test("서버가 토큰을 거절하면 새로 받아 다시 보내고 화면은 그대로 이어진다", async ({ page }) => {
  await signInCookie(page);
  const auth = await mockSupabaseAuth(page);
  await mockApi(page, STUDENT);
  let old: string | undefined;
  const rejected = await rejectTokens(page, (token) => token === (old ??= token));

  await page.goto("/");
  await expect(greeting(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "문제 풀기" }).first()).toBeVisible();
  // 함께 거절된 요청이 여럿이어도 한 번만 새로 받는다.
  expect(rejected.length).toBeGreaterThan(1);
  expect(auth.filter(({ url }) => url.includes("refresh_token"))).toHaveLength(1);
});

for (const [who, role, path, stubs, login] of [
  ["학생", undefined, "/", STUDENT, "/login"],
  ["교사", "teacher", "/teacher", TEACHER, "/teacher/login"],
  ["관리자", "admin", "/admin", {}, "/teacher/login"],
] as [string, TestRole | undefined, string, object, string][]) {
  test(`${who}: 새로 받은 토큰도 거절하면 로그인으로 보낸다`, async ({ page }) => {
    await mockSupabaseAuth(page, role);
    await mockApi(page, { ...stubs });
    let refuse = false;
    await rejectTokens(page, () => refuse);
    await page.goto(login);
    if (role) {
      await page.getByLabel("이메일").fill("someone@example.com");
      await page.getByLabel("비밀번호").fill("test1234");
      await page.getByRole("button", { name: "로그인", exact: true }).click();
    } else await signIn(page);
    await expect(page).toHaveURL(new RegExp(`${path}(/.*)?$`));
    await expect(page).not.toHaveURL(/login/);

    refuse = true;
    await page.goto(path);
    await expect(page).toHaveURL(login);
    // 다시 들어가도 로그인된 것으로 보지 않는다.
    await page.goto(path);
    await expect(page).toHaveURL(login);
  });
}

test("앞 학생의 제출이 거절된 사이 다른 학생이 로그인하면 그 학생 이름으로 다시 보내지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, STUDENT);
  await page.goto("/login");
  await signIn(page);
  await expect(greeting(page)).toBeVisible();
  await page.locator("main:visible").getByRole("button", { name: "문제 풀기" }).first().click();
  await page.getByRole("button", { name: /엽록체/ }).click();

  const tokens: string[] = [];
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route(`**${ATTEMPT}/**/submit`, async (route) => {
    tokens.push((await route.request().headerValue("authorization")) ?? "");
    await held;
    await route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
  });
  await page.getByRole("button", { name: "제출", exact: true }).click();
  await expect.poll(() => tokens.length).toBe(1);

  await page.context().clearCookies();
  await page.goBack();
  await expect(page).toHaveURL("/login");
  await signIn(page, "lee_02");
  await expect(greeting(page)).toBeVisible();

  const refused = page.waitForResponse("**/submit");
  answer();
  await refused;
  await page.waitForTimeout(500);
  expect(tokens).toHaveLength(1);
  // 새로 로그인한 학생도 내보내지 않는다.
  await page.getByRole("link", { name: "마이", exact: true }).click();
  await expect(page).toHaveURL("/mypage");
  await expect(page.getByRole("button", { name: "로그아웃" })).toBeVisible();
});

test("연결이 끊겨 로그인을 확인하지 못하면 내보내지 않고, 연결되면 이어서 쓴다", async ({ page }) => {
  await page.clock.install();
  await signInExpired(page);
  const auth = await mockSupabaseAuth(page);
  await mockApi(page, STUDENT);
  let offline = true;
  await page.route("**/auth/v1/token**", (route) => (offline ? route.abort() : route.fallback()));

  await page.goto("/mypage");
  // 연결될 때까지 여러 번 다시 시도한 뒤에 알린다.
  const retry = page.getByRole("button", { name: "다시 불러오기" }).first();
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(retry).toBeVisible({ timeout: 200 });
  }).toPass({ timeout: 25_000 });
  await expect(page).toHaveURL("/mypage");
  expect(auth).toHaveLength(0);

  offline = false;
  await page.clock.runFor(61_000);
  if (await retry.isVisible()) await retry.click();
  await expect(page.getByText("30512 (3학년 5반 12번)")).toBeVisible();
  await expect(page).toHaveURL("/mypage");
});
