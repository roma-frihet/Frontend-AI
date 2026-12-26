// 학생 화면 위쪽에서 마이페이지로 간다.
// 마이페이지에서는 내 정보와 참여한 수업을 보고, 비밀번호를 바꾸고, 로그아웃한다. 학교·학번·이름은 고칠 수 없다.

import { expect, test, type Page } from "@playwright/test";

import { MEMBERSHIPS, REPORT, SCHOOL_STUBS, mockApi, mockSupabaseAuth, pickSchool } from "./fixtures";

const PROFILE = {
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
};

const signIn = async (page: Page) => {
  await page.goto("/login");
  // 로그인 화면의 학교는 드롭다운이 아니라 학교 검색으로 고른다.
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
  await page.waitForURL("/");
};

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
  await expect(main.getByText("학교나 학번, 이름이 잘못됐으면 선생님께 말해 주세요.")).toBeVisible();
  await expect(main.getByText("3학년 과학 5반")).toBeVisible();

  // 맨 위 뒤로가기로 홈에 돌아간다.
  await main.getByRole("link", { name: "홈" }).click();
  await expect(page).toHaveURL("/");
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
