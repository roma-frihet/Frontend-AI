import { expect, test } from "@playwright/test";

import {
  MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  mockApi,
  mockBannedSignIn,
  mockSupabaseAuth,
  pickSchool,
  signInCookie,
} from "./fixtures";

const pickOption = async (
  page: import("@playwright/test").Page,
  id: string,
  label: string,
) => {
  await page.locator(`#${id}`).click();
  await page.getByRole("option", { name: label, exact: true }).click();
};

test("학번으로 로그인하면 학교와 학번이 이메일로 바뀌어 나간다", async ({ page }) => {
  const authRequests = await mockSupabaseAuth(page);
  await mockApi(page, {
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
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
  });

  await page.goto("/login");

  await pickSchool(page);
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page).toHaveURL("/");

  // 서버 StudentLoginEmailPolicy와 같은 규칙이어야 한다.
  // 1번 학교 3학년 5반 12번 → s1-30512@...
  const login = authRequests.find((request) => request.url.includes("token"));
  expect((login?.body as { email: string }).email).toBe(
    "s1-30512@students.roma-frihet.app",
  );
});

test("가입 정보가 없으면 가입 정보 화면으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    // 계정만 있고 서버에 가입 정보가 없는 상태
    "/api/v1/student-profiles/me": { profile: null },
  });

  await page.goto("/login");

  await pickSchool(page);
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page).toHaveURL(/\/signup\/profile$/);
});

test("임시 비밀번호로 들어오면 비밀번호 변경 화면으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": {
      profile: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘", mustChangePassword: true },
    },
  });

  await page.goto("/login");

  await pickSchool(page);
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page).toHaveURL(/\/password$/);
});

test("학번이나 비밀번호가 틀리면 안내가 뜬다", async ({ page }) => {
  await mockApi(page, SCHOOL_STUBS);
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "invalid_grant" }),
    }),
  );

  await page.goto("/login");

  await pickSchool(page);
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("비밀번호").fill("wrong-password");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page.getByText("학번이나 비밀번호가 맞지 않아요.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("비밀번호가 6자 미만이면 가입할 수 없다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);

  await page.goto("/signup");

  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();

  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("이름").fill("김하늘");
  await page.getByRole("button", { name: "다음" }).click();

  const submit = page.getByRole("button", { name: "가입하기" });

  // 서버와 Supabase가 모두 6자를 최소로 본다. 화면도 같아야 한다.
  await page.getByLabel("비밀번호", { exact: true }).fill("12345");
  await expect(submit).toBeDisabled();

  await page.getByLabel("비밀번호", { exact: true }).fill("123456");
  await expect(submit).toBeEnabled();
});

const PROFILE_STUBS = {
  ...SCHOOL_STUBS,
  "POST /api/v1/student-profiles": {},
  "/api/v1/student-profiles/me": {
    profile: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘", mustChangePassword: false },
  },
  "/api/v1/student-profiles/me/password": {},
  "/api/v1/classroom-memberships": [],
};

/** 화면이 백엔드에 보낸, 값을 바꾸는 요청을 모은다. */
const collectWrites = (page: import("@playwright/test").Page) => {
  const writes: { method: string; path: string; body: unknown }[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "GET" || !path.startsWith("/api/v1/student-profiles")) return;
    writes.push({ method: request.method(), path, body: request.postDataJSON() });
  });
  return writes;
};

test("가입하기를 누르면 계정과 가입 정보를 만들고 홈으로 간다", async ({ page }) => {
  const authRequests = await mockSupabaseAuth(page);
  await mockApi(page, PROFILE_STUBS);
  const writes = collectWrites(page);
  await page.goto("/signup");

  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("이름").fill(" 김하늘 ");
  await page.getByRole("button", { name: "다음" }).click();

  const submit = page.getByRole("button", { name: "가입하기" });
  await page.getByLabel("비밀번호", { exact: true }).fill("test1234");
  await page.getByLabel("비밀번호 확인").fill("test9999");
  await submit.click();
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();
  expect(authRequests).toEqual([]);
  expect(writes).toEqual([]);

  await page.getByLabel("비밀번호 확인").fill("test1234");
  await submit.click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();

  expect(authRequests).toHaveLength(1);
  expect(new URL(authRequests[0].url).pathname).toBe("/auth/v1/signup");
  expect(authRequests[0].body).toMatchObject({
    email: "s1-30512@students.roma-frihet.app",
    password: "test1234",
  });
  expect(writes).toEqual([
    {
      method: "POST",
      path: "/api/v1/student-profiles",
      body: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘" },
    },
  ]);
});

test("저장하고 시작하기를 누르면 계정의 학번으로 가입 정보를 저장하고 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, PROFILE_STUBS);
  await signInCookie(page);
  const writes = collectWrites(page);
  await page.goto("/signup/profile");

  await page.getByLabel("이름").fill("김하늘");
  await page.getByRole("button", { name: "저장하고 시작하기" }).click();
  await expect(page).toHaveURL("/");

  expect(writes).toEqual([
    {
      method: "POST",
      path: "/api/v1/student-profiles",
      body: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘" },
    },
  ]);
});

test("비밀번호 바꾸고 시작하기를 누르면 새 비밀번호를 저장하고 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, PROFILE_STUBS);
  await signInCookie(page);
  const writes = collectWrites(page);
  await page.goto("/password");

  const submit = page.getByRole("button", { name: "비밀번호 바꾸고 시작하기" });
  await page.getByLabel("새 비밀번호", { exact: true }).fill("newpass1");
  await page.getByLabel("새 비밀번호 확인").fill("newpass2");
  await submit.click();
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();
  await expect(page).toHaveURL("/password");
  expect(writes).toEqual([]);

  await page.getByLabel("새 비밀번호 확인").fill("newpass1");
  await submit.click();
  await expect(page).toHaveURL("/");
  expect(writes).toEqual([
    { method: "PUT", path: "/api/v1/student-profiles/me/password", body: { password: "newpass1" } },
  ]);
});

test("학교는 두 글자 이상 적어 찾고, 고르면 NEIS 코드로 학교를 정한다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/signup");

  const search = page.getByRole("searchbox", { name: "학교 검색" });
  await search.fill("다");
  await expect(page.getByText("학교 이름을 두 글자 이상 적어 주세요.")).toBeVisible();

  await search.fill("다원");
  // 같은 이름의 학교를 가를 수 있게 학교급과 주소가 함께 보인다.
  const result = page.getByRole("button", { name: /다원중학교/ });
  await expect(result).toContainText("중학교");
  await expect(result).toContainText("경기도 화성시 동탄");

  const register = page.waitForRequest(
    (r) => r.method() === "POST" && new URL(r.url()).pathname === "/api/v1/schools",
  );
  await result.click();
  expect((await register).postDataJSON()).toEqual({ officeCode: "J10", schoolCode: "7679399" });
  await expect(page.getByRole("button", { name: "다른 학교 찾기" })).toBeVisible();
  await expect(page.getByRole("button", { name: "다음" })).toBeEnabled();
});

test("NEIS 장애로 학교를 고르지 못하면 서버 안내를 보여 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);
  await page.route("**/api/v1/schools", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({
            status: 502,
            code: "SC001",
            title: "SCHOOL_DIRECTORY_UNAVAILABLE",
            detail: "학교 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.",
          }),
        })
      : route.fallback(),
  );
  await page.goto("/signup");

  await pickSchool(page);
  await expect(page.getByText("학교 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.")).toBeVisible();
  await expect(page.getByRole("button", { name: "다음" })).toBeDisabled();
});

test("정지된 계정으로 로그인하면 정지됐다고 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockBannedSignIn(page);
  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/login");

  await pickSchool(page);
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page.getByText("이용이 정지된 계정이에요. 선생님께 문의해 주세요.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("학생 로그인은 폐교한 학교도 찾고 (폐교)를 붙인다. 가입은 폐교한 학교를 찾지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    "/api/v1/schools": [{ ...SCHOOL_STUBS["/api/v1/schools"][0], isClosed: true }],
    "POST /api/v1/schools": SCHOOL_STUBS["POST /api/v1/schools"],
  });

  const loginSearch = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/schools" && r.url().includes("includeClosed=true"),
  );
  await page.goto("/login");
  await page.getByRole("searchbox", { name: "학교 검색" }).fill("다원");
  await loginSearch;
  await expect(page.getByRole("button", { name: /다원중학교/ })).toContainText("(폐교)");

  const signupSearch = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/schools" && r.method() === "GET",
  );
  await page.goto("/signup");
  await page.getByRole("searchbox", { name: "학교 검색" }).fill("다원");
  expect((await signupSearch).url()).not.toContain("includeClosed");
});

test("목록에 없는 학교를 고르면(404) 다시 검색하라고 안내한다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);
  await page.route("**/api/v1/schools", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ status: 404, code: "C002", title: "NOT_FOUND", detail: "찾을 수 없어요." }),
        })
      : route.fallback(),
  );
  await page.goto("/signup");
  await pickSchool(page);
  await expect(page.getByText("학교 목록이 바뀌었어요. 학교를 다시 검색해 주세요.")).toBeVisible();
});
