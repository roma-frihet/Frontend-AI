import { expect, test, type Route } from "@playwright/test";

import {
  MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  STUDENT_PROFILE,
  fillSignupAccount,
  fillStudentLogin,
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

test("아이디로 로그인하면 소문자 이메일로 바뀌어 나가고 학교와 학번 칸은 없다", async ({ page }) => {
  const authRequests = await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": STUDENT_PROFILE,
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
  });

  await page.goto("/login");

  // 로그인에는 아이디와 비밀번호만 있다.
  await expect(page.getByRole("searchbox", { name: "학교 검색" })).toHaveCount(0);
  for (const id of ["grade", "class", "seat"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(0);
  }

  await fillStudentLogin(page, "Kim_01");

  await expect(page).toHaveURL("/");

  const login = authRequests.find((request) => request.url.includes("token"));
  expect((login?.body as { email: string }).email).toBe("kim_01@students.roma-frihet.app");
});

test("가입 정보가 없으면 가입 정보 화면으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    // 계정만 있고 서버에 가입 정보가 없는 상태
    "/api/v1/student-profiles/me": { profile: null },
  });

  await page.goto("/login");
  await fillStudentLogin(page);

  await expect(page).toHaveURL(/\/signup\/profile$/);
});

test("임시 비밀번호로 들어오면 비밀번호 변경 화면으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...SCHOOL_STUBS,
    "/api/v1/student-profiles/me": {
      profile: { ...STUDENT_PROFILE.profile, mustChangePassword: true },
    },
  });

  await page.goto("/login");
  await fillStudentLogin(page);

  await expect(page).toHaveURL(/\/password$/);
});

test("아이디나 비밀번호가 틀리면 안내가 뜬다", async ({ page }) => {
  await mockApi(page, SCHOOL_STUBS);
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "invalid_grant" }),
    }),
  );

  await page.goto("/login");
  await fillStudentLogin(page, "kim_01", "wrong-password");

  await expect(page.getByText("아이디나 비밀번호가 맞지 않아요.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("아이디 규칙을 어기거나 비밀번호가 6자 미만이면 다음으로 갈 수 없다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, SCHOOL_STUBS);

  await page.goto("/signup");

  const next = page.getByRole("button", { name: "다음" });
  await expect(next).toBeDisabled();

  // 서버와 Supabase가 모두 6자를 최소로 본다. 화면도 같아야 한다.
  await fillSignupAccount(page, "kim_01", "12345");
  await expect(next).toBeDisabled();

  for (const bad of ["ab", "1kim", "kim-01", "kim 01", "한글아이디"]) {
    await fillSignupAccount(page, bad, "123456");
    await expect(next).toBeDisabled();
  }

  await fillSignupAccount(page, "kim_01", "123456");
  await expect(next).toBeEnabled();

  // 대문자는 소문자로 맞춰 받아 준다.
  await fillSignupAccount(page, "Kim_01", "123456");
  await expect(next).toBeEnabled();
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

/** 1단계(아이디와 비밀번호)를 채우고 학교 단계로 간다. */
const goToSchoolStep = async (page: import("@playwright/test").Page) => {
  await page.goto("/signup");
  await fillSignupAccount(page);
  await page.getByRole("button", { name: "다음" }).click();
};

const pickNumbers = async (page: import("@playwright/test").Page) => {
  await pickOption(page, "grade", "3학년");
  await pickOption(page, "class", "5반");
  await pickOption(page, "seat", "12번");
};

for (const [name, fail, message] of [
  ["연결이 끊기면", (route: Route) => route.abort("internetdisconnected"), "인터넷 연결을 확인하고 다시 시도해 주세요."],
  ["서버 오류면", (route: Route) => route.fulfill({ status: 503, body: "" }), "지금은 가입할 수 없어요. 잠시 뒤 다시 시도해 주세요."],
] as const) {
  test(`가입할 때 ${name} 선생님께 묻지 않고 다시 시도하게 한다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    await mockApi(page, PROFILE_STUBS);
    await page.route("**/auth/v1/signup**", fail);
    await page.goto("/signup");
    await fillSignupAccount(page);
    await page.getByRole("button", { name: "다음" }).click();
    await pickSchool(page);
    await page.getByRole("button", { name: "다음" }).click();
    await pickNumbers(page);
    await page.getByLabel("이름").fill("김하늘");
    await page.getByRole("button", { name: "가입하기" }).click();
    await expect(page.locator("form:visible").getByRole("alert")).toHaveText(message);
  });
}

test("아이디, 학교, 학번과 이름 순서로 가입하면 계정과 가입 정보를 만들고 홈으로 간다", async ({ page }) => {
  const authRequests = await mockSupabaseAuth(page);
  await mockApi(page, { ...PROFILE_STUBS, "/api/v1/student-profiles/me": STUDENT_PROFILE });
  const writes = collectWrites(page);
  await page.goto("/signup");

  await fillSignupAccount(page, " Kim_01 ", "test1234", "test9999");
  await page.getByRole("button", { name: "다음" }).click();
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();
  expect(authRequests).toEqual([]);

  await page.getByLabel("비밀번호 확인").fill("test1234");
  await page.getByRole("button", { name: "다음" }).click();
  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickNumbers(page);
  await page.getByLabel("이름").fill(" 김하늘 ");
  expect(authRequests).toEqual([]);
  expect(writes).toEqual([]);

  await page.getByRole("button", { name: "가입하기" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();

  expect(authRequests).toHaveLength(1);
  expect(new URL(authRequests[0].url).pathname).toBe("/auth/v1/signup");
  expect(authRequests[0].body).toMatchObject({
    email: "kim_01@students.roma-frihet.app",
    password: "test1234",
  });
  // 아이디는 토큰에 있어 서버로 따로 보내지 않는다.
  expect(writes).toEqual([
    {
      method: "POST",
      path: "/api/v1/student-profiles",
      body: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘" },
    },
  ]);
});

test("가입 정보 저장이 한 번 실패해도 다시 누르면 계정은 다시 만들지 않고 저장만 다시 보낸다", async ({ page }) => {
  const authRequests = await mockSupabaseAuth(page);
  await mockApi(page, { ...PROFILE_STUBS, "/api/v1/student-profiles/me": STUDENT_PROFILE });
  let posts = 0;
  await page.route("**/api/v1/student-profiles", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posts += 1;
    return posts === 1
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ status: 500, code: "C001", title: "ERROR", detail: "서버가 바빠요." }),
        })
      : route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify(STUDENT_PROFILE),
        });
  });
  await page.goto("/signup");

  await fillSignupAccount(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickNumbers(page);
  await page.getByLabel("이름").fill("김하늘");
  await page.getByRole("button", { name: "가입하기" }).click();
  await expect(page.getByText("다시 눌러 저장하거나", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);

  // 1단계로 돌아가도 이미 만든 계정의 아이디와 비밀번호는 고칠 수 없다.
  await page.getByRole("button", { name: "이전" }).click();
  await page.getByRole("button", { name: "이전" }).click();
  await expect(page.locator("#login-id:visible")).toBeDisabled();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "다음" }).click();

  await page.getByRole("button", { name: "가입하기" }).click();
  await expect(page).toHaveURL("/");
  expect(authRequests).toHaveLength(1);
  expect(posts).toBe(2);
});

test("이미 있는 아이디로 가입하면 1단계로 돌아가 다른 아이디를 안내한다", async ({ page }) => {
  await mockApi(page, PROFILE_STUBS);
  await page.route("**/auth/v1/signup**", (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({ code: 422, error_code: "user_already_exists", msg: "exists" }),
    }),
  );
  await page.goto("/signup");

  await fillSignupAccount(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickSchool(page);
  await page.getByRole("button", { name: "다음" }).click();
  await pickNumbers(page);
  await page.getByLabel("이름").fill("김하늘");
  await page.getByRole("button", { name: "가입하기" }).click();

  await expect(page.getByText("이미 사용 중인 아이디예요.", { exact: false })).toBeVisible();
  await expect(page.locator("#login-id:visible")).toHaveValue("kim_01");
  await expect(page).toHaveURL(/\/signup$/);
});

for (const [code, detail] of [
  ["SP005", "이미 사용 중인 아이디예요."],
  ["SC002", "학교를 찾을 수 없어요."],
] as const) {
  test(`가입 정보 저장이 ${code}로 거절되면 안내하고 화면에 머문다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    await mockApi(page, PROFILE_STUBS);
    await page.route("**/api/v1/student-profiles", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ status: 409, code, title: "CONFLICT", detail }),
          })
        : route.fallback(),
    );
    await page.goto("/signup");

    await fillSignupAccount(page);
    await page.getByRole("button", { name: "다음" }).click();
    await pickSchool(page);
    await page.getByRole("button", { name: "다음" }).click();
    await pickNumbers(page);
    await page.getByLabel("이름").fill("김하늘");
    await page.getByRole("button", { name: "가입하기" }).click();

    // 서버 설명 하나와 이어서 입력하는 안내 하나만 나온다. 다른 아이디로 다시 가입하라는 말은 없다.
    await expect(page.locator("p[role=alert]:visible")).toHaveText(
      `${detail} 계정은 만들어졌어요. 다시 눌러 저장하거나, 나중에 로그인해서 이어서 입력할 수 있어요.`,
    );
    await expect(page).toHaveURL(/\/signup$/);
  });
}

test("가입 정보 화면에서 학교, 학번, 이름을 적어 저장하고 홈으로 간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, PROFILE_STUBS);
  await signInCookie(page);
  const writes = collectWrites(page);
  await page.goto("/signup/profile");

  // 계정의 아이디가 보이고, 학교와 학번은 직접 받는다.
  await expect(page.getByText("kim_01")).toBeVisible();
  const submit = page.getByRole("button", { name: "저장하고 시작하기" });
  await expect(submit).toBeDisabled();
  await pickSchool(page);
  await pickNumbers(page);
  await page.getByLabel("이름").fill(" 김하늘 ");
  await submit.click();
  await expect(page).toHaveURL("/");

  expect(writes).toEqual([
    {
      method: "POST",
      path: "/api/v1/student-profiles",
      body: { schoolId: 1, grade: 3, classNumber: 5, seatNumber: 12, name: "김하늘" },
    },
  ]);
});

test("가입 정보 저장이 거절되면 안내하고 화면에 머문다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, PROFILE_STUBS);
  await signInCookie(page);
  await page.route("**/api/v1/student-profiles", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ status: 404, code: "SC002", title: "NOT_FOUND", detail: "학교를 찾을 수 없어요." }),
        })
      : route.fallback(),
  );
  await page.goto("/signup/profile");

  await pickSchool(page);
  await pickNumbers(page);
  await page.getByLabel("이름").fill("김하늘");
  await page.getByRole("button", { name: "저장하고 시작하기" }).click();

  await expect(page.getByText("학교를 찾을 수 없어요.")).toBeVisible();
  await expect(page).toHaveURL(/\/signup\/profile$/);
});

test("로그인하지 않았거나 학생 계정이 아니면 가입 정보 화면에서 로그인으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, PROFILE_STUBS);
  await page.goto("/signup/profile");

  await expect(page).toHaveURL(/\/login$/);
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
  await goToSchoolStep(page);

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
  await goToSchoolStep(page);

  await pickSchool(page);
  await expect(page.getByText("학교 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.")).toBeVisible();
  await expect(page.getByRole("button", { name: "다음" })).toBeDisabled();
});

test("정지된 계정으로 로그인하면 정지됐다고 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockBannedSignIn(page);
  await mockApi(page, SCHOOL_STUBS);
  await page.goto("/login");

  await fillStudentLogin(page);

  await expect(page.getByText("이용이 정지된 계정이에요. 선생님께 문의해 주세요.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("가입은 폐교한 학교를 찾지 않는다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    "/api/v1/schools": [{ ...SCHOOL_STUBS["/api/v1/schools"][0], isClosed: true }],
    "POST /api/v1/schools": SCHOOL_STUBS["POST /api/v1/schools"],
  });

  await page.goto("/signup");
  await fillSignupAccount(page);
  const signupSearch = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/schools" && r.method() === "GET",
  );
  await page.getByRole("button", { name: "다음" }).click();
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
  await goToSchoolStep(page);
  await pickSchool(page);
  await expect(page.getByText("학교 목록이 바뀌었어요. 학교를 다시 검색해 주세요.")).toBeVisible();
});
