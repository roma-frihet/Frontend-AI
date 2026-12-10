// 관리자는 교사 가입 신청을 승인·반려하고, 교사·학생 계정과 문제를 관리한다.
// 관리자는 교사 로그인으로 들어오고, 토큰의 role이 admin이면 관리자 화면으로 간다.

import { expect, test, type Page } from "@playwright/test";

import { SCHOOL_STUBS, mockApi, mockBannedSignIn, mockSupabaseAuth, pickSchool } from "./fixtures";

const page1 = <T,>(content: T[]) => ({
  content,
  pageInfo: { page: 0, size: 20, totalElements: content.length, totalPages: 1, hasNext: false },
});

const APPLICATIONS = page1([
  {
    id: 7,
    userId: "u-7",
    email: "new@example.com",
    schoolId: 1,
    schoolName: "다원중학교",
    name: "새 선생님",
    status: "PENDING",
    rejectReason: null,
    emailVerifiedAt: null,
    reviewedAt: null,
    createdAt: "2026-11-27T09:00:00+09:00",
  },
]);

const TEACHERS = page1([
  {
    userId: "t-1",
    name: "김선생",
    schoolId: 1,
    schoolName: "다원중학교",
    email: "kim@example.com",
    applicationId: 3,
    status: "APPROVED",
    courseCount: 2,
    createdAt: "2026-11-01T09:00:00+09:00",
    isSuspended: false,
  },
  {
    userId: "t-2",
    name: "박선생",
    schoolId: 1,
    schoolName: "다원중학교",
    email: "park@example.com",
    applicationId: 4,
    status: "REVOKED",
    courseCount: 0,
    createdAt: "2026-11-02T09:00:00+09:00",
    isSuspended: false,
  },
]);

const STUDENTS = page1([
  {
    userId: "s-1",
    schoolId: 1,
    schoolName: "다원중학교",
    grade: 3,
    classNumber: 1,
    seatNumber: 1,
    studentNumber: "30101",
    name: "이서연",
    mustChangePassword: false,
    createdAt: "2026-11-03T09:00:00+09:00",
    isSuspended: true,
  },
]);

const QUESTIONS = page1([
  {
    questionId: 11,
    courseId: 1,
    teacherUserId: "t-1",
    teacherName: "김선생",
    schoolName: "다원중학교",
    grade: 3,
    subjectName: "과학",
    lessonNumber: 1,
    lessonTitle: "광합성",
    type: "MULTIPLE_CHOICE",
    content: "광합성이 일어나는 세포 소기관은?",
    hasImage: false,
    createdAt: "2026-11-05T09:00:00+09:00",
  },
]);

const SCHOOL_ROWS = page1([
  {
    id: 1,
    officeCode: "J10",
    officeName: "경기도교육청",
    schoolCode: "7679399",
    name: "다원중학교",
    kind: "MIDDLE",
    region: "경기도",
    address: "경기도 화성시 동탄",
    syncedAt: "2026-12-06T03:00:12+09:00",
    teacherCount: 3,
    studentCount: 12,
    isClosed: false,
  },
  {
    id: 2,
    officeCode: "J10",
    officeName: "경기도교육청",
    schoolCode: "7679400",
    name: "다원초등학교",
    kind: "ELEMENTARY",
    region: "경기도",
    address: null,
    syncedAt: "2026-12-06T03:00:12+09:00",
    teacherCount: 0,
    studentCount: 0,
    isClosed: false,
  },
]);

const adminStubs = {
  "/api/v1/admin/schools": SCHOOL_ROWS,
  "/api/v1/admin/schools/regions": ["경기도", "서울특별시"],
  "/api/v1/admin/teacher-applications": APPLICATIONS,
  "/api/v1/admin/teachers": TEACHERS,
  "/api/v1/admin/students": STUDENTS,
  "/api/v1/admin/students/s-1/password-reset": { temporaryPassword: "483920" },
  "/api/v1/admin/questions": QUESTIONS,
  "/api/v1/admin/users": {},
  ...SCHOOL_STUBS,
};

const signInAsAdmin = async (page: Page) => {
  await mockSupabaseAuth(page, "admin");
  await mockApi(page, adminStubs);
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("admin@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL("/admin");
};

const request = (page: Page, method: string, path: string) =>
  page.waitForRequest((r) => r.method() === method && new URL(r.url()).pathname === path);

test("관리자로 로그인하면 대기 중인 신청을 보고 승인한다", async ({ page }) => {
  await signInAsAdmin(page);

  const list = page.getByRole("region", { name: "교사 가입 신청 목록" });
  await expect(list.getByText("새 선생님")).toBeVisible();

  const approve = request(page, "POST", "/api/v1/admin/teacher-applications/7/approve");
  await list.getByRole("button", { name: "승인" }).click();
  await approve;
});

test("반려할 때 사유를 받아 보낸다", async ({ page }) => {
  await signInAsAdmin(page);

  await page
    .getByRole("region", { name: "교사 가입 신청 목록" })
    .getByRole("button", { name: "반려" })
    .click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "반려" });
  await expect(confirm).toBeDisabled();

  await dialog.getByLabel("반려 사유").fill("학교 이메일로 다시 신청해 주세요.");
  const reject = request(page, "POST", "/api/v1/admin/teacher-applications/7/reject");
  await confirm.click();
  expect((await reject).postDataJSON()).toEqual({ reason: "학교 이메일로 다시 신청해 주세요." });
});

test("교사 권한을 해제하고, 해제된 교사는 다시 승인한다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.getByRole("link", { name: "교사" }).click();

  const list = page.getByRole("region", { name: "교사 목록" });
  const kim = list.getByRole("row", { name: /김선생/ });
  await kim.getByRole("button", { name: "권한 해제" }).click();
  await expect(page.getByRole("dialog")).toContainText("최대 1시간");
  const revoke = request(page, "POST", "/api/v1/admin/teachers/t-1/revoke");
  await page.getByRole("dialog").getByRole("button", { name: "권한 해제" }).click();
  await revoke;

  const approve = request(page, "POST", "/api/v1/admin/teacher-applications/4/approve");
  await list.getByRole("row", { name: /박선생/ }).getByRole("button", { name: "다시 승인" }).click();
  await approve;
});

test("교사 계정을 사유와 함께 정지한다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.getByRole("link", { name: "교사" }).click();

  await page.getByRole("row", { name: /김선생/ }).getByRole("button", { name: "정지" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("정지 사유").fill("부적절한 문제 반복 등록");
  const suspend = request(page, "PUT", "/api/v1/admin/users/t-1/suspension");
  await dialog.getByRole("button", { name: "정지" }).click();
  expect((await suspend).postDataJSON()).toEqual({ reason: "부적절한 문제 반복 등록" });
});

test("교사 목록에서 그 교사의 문제만 볼 수 있다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.getByRole("link", { name: "교사" }).click();

  const questions = page.waitForRequest(
    (r) => r.url().includes("/api/v1/admin/questions") && r.url().includes("teacherUserId=t-1"),
  );
  await page.getByRole("row", { name: /김선생/ }).getByRole("link", { name: "문제 보기" }).click();
  await questions;
  await expect(page.getByText("선생님이 만든 문제만 보고 있어요")).toBeVisible();
});

test("학생 비밀번호를 초기화하면 임시 비밀번호를 한 번 보여 주고, 정지를 풀 수 있다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.getByRole("link", { name: "학생" }).click();

  const row = page.getByRole("row", { name: /이서연/ });
  await expect(row.getByText("정지", { exact: true })).toBeVisible();

  await row.getByRole("button", { name: "비밀번호 초기화" }).click();
  const reset = request(page, "POST", "/api/v1/admin/students/s-1/password-reset");
  await page.getByRole("dialog").getByRole("button", { name: "초기화" }).click();
  await reset;
  await expect(page.getByText("483920")).toBeVisible();

  await row.getByRole("button", { name: "정지 풀기" }).click();
  const unsuspend = request(page, "DELETE", "/api/v1/admin/users/s-1/suspension");
  await page.getByRole("dialog").getByRole("button", { name: "정지 풀기" }).click();
  await unsuspend;
});

test("문제 화면에서 학교로 거르고, 교사를 이메일로 찾아 그 교사의 문제만 본다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.getByRole("link", { name: "문제" }).click();

  const bySchool = page.waitForRequest(
    (r) => r.url().includes("/api/v1/admin/questions") && r.url().includes("schoolId=1"),
  );
  await page.getByRole("button", { name: "학교 고르기" }).click();
  await pickSchool(page);
  await bySchool;

  await page.getByRole("button", { name: "교사 고르기" }).click();
  const dialog = page.getByRole("dialog");
  const search = page.waitForRequest(
    (r) =>
      r.url().includes("/api/v1/admin/teachers") &&
      r.url().includes("keyword=kim%40example.com") &&
      r.url().includes("schoolId=1"),
  );
  await dialog.getByRole("searchbox", { name: "교사 찾기" }).fill("kim@example.com");
  await dialog.getByRole("button", { name: "찾기" }).click();
  await search;

  const byTeacher = page.waitForRequest(
    (r) => r.url().includes("/api/v1/admin/questions") && r.url().includes("teacherUserId=t-1"),
  );
  await dialog.getByRole("button", { name: /김선생/ }).click();
  await byTeacher;
  await expect(page.getByText("선생님이 만든 문제만 보고 있어요")).toBeVisible();
  await expect(page.getByRole("button", { name: "다른 교사 고르기" })).toBeVisible();
});

test("문제를 지울 때 한 번 더 묻는다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.getByRole("link", { name: "문제" }).click();

  await page.getByRole("button", { name: "광합성이 일어나는 세포 소기관은? 삭제" }).click();
  await expect(page.getByRole("dialog")).toContainText("1차시 광합성");
  const remove = request(page, "DELETE", "/api/v1/admin/questions/11");
  await page.getByRole("dialog").getByRole("button", { name: "삭제" }).click();
  await remove;
});

test("다른 계정으로 로그인한 채 관리자 화면에 오면 어느 계정인지 알리고 다시 로그인하게 한다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, { "/api/v1/teacher-applications/me": { application: null } });
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("applicant@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();
  await page.waitForURL("/teacher/apply");

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "관리자 계정이 아니에요" })).toBeVisible();
  await expect(page.getByText("applicant@example.com으로 로그인돼 있어요")).toBeVisible();
  // 조용히 다른 화면으로 보내지 않는다.
  await expect(page).toHaveURL("/admin");

  await page.getByRole("button", { name: "로그아웃하고 다시 로그인" }).click();
  await expect(page).toHaveURL("/teacher/login");
});

test("교사·관리자 로그인에서 정지된 계정이면 정지됐다고 알려 준다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockBannedSignIn(page);
  await page.goto("/teacher/login");
  await page.getByLabel("이메일").fill("kim@example.com");
  await page.getByLabel("비밀번호").fill("test1234");
  await page.getByRole("button", { name: "로그인" }).click();

  await expect(page.getByText("이용이 정지된 계정이에요. 관리자에게 문의해 주세요.")).toBeVisible();
  await expect(page).toHaveURL("/teacher/login");
});

for (const [menu, path, region] of [
  ["교사", "/api/v1/admin/teachers", "교사 목록"],
  ["학생", "/api/v1/admin/students", "학생 목록"],
] as const) {
  test(`${menu} 목록을 학교로 거르고, 새로고침해도 그 학교가 남는다`, async ({ page }) => {
    await signInAsAdmin(page);
    await page.getByRole("link", { name: menu, exact: true }).click();
    await page.getByRole("region", { name: region }).waitFor();

    const bySchool = page.waitForRequest(
      (r) => new URL(r.url()).pathname === path && r.url().includes("schoolId=1"),
    );
    await page.getByRole("button", { name: "학교 고르기" }).click();
    await pickSchool(page);
    await bySchool;
    await expect(page).toHaveURL(/school=1/);

    const again = page.waitForRequest(
      (r) => new URL(r.url()).pathname === path && r.url().includes("schoolId=1"),
    );
    await page.reload();
    await again;
    await expect(page.getByRole("button", { name: "다원중학교 거르기 풀기" })).toBeVisible();

    await page.getByRole("button", { name: "다원중학교 거르기 풀기" }).click();
    await expect(page).not.toHaveURL(/school=/);
  });
}

test("학교 목록에서 마지막 동기화 결과를 보고, 지금 동기화를 누르면 끝날 때까지 버튼이 꺼진다", async ({ page }) => {
  await signInAsAdmin(page);
  const latest = {
    trigger: "SCHEDULER",
    status: "SUCCEEDED",
    fetchedCount: 12591,
    createdCount: 12,
    closedCount: 3,
    errorMessage: null,
    startedAt: "2026-12-06T03:00:00+09:00",
    finishedAt: "2026-12-06T03:00:12+09:00",
  };
  let release: () => void = () => {};
  const done = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/admin/schools/sync", async (route) => {
    if (route.request().method() === "POST") {
      await done;
      return route.fulfill({ contentType: "application/json", body: JSON.stringify(latest) });
    }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ latest }) });
  });

  await page.getByRole("link", { name: "학교 목록" }).click();
  await expect(page.getByText(/자동으로\s+맞췄어요/)).toBeVisible();
  await expect(page.getByText("12,591곳")).toBeVisible();

  await page.getByRole("button", { name: "지금 동기화" }).click();
  await expect(page.getByRole("button", { name: "동기화하는 중…" })).toBeDisabled();
  release();
  await expect(page.getByRole("button", { name: "지금 동기화" })).toBeEnabled();
});

test("동기화가 이미 도는 중이면 서버 안내를 보여 준다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.route("**/api/v1/admin/schools/sync", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            status: 409,
            code: "SC004",
            title: "SCHOOL_SYNC_RUNNING",
            detail: "이미 학교 목록을 동기화하고 있어요.",
          }),
        })
      : route.fulfill({ contentType: "application/json", body: JSON.stringify({ latest: null }) }),
  );

  await page.getByRole("link", { name: "학교 목록" }).click();
  await expect(page.getByText("아직 동기화한 적이 없어요.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "지금 동기화" }).click();
  await expect(page.getByText("이미 학교 목록을 동기화하고 있어요.")).toBeVisible();
});

test("학교 목록을 폐교 여부·지역·학교급·이름으로 거르고, 교사 수를 누르면 그 학교 교사 목록으로 간다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.route("**/api/v1/admin/schools/sync", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({ latest: null }) }),
  );
  await page.getByRole("link", { name: "학교 목록" }).click();

  const table = page.getByRole("region", { name: "학교 목록" });
  await expect(table.getByText("다원중학교")).toBeVisible();

  // 기본은 운영 중인 학교만 부르고, 폐교 포함을 켜면 그 조건을 뺀다.
  const withClosed = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/admin/schools" && !r.url().includes("closed="),
  );
  await page.getByRole("button", { name: "폐교 포함" }).click();
  await withClosed;
  // 사람이 없는 학교는 링크 없이 0만 보인다.
  await expect(table.getByRole("row", { name: /다원초등학교/ }).getByRole("link")).toHaveCount(0);

  const byRegion = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/admin/schools" && r.url().includes("region="),
  );
  await page.locator("#admin-school-region").click();
  await page.getByRole("option", { name: "경기도" }).click();
  await byRegion;

  const byKeyword = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/admin/schools" && r.url().includes("keyword="),
  );
  await page.getByRole("searchbox", { name: "학교 이름으로 찾기" }).fill("다원");
  await page.getByRole("button", { name: "찾기" }).click();
  await byKeyword;

  const teachers = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/v1/admin/teachers" && r.url().includes("schoolId=1"),
  );
  await table.getByRole("link", { name: "다원중학교 교사 3명 보기" }).click();
  await teachers;
  await expect(page).toHaveURL(/\/admin\/teachers\?school=1/);
});

test("다른 관리자가 동기화하는 중이면 버튼을 막고 받는 중이라고 보여 준다", async ({ page }) => {
  await signInAsAdmin(page);
  await page.route("**/api/v1/admin/schools/sync", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        latest: {
          trigger: "ADMIN",
          status: "RUNNING",
          fetchedCount: 0,
          createdCount: 0,
          closedCount: 0,
          errorMessage: null,
          startedAt: "2026-12-10T10:00:00+09:00",
          finishedAt: null,
        },
      }),
    }),
  );

  await page.getByRole("link", { name: "학교 목록" }).click();
  await expect(page.getByText(/다른 관리자가.*받는 중이에요/)).toBeVisible();
  await expect(page.getByRole("button", { name: "동기화하는 중…" })).toBeDisabled();
});
