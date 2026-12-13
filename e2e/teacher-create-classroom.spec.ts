// 반 만들기는 학년도·학년·과목·반 번호를 고른다.
// 고른 학년도·학년·과목의 수업이 이미 있으면 거기에 붙이고, 없으면 수업부터 만든다.

import { expect, test, type Page, type Request } from "@playwright/test";

import {
  TEACHER_MYPAGE,
  TEACHER_MYPAGE_TWO_YEARS,
  mockApi,
  mockSupabaseAuth,
  signInAsTeacher,
  teacherStubs,
} from "./fixtures";

const SUBJECTS = [
  { id: 251, schoolLevel: "MIDDLE", name: "과학" },
  { id: 252, schoolLevel: "MIDDLE", name: "국어" },
];

// 학년도 기본값이 오늘 날짜에 따라 달라지므로 시각을 고정한다(fixture 수업은 2026학년도).
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00+09:00"));
});

const posts = (page: Page) => {
  const list: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/api/v1/teacher/")) {
      list.push(request);
    }
  });
  return list;
};

const pick = async (page: Page, label: string, option: string) => {
  await page.getByRole("dialog").getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

const openDialog = async (page: Page) => {
  await page.getByRole("button", { name: "반 만들기" }).first().click();
  await expect(page.getByRole("dialog", { name: "반 만들기" })).toBeVisible();
};

test("이미 있는 학년·과목을 고르면 그 수업에 반만 더한다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/subjects": SUBJECTS,
      "/api/v1/teacher/classrooms": { id: 3 },
    }),
  );
  const sent = posts(page);
  await signInAsTeacher(page);
  await openDialog(page);

  await expect(page.getByRole("dialog").getByText("수업", { exact: true })).toHaveCount(0);
  await pick(page, "학년", "3학년");
  await pick(page, "과목", "과학");
  // 3학년 과학에는 5반이 이미 있다.
  await page.getByRole("dialog").getByRole("combobox", { name: "반", exact: true }).click();
  await expect(page.getByRole("option", { name: "5반", exact: true })).toHaveCount(0);
  await page.getByRole("option", { name: "6반", exact: true }).click();
  await page.getByRole("button", { name: "만들기", exact: true }).click();

  await expect.poll(() => sent.length).toBe(1);
  expect(new URL(sent[0].url()).pathname).toBe("/api/v1/teacher/classrooms");
  expect(sent[0].postDataJSON()).toEqual({ courseId: 2, classNo: 6 });
});

test("처음 고르는 학년·과목이면 수업을 만든 뒤 반을 만든다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/subjects": SUBJECTS,
      "/api/v1/teacher/courses": { id: 7 },
      "/api/v1/teacher/classrooms": { id: 3 },
    }),
  );
  const sent = posts(page);
  await signInAsTeacher(page);
  await openDialog(page);

  await pick(page, "학년", "2학년");
  await pick(page, "과목", "국어");
  await pick(page, "반", "1반");
  await page.getByRole("button", { name: "만들기", exact: true }).click();

  await expect.poll(() => sent.length).toBe(2);
  expect(sent[0].postDataJSON()).toEqual({ schoolId: 1, schoolYear: 2026, grade: 2, subjectId: 252 });
  expect(sent[1].postDataJSON()).toEqual({ courseId: 7, classNo: 1 });
});

test("서버의 입력값 오류는 필드 이름 없이 안내한다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs({ "/api/v1/teacher/subjects": SUBJECTS }));
  await page.route("**/api/v1/teacher/courses", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            status: 400,
            title: "Bad Request",
            detail: "schoolId: 널이어서는 안됩니다",
            code: "INVALID_VALUE",
          }),
        })
      : route.fallback(),
  );
  await signInAsTeacher(page);
  await openDialog(page);

  await pick(page, "학년", "2학년");
  await pick(page, "과목", "국어");
  await pick(page, "반", "1반");
  await page.getByRole("button", { name: "만들기", exact: true }).click();

  await expect(page.getByRole("dialog").getByText("입력한 내용을 다시 확인해 주세요.")).toBeVisible();
  await expect(page.getByText(/schoolId/)).toHaveCount(0);
});

test("학교급이 정해지지 않은 학교(특수·각종)는 학교급을 먼저 고르고, 그 학교급의 과목과 학년이 나온다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/mypage": {
        ...TEACHER_MYPAGE,
        profile: { ...TEACHER_MYPAGE.profile, schoolKind: "SPECIAL", schoolLevel: null },
      },
      "/api/v1/teacher/subjects": [{ id: 301, schoolLevel: "ELEMENTARY", name: "슬기로운 생활" }],
    }),
  );
  await signInAsTeacher(page);
  await openDialog(page);

  const subjects = page.waitForRequest(
    (r) => r.url().includes("/api/v1/teacher/subjects") && r.url().includes("schoolLevel=ELEMENTARY"),
  );
  await pick(page, "학교급", "초등");
  await subjects;

  // 초등은 6학년까지 있다.
  await page.getByRole("dialog").getByRole("combobox", { name: "학년", exact: true }).click();
  await expect(page.getByRole("option", { name: "6학년", exact: true })).toBeVisible();
});

test("학년이나 과목을 바꿔도 반 번호는 남고, 새 수업에서 이미 쓰는 번호일 때만 비운다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs({ "/api/v1/teacher/subjects": SUBJECTS }));
  await signInAsTeacher(page);
  await openDialog(page);

  const classNo = page.getByRole("dialog").getByRole("combobox", { name: "반", exact: true });
  await pick(page, "학년", "2학년");
  await pick(page, "과목", "국어");
  await pick(page, "반", "5반");

  // 2학년 국어에서 3학년 국어로 바꿔도 5반은 그대로다.
  await pick(page, "학년", "3학년");
  await expect(classNo).toHaveText(/5반/);

  // 3학년 과학에는 5반이 이미 있어서 그때만 비운다.
  await pick(page, "과목", "과학");
  await expect(classNo).not.toHaveText(/5반/);

  await pick(page, "반", "7반");
  await pick(page, "과목", "국어");
  await expect(classNo).toHaveText(/7반/);
});

const dialogYear = (page: Page) =>
  page.getByRole("dialog").getByRole("combobox", { name: "학년도", exact: true });

test("학년도 기본값은 오늘의 학년도이고 1~2월은 전년도다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(page, teacherStubs({ "/api/v1/teacher/subjects": SUBJECTS }));
  await signInAsTeacher(page);

  // 서울 시간 기준이라 브라우저 시간대(UTC)로는 아직 전날·전월인 시각으로 확인한다.
  await page.clock.setFixedTime(new Date("2027-02-28T16:00:00Z"));
  await openDialog(page);
  await expect(dialogYear(page)).toContainText("2027학년도");
  await page.keyboard.press("Escape");

  await page.clock.setFixedTime(new Date("2027-02-10T12:00:00+09:00"));
  await page.reload();
  await openDialog(page);
  await expect(dialogYear(page)).toContainText("2026학년도");
  await page.keyboard.press("Escape");

  await page.clock.setFixedTime(new Date("2027-03-02T12:00:00+09:00"));
  await page.reload();
  await openDialog(page);
  await expect(dialogYear(page)).toContainText("2027학년도");

  await dialogYear(page).click();
  await expect(page.getByRole("option")).toHaveText(["2026학년도", "2027학년도", "2028학년도"]);
});

test("고른 학년도가 수업 만들기 요청에 실린다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/subjects": SUBJECTS,
      "/api/v1/teacher/courses": { id: 7 },
      "/api/v1/teacher/classrooms": { id: 3 },
    }),
  );
  const sent = posts(page);
  await signInAsTeacher(page);
  await openDialog(page);

  await pick(page, "학년도", "2027학년도");
  await pick(page, "학년", "3학년");
  await pick(page, "과목", "과학");
  await pick(page, "반", "5반");
  await page.getByRole("button", { name: "만들기", exact: true }).click();

  await expect.poll(() => sent.length).toBe(2);
  expect(sent[0].postDataJSON()).toEqual({ schoolId: 1, schoolYear: 2027, grade: 3, subjectId: 251 });
  expect(sent[1].postDataJSON()).toEqual({ courseId: 7, classNo: 5 });
});

test("학년도가 다르면 같은 학년·과목이어도 새 수업을 만들고, 같으면 그 수업에 반만 더한다", async ({ page }) => {
  await mockSupabaseAuth(page, "teacher");
  await mockApi(
    page,
    teacherStubs({
      "/api/v1/teacher/mypage": TEACHER_MYPAGE_TWO_YEARS,
      "/api/v1/teacher/subjects": SUBJECTS,
      "/api/v1/teacher/courses": { id: 7 },
      "/api/v1/teacher/classrooms": { id: 3 },
    }),
  );
  const sent = posts(page);
  await signInAsTeacher(page);

  // 2025학년도 3학년 과학(id 3)에 반을 더한다. 1반은 이미 있다.
  await openDialog(page);
  await pick(page, "학년도", "2025학년도");
  await pick(page, "학년", "3학년");
  await pick(page, "과목", "과학");
  await page.getByRole("dialog").getByRole("combobox", { name: "반", exact: true }).click();
  await expect(page.getByRole("option", { name: "1반", exact: true })).toHaveCount(0);
  await page.getByRole("option", { name: "2반", exact: true }).click();
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0].postDataJSON()).toEqual({ courseId: 3, classNo: 2 });

  // 2027학년도 3학년 과학은 없으므로 수업부터 만든다.
  await page.reload();
  await openDialog(page);
  await pick(page, "학년도", "2027학년도");
  await pick(page, "학년", "3학년");
  await pick(page, "과목", "과학");
  await pick(page, "반", "5반");
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect.poll(() => sent.length).toBe(3);
  expect(sent[1].postDataJSON()).toEqual({ schoolId: 1, schoolYear: 2027, grade: 3, subjectId: 251 });
  expect(sent[2].postDataJSON()).toEqual({ courseId: 7, classNo: 5 });
});
