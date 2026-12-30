// 화면을 그리다 오류가 나거나, 없는 주소로 들어오거나, 저장 공간이 막힌 브라우저에서도 갈 길이 있다.

import { expect, test, type Page } from "@playwright/test";

import {
  MEMBERSHIPS,
  REPORT,
  STUDENT_PROFILE,
  TEACHER_CLASSROOMS,
  TEACHER_LESSONS,
  TEACHER_MYPAGE,
  mockApi,
  mockSupabaseAuth,
  signInCookie,
} from "./fixtures";

const STUDENT = {
  "/api/v1/student-profiles/me": STUDENT_PROFILE,
  "/api/v1/classroom-memberships": MEMBERSHIPS,
  "/api/v1/classrooms/2/report": REPORT,
};
const TEACHER = {
  "/api/v1/teacher/mypage": TEACHER_MYPAGE,
  "/api/v1/teacher/classrooms": TEACHER_CLASSROOMS,
  "/api/v1/teacher/courses/2/lessons": TEACHER_LESSONS,
};
/** 목록이 와야 할 자리에 글자가 와서 화면을 그리다 오류가 난다. */
const BROKEN = "broken";

const errorTitle = (page: Page) => page.getByRole("heading", { name: "화면을 불러오지 못했어요" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

const signInTeacher = async (page: Page) => {
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("teacher@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await button(page, "로그인").click();
  await expect(page).toHaveURL("/teacher");
};

test("학생 화면에서 오류가 나면 다시 시도하거나 처음 화면으로 갈 수 있다", async ({ page }, testInfo) => {
  await signInCookie(page);
  await mockSupabaseAuth(page);
  const stubs: Record<string, unknown> = { ...STUDENT, "/api/v1/classroom-memberships": BROKEN };
  await mockApi(page, stubs);
  await page.goto("/mypage");
  await expect(errorTitle(page)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("evidence-1-학생-오류.png") });

  stubs["/api/v1/classroom-memberships"] = MEMBERSHIPS;
  await button(page, "다시 시도").click();
  await expect(page.getByText("3학년 과학 5반")).toBeVisible();

  stubs["/api/v1/classroom-memberships"] = BROKEN;
  await page.reload();
  await expect(errorTitle(page)).toBeVisible();
  stubs["/api/v1/classroom-memberships"] = MEMBERSHIPS;
  await button(page, "처음 화면으로").click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();
});

test("오류가 계속 나도 로그아웃하고 다음 학생이 로그인할 수 있다", async ({ page }) => {
  await signInCookie(page);
  await mockSupabaseAuth(page);
  const stubs: Record<string, unknown> = { ...STUDENT, "/api/v1/classroom-memberships": BROKEN };
  await mockApi(page, stubs);
  await page.goto("/");
  await expect(errorTitle(page)).toBeVisible();
  await button(page, "로그아웃").click();
  await expect(page).toHaveURL("/login");

  stubs["/api/v1/classroom-memberships"] = MEMBERSHIPS;
  stubs["/api/v1/student-profiles/me"] = { profile: { ...STUDENT_PROFILE.profile, name: "이서준" } };
  await page.locator("#login-id:visible").fill("lee_02");
  await page.locator("#password:visible").fill("test1234");
  await button(page, "로그인").click();
  await expect(page.getByRole("heading", { level: 1, name: /이서준 학생!/ })).toBeVisible();
});

test("문제를 풀다 오류가 나도 다시 시도해 이어서 풀고, 나간 뒤 풀이로 돌아오지 않는다", async ({ page }) => {
  const attempt = (options: unknown) => ({
    phase: "IN_QUESTION",
    total: 1,
    nextIndex: 0,
    current: {
      questionIndex: 0,
      remainingMillis: 30_000,
      question: { id: 1, type: "MULTIPLE_CHOICE", content: "광합성이 일어나는 곳은?", timeLimitSec: 30, options },
    },
  });
  const good = attempt([{ id: 1, displayOrder: 0, content: "엽록체" }]);
  const path = "/api/v1/classrooms/2/lessons/1/attempt";
  await signInCookie(page);
  await mockSupabaseAuth(page);
  const stubs: Record<string, unknown> = {
    ...STUDENT,
    "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], openLessonNumber: 1 }],
    "/api/v1/classrooms/2/report": { ...REPORT, openLesson: { ...REPORT.openLesson, phase: "IN_QUESTION" } },
    [path]: good,
  };
  await mockApi(page, stubs);
  await page.goto("/");
  await button(page, "이어서 풀기").click();
  await page.getByRole("button", { name: /엽록체/ }).click();

  stubs[path] = attempt(BROKEN);
  await button(page, "제출").click();
  await expect(errorTitle(page)).toBeVisible();
  stubs[path] = good;
  await button(page, "다시 시도").click();
  await expect(page.getByRole("button", { name: /엽록체/ })).toBeVisible();

  await page.goBack();
  await page.getByRole("dialog").getByRole("button", { name: "나가기" }).click();
  await expect(page).toHaveURL("/classrooms/2");
  await page.goBack();
  await expect(page).toHaveURL("/");
});

test("교사 화면에서 오류가 나면 교사 첫 화면으로 갈 수 있다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page, "teacher");
  const stubs: Record<string, unknown> = { ...TEACHER };
  await mockApi(page, stubs);
  await signInTeacher(page);
  await expect(page.getByText("5반").first()).toBeVisible();

  stubs["/api/v1/teacher/classrooms"] = BROKEN;
  await page.goto("/teacher/classrooms/2");
  await expect(errorTitle(page)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("evidence-1-교사-오류.png") });

  stubs["/api/v1/teacher/classrooms"] = TEACHER_CLASSROOMS;
  await button(page, "처음 화면으로").click();
  await expect(page).toHaveURL("/teacher");
  await expect(page.getByText("5반").first()).toBeVisible();
});

test("없는 주소로 들어오면 역할에 맞는 첫 화면으로 갈 수 있다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, TEACHER);
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "없는 주소예요" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("evidence-1-없는-주소.png") });
  const home = page.getByRole("link", { name: "처음 화면으로 가기" });
  await expect(home).toHaveAttribute("href", "/");

  await signInTeacher(page);
  await page.goto("/no-such-page");
  await expect(home).toHaveAttribute("href", "/teacher");
  await home.click();
  await expect(page).toHaveURL("/teacher");
});

test("저장 공간이 막힌 브라우저에서도 홈이 열리고 확인한 결과는 다시 뜨지 않는다", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });
  });
  await signInCookie(page);
  await mockSupabaseAuth(page);
  await mockApi(page, STUDENT);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();

  const result = page.getByRole("region", { name: "새 결과가 나왔어요" });
  await result.getByRole("button", { name: "닫기" }).click();
  await expect(result).toHaveCount(0);
  await page.getByRole("link", { name: "마이", exact: true }).click();
  await expect(page).toHaveURL("/mypage");
  await page.getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();
  await expect(result).toHaveCount(0);
});
