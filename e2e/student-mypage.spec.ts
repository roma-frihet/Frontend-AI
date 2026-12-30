// 학생 화면 위쪽에서 마이페이지로 간다.
// 마이페이지에서는 내 정보와 참여한 수업을 보고, 비밀번호를 바꾸고, 로그아웃한다. 학년·반·번호는 직접 고치고, 학교와 이름은 고칠 수 없다.

import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  REPORT,
  SCHOOL_STUBS,
  fillSignupAccount,
  mockApi,
  mockSupabaseAuth,
  pickSchool,
} from "./fixtures";

const PROFILE = {
  profile: {
    schoolId: 1,
    schoolName: "다원중학교",
    loginId: "kim_01",
    grade: 3,
    classNumber: 5,
    seatNumber: 12,
    studentNumber: "30512",
    name: "김하늘",
    mustChangePassword: false,
  },
};

/** 앞 화면이 숨은 채 남아 같은 칸이 둘일 수 있어 보이는 칸만 고른다. */
const pickNumber = async (page: Page) => {
  for (const [id, label] of [
    ["grade", "3학년"],
    ["class", "5반"],
    ["seat", "12번"],
  ]) {
    await page.locator(`#${id}:visible`).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
};

/** 아이디와 비밀번호를 채우고 로그인한다. */
const submitLogin = async (page: Page, loginId = "kim_01") => {
  // 숨은 화면에 같은 이름의 칸이 남을 수 있어 보이는 칸만 찾는다.
  await page.locator("#login-id:visible").fill(loginId);
  // 숨은 마이페이지의 비밀번호 카드와 이름이 겹치지 않게 입력 칸만 찾는다.
  await page.getByRole("textbox", { name: "비밀번호" }).fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL("/");
};

const signIn = async (page: Page) => {
  await page.goto("/login");
  await submitLogin(page);
};

const menu = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "학생 메뉴" }).getByRole("link", { name, exact: true });

const stubs = {
  ...SCHOOL_STUBS,
  "/api/v1/student-profiles/me": PROFILE,
  "/api/v1/classroom-memberships": MEMBERSHIPS,
  "/api/v1/classrooms/2/report": REPORT,
};

test("위쪽 이름을 누르면 마이페이지에서 내 정보와 참여한 수업을 본다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signIn(page);

  await page.getByRole("link", { name: /김하늘/ }).click();
  await expect(page).toHaveURL("/mypage");

  // 앞 화면(홈)은 숨겨진 채 남아 있을 수 있어 보이는 본문 안에서만 찾는다.
  const main = page.locator("main:visible");
  await expect(main.getByText("다원중학교")).toBeVisible();
  await expect(main.getByText("30512 (3학년 5반 12번)")).toBeVisible();
  await expect(main.getByText("아이디", { exact: true })).toBeVisible();
  await expect(main.getByText("kim_01", { exact: true })).toBeVisible();
  await expect(main.getByText("학교나 이름이 잘못됐으면 선생님께 말씀해 주세요.")).toBeVisible();
  await expect(main.getByText("3학년 과학 5반")).toBeVisible();

  // 하단 탭의 홈으로 돌아간다.
  await menu(page, "홈").click();
  await expect(page).toHaveURL("/");
});

test("참여한 수업이 참여한 날짜와 함께 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {
    ...stubs,
    "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], joinedAt: "2026-03-04T09:00:00+09:00" }],
  });
  await signIn(page);
  await menu(page, "마이").click();

  const row = page.getByRole("region", { name: "참여한 수업" }).getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row.getByText("3학년 과학 5반", { exact: true })).toBeVisible();
  await expect(row.getByText("2026년 3월 4일", { exact: true })).toBeVisible();
});

test("마이페이지에서 학년 반 번호를 고치면 PATCH를 보내고 학번이 바뀐다", async ({ page }) => {
  const me = { ...stubs };
  await mockSupabaseAuth(page);
  await mockApi(page, me);
  await page.route("**/api/v1/student-profiles/me", async (route) => {
    if (route.request().method() !== "PATCH") return route.fallback();
    // 저장하면 다음 조회부터 새 값이 내려온다.
    me["/api/v1/student-profiles/me"] = {
      profile: { ...PROFILE.profile, grade: 2, classNumber: 7, seatNumber: 3, studentNumber: "20703" },
    };
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(me["/api/v1/student-profiles/me"]),
    });
  });
  await signIn(page);
  await page.goto("/mypage");

  const main = page.locator("main:visible");
  await main.getByRole("button", { name: "학번 고치기" }).click();
  // 취소하면 닫히고, 다시 열면 현재 값에서 시작한다.
  await main.getByRole("button", { name: "취소" }).click();
  await expect(main.getByRole("button", { name: "학번 고치기" })).toBeVisible();
  await main.getByRole("button", { name: "학번 고치기" }).click();
  await expect(page.locator("#my-grade:visible")).toHaveText(/3학년/);

  for (const [id, label] of [
    ["my-grade", "2학년"],
    ["my-class", "7반"],
    ["my-seat", "3번"],
  ]) {
    await page.locator(`#${id}:visible`).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
  const patch = page.waitForRequest(
    (r) => r.method() === "PATCH" && r.url().endsWith("/api/v1/student-profiles/me"),
  );
  await main.getByRole("button", { name: "저장하기" }).click();
  expect((await patch).postDataJSON()).toEqual({ grade: 2, classNumber: 7, seatNumber: 3 });

  await expect(main.getByText("20703 (2학년 7반 3번)")).toBeVisible();
  await expect(main.getByText("학번을 고쳤어요.")).toBeVisible();
  await expect(main.getByRole("button", { name: "저장하기" })).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath("evidence-01-학번-고침.png") });
});

test("학번 고치기가 거절되면 서버 안내가 보이고 폼이 열려 있다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await page.route("**/api/v1/student-profiles/me", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({ status: 400, code: "SC002", title: "BAD_REQUEST", detail: "이 학교에는 없는 학년이에요." }),
        })
      : route.fallback(),
  );
  await signIn(page);
  await page.goto("/mypage");

  const main = page.locator("main:visible");
  await main.getByRole("button", { name: "학번 고치기" }).click();
  await main.getByRole("button", { name: "저장하기" }).click();

  await expect(main.getByText("이 학교에는 없는 학년이에요.")).toBeVisible();
  await expect(main.getByRole("button", { name: "저장하기" })).toBeVisible();
  await expect(main.getByText("30512 (3학년 5반 12번)")).toBeVisible();
});

test("마이페이지에서 비밀번호를 바꾼다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, { ...stubs, "/api/v1/student-profiles/me/password": {} });
  await signIn(page);
  await page.goto("/mypage");

  await page.getByRole("button", { name: "비밀번호 바꾸기" }).click();
  await page.getByLabel("새 비밀번호", { exact: true }).fill("newpass1");
  await page.getByLabel("새 비밀번호 확인").fill("newpass2");
  await page.getByRole("button", { name: "비밀번호 바꾸기" }).click();
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();

  await page.getByLabel("새 비밀번호 확인").fill("newpass1");
  const put = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/api/v1/student-profiles/me/password"),
  );
  await page.getByRole("button", { name: "비밀번호 바꾸기" }).click();
  expect((await put).postDataJSON()).toEqual({ password: "newpass1" });
  await expect(page.getByText("비밀번호를 바꿨어요.", { exact: false })).toBeVisible();
});

test("이미 받은 내 정보와 참여한 수업은 다시 읽다 실패해도 그대로 보인다", async ({ page }) => {
  await page.clock.install();
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signIn(page);
  await menu(page, "마이").click();
  const main = page.locator("main:visible");
  await expect(main.getByText("30512 (3학년 5반 12번)")).toBeVisible();
  await expect(main.getByText("3학년 과학 5반")).toBeVisible();

  const failed = { "student-profiles/me": 0, "classroom-memberships": 0 };
  for (const path of Object.keys(failed) as (keyof typeof failed)[]) {
    await page.route(`**/api/v1/${path}`, (route) => {
      failed[path] += 1;
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ status: 500, title: "Error", detail: "잠시 문제가 생겼어요.", code: "SV001" }),
      });
    });
  }

  // 1분이 지나 자료가 낡으면 화면을 옮길 때 다시 읽는다. 첫 요청과 재시도가 모두 실패한다.
  await page.clock.fastForward(61_000);
  await menu(page, "상점").click();
  await expect(page).toHaveURL("/shop");
  await expect.poll(() => failed, { timeout: 10_000 }).toEqual({ "student-profiles/me": 2, "classroom-memberships": 2 });
  await menu(page, "마이").click();
  await expect(page).toHaveURL("/mypage");
  await expect.poll(() => failed, { timeout: 10_000 }).toEqual({ "student-profiles/me": 4, "classroom-memberships": 4 });
  await page.waitForTimeout(500);

  await expect(main.getByText("30512 (3학년 5반 12번)")).toBeVisible();
  await expect(main.getByText("3학년 과학 5반")).toBeVisible();
  await expect(main.getByRole("button", { name: "다시 불러오기" })).toHaveCount(0);
});

test("마이페이지에서 로그아웃하면 학생 로그인으로 가고, 홈에 다시 들어가도 로그인으로 보낸다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signIn(page);
  await page.goto("/mypage");

  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});

test("로그아웃하면 꾸민 마스코트가 처음 모습으로 돌아간다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signIn(page);

  // 새로고침하면 어차피 처음 모습이 되므로 화면 안에서만 옮긴다.
  const body = page.getByTestId("mascot-body").filter({ visible: true }).first();
  await menu(page, "상점").click();
  await page.getByRole("button", { name: "민트" }).click();
  await expect(body).toHaveCSS("fill", "rgb(185, 234, 213)");

  await menu(page, "마이").click();
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
  await submitLogin(page);

  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();
  await expect(body).toHaveCSS("fill", "rgb(255, 217, 66)");
});

for (const how of ["로그인", "가입"] as const) {
  test(`세션이 끊긴 뒤 다른 학생이 ${how}해도 앞 학생이 꾸민 마스코트가 남지 않는다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    await mockApi(page, { ...stubs, "POST /api/v1/student-profiles": {} });
    await signIn(page);

    const body = page.getByTestId("mascot-body").filter({ visible: true }).first();
    await menu(page, "상점").click();
    await page.getByRole("button", { name: "민트" }).click();
    await expect(body).toHaveCSS("fill", "rgb(185, 234, 213)");

    // 로그아웃을 누르지 않고 세션만 사라진다. 새로고침 없이 로그인으로 밀려난다.
    await page.context().clearCookies();
    await menu(page, "마이").click();
    await expect(page).toHaveURL("/login");

    if (how === "로그인") {
      await submitLogin(page, "lee_02");
    } else {
      await page.getByRole("link", { name: "회원가입" }).click();
      await expect(page).toHaveURL("/signup");
      await fillSignupAccount(page, "lee_02");
      await page.getByRole("button", { name: "다음" }).click();
      await pickSchool(page);
      await page.getByRole("button", { name: "다음" }).click();
      await pickNumber(page);
      await page.getByRole("textbox", { name: "이름" }).fill("김하늘");
      await page.getByRole("button", { name: "가입하기" }).click();
      await page.waitForURL("/");
    }

    await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();
    await expect(body).toHaveCSS("fill", "rgb(255, 217, 66)");
  });
}

test("아이콘 출처는 접혀 있다가 누르면 보인다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  await signIn(page);
  await page.goto("/mypage");

  const main = page.locator("main:visible");
  await expect(main.getByText("CC BY 4.0")).toBeHidden();
  await main.getByText("아이콘 출처").click();
  await expect(main.getByRole("link", { name: "Streamline" })).toBeVisible();
  await expect(main.getByRole("link", { name: "CC BY 4.0" })).toBeVisible();
});
