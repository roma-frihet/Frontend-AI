// 한 기기를 여러 사람이 이어서 쓴다. 앞 사람이 적은 값과 앞 사람의 정보가 다음 사람에게 보이면 안 된다.
//
// 떠난 화면은 세 개까지 숨은 채 상태를 유지한다(cacheComponents). 새로고침하거나 화면을 더 거치면
// 문제가 가려지므로, 여기서는 첫 진입 말고는 page.goto를 쓰지 않는다.

import { expect, test, type Page, type Route } from "@playwright/test";

import { MEMBERSHIPS, REPORT, SCHOOL_STUBS, mockApi, mockSupabaseAuth, pickSchool } from "./fixtures";

const profileOf = (name: string, extra: object = {}) => ({
  profile: {
    schoolId: 1,
    schoolName: "다원중학교",
    loginId: "kim_01",
    grade: 3,
    classNumber: 5,
    seatNumber: 12,
    studentNumber: "30512",
    name,
    mustChangePassword: false,
    ...extra,
  },
});

const ME = "/api/v1/student-profiles/me";

/** 요청마다 다시 읽으므로 테스트가 stubs를 고치면 다음 응답부터 바뀐다. */
const openStudentApp = async (page: Page, extra: Record<string, unknown> = {}) => {
  const stubs: Record<string, unknown> = {
    ...SCHOOL_STUBS,
    [ME]: profileOf("김하늘"),
    "/api/v1/student-profiles/me/password": {},
    "POST /api/v1/student-profiles": {},
    "/api/v1/classroom-memberships": MEMBERSHIPS,
    "/api/v1/classrooms/2/report": REPORT,
    ...extra,
  };
  await mockSupabaseAuth(page);
  await mockApi(page, stubs);
  return stubs;
};

const main = (page: Page) => page.locator("main:visible");
const field = (page: Page, id: string) => page.locator(`#${id}:visible`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

/** 가입 1단계를 채우고 학교 단계로 간다. */
const fillAccountStep = async (page: Page, loginId = "kim_01") => {
  await field(page, "login-id").fill(loginId);
  await field(page, "password").fill("test1234");
  await field(page, "password-again").fill("test1234");
  await button(page, "다음").click();
};

const pickNumber = async (page: Page, seat = "12번") => {
  for (const [id, label] of [
    ["grade", "3학년"],
    ["class", "5반"],
    ["seat", seat],
  ]) {
    await field(page, id).click();
    await page.getByRole("option", { name: label, exact: true }).click();
  }
};

/** 아이디와 비밀번호를 채워 로그인을 누른다. */
const submitStudentLogin = async (page: Page, loginId = "kim_01") => {
  await field(page, "login-id").fill(loginId);
  await field(page, "password").fill("test1234");
  await button(page, "로그인").click();
};

const signInStudent = async (page: Page) => {
  await page.goto("/login");
  await submitStudentLogin(page);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: /김하늘 학생!/ })).toBeVisible();
};

const signOutStudent = async (page: Page) => {
  await link(page, "마이").click();
  await expect(page).toHaveURL("/mypage");
  await button(page, "로그아웃").click();
  await expect(page).toHaveURL("/login");
};

/** 로그아웃을 누르지 않고 세션만 사라진다. 다음 화면으로 옮기면 로그인으로 밀려난다. */
const loseSession = async (page: Page) => {
  await page.context().clearCookies();
  await link(page, "마이").click();
  await expect(page).toHaveURL("/login");
};

/** 새로고침 없이 로그인 화면으로 옮긴다. 앞 화면에도 같은 칸이 있어 옮겨진 것을 확인하고 나서 적는다. */
const openLogin = async (page: Page) => {
  await link(page, "로그인").click();
  await expect(page).toHaveURL(/\/login$/);
};

/** 숨은 화면까지 포함해 문서에 남은 비밀번호 칸의 값 */
const passwordsInDocument = (page: Page) =>
  page
    .locator('input[type="password"]')
    .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value).join(""));

const expectEmptyStudentLogin = async (page: Page) => {
  await expect(field(page, "login-id")).toHaveValue("");
  await expect(field(page, "password")).toHaveValue("");
  await expect(button(page, "로그인")).toBeDisabled();
};

/** 풀어 줄 때까지 응답을 붙잡는다. skip번은 그냥 보낸다. */
const holdApi = async (page: Page, path: string, skip = 0) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let seen = 0;
  let waiting = 0;
  await page.route(`**${path}`, async (route: Route) => {
    seen += 1;
    if (seen > skip) {
      waiting += 1;
      await held;
    }
    await route.fallback();
  });
  return { release, waiting: () => waiting };
};

for (const [how, leave] of [
  ["로그아웃하면", signOutStudent],
  ["세션이 끊기면", loseSession],
] as const) {
  test(`${how} 학생 로그인의 아이디와 비밀번호가 빈다`, async ({ page }, testInfo) => {
    await openStudentApp(page);
    await signInStudent(page);
    // 숨은 로그인 화면에도 비밀번호가 남지 않는다.
    await expect.poll(() => passwordsInDocument(page)).toBe("");

    await leave(page);
    await expectEmptyStudentLogin(page);
    await page.screenshot({ path: testInfo.outputPath("evidence-01-비어-있는-로그인.png") });
  });
}

for (const [how, fail] of [
  ["서버 오류로 실패해도", (route: Route) => route.fulfill({ status: 500, json: {} })],
  ["연결이 끊겨도", (route: Route) => route.abort()],
] as const) {
  test(`로그아웃 요청이 ${how} 이 기기에서는 로그아웃된다`, async ({ page }) => {
    await openStudentApp(page);
    await signInStudent(page);
    let requests = 0;
    await page.route("**/auth/v1/logout**", (route) => {
      requests += 1;
      return fail(route);
    });

    await signOutStudent(page);
    expect(requests).toBeGreaterThan(0);

    // 세션이 남았는지는 새로 열어야 드러난다.
    await page.goto("/");
    await expect(page).toHaveURL("/login");
  });
}

test("로그인에 실패하면 적은 값이 그대로 남는다", async ({ page }) => {
  await openStudentApp(page);
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({ error: "invalid_grant" }),
    }),
  );
  await page.goto("/login");
  await submitStudentLogin(page);

  await expect(page.getByText("아이디나 비밀번호가 맞지 않아요.")).toBeVisible();
  await expect(field(page, "login-id")).toHaveValue("kim_01");
  await expect(field(page, "password")).toHaveValue("test1234");
});

for (const [path, selector] of [
  ["/login", "#login-id"],
  ["/login", "#password"],
  ["/signup", "#login-id"],
  ["/teacher/login", "#password"],
  ["/teacher/signup", "#password"],
]) {
  test(`${path}: 화면이 뜨자마자 적은 값이 지워지지 않는다 (${selector})`, async ({ page }) => {
    await openStudentApp(page);
    // 개발 모드(StrictMode)는 처음 열 때 정리 함수를 한 번 더 부른다. 그 직전에 적은 값도 남아야 한다.
    // React가 칸에 붙는 순간 바로 적는다.
    await page.addInitScript((target) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        const input = document.querySelector<HTMLInputElement>(target);
        if (!input || !Object.keys(input).some((key) => key.startsWith("__reactProps"))) {
          port2.postMessage(null);
          return;
        }
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "ab");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.documentElement.dataset.typed = "true";
      };
      port2.postMessage(null);
    }, selector);
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-typed", "true");
    await page.waitForTimeout(500);
    await expect(page.locator(selector)).toHaveValue("ab");
  });
}

test("브라우저가 알리지 않고 채운 아이디와 비밀번호도 화면을 떠나면 지워진다", async ({ page }) => {
  await openStudentApp(page);
  await page.goto("/login");
  await expect(field(page, "password")).toBeVisible();
  // 자동 완성은 이벤트 없이 칸만 채울 때가 있다. 그러면 화면의 상태는 빈 값 그대로다.
  await field(page, "password").evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "autofilled");
  });
  await field(page, "login-id").evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "autofilled_id");
  });
  await expect(field(page, "password")).toHaveValue("autofilled");
  await expect(field(page, "login-id")).toHaveValue("autofilled_id");

  await link(page, "회원가입").click();
  await expect(page).toHaveURL("/signup");
  await link(page, "로그인").click();
  await expect(page).toHaveURL("/login");
  await expectEmptyStudentLogin(page);

  await page.goto("/teacher/login");
  await field(page, "password").evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "autofilled");
  });
  await expect(field(page, "password")).toHaveValue("autofilled");
  await link(page, "교사 계정 만들기").click();
  await expect(page).toHaveURL("/teacher/signup");
  await openLogin(page);
  await expect(field(page, "password")).toHaveValue("");
});

test("회원가입을 하다 떠나면 처음 단계로 돌아가고 적은 값이 남지 않는다", async ({ page }) => {
  await openStudentApp(page);
  await page.goto("/signup");
  await field(page, "login-id").fill("kim_01");
  await field(page, "password").fill("test1234");
  await field(page, "password-again").fill("test9999");
  await button(page, "다음").click();
  // 실패했을 때는 적은 값이 남는다.
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();
  await expect(field(page, "login-id")).toHaveValue("kim_01");
  await expect(field(page, "password")).toHaveValue("test1234");
  await expect(field(page, "password-again")).toHaveValue("test9999");

  await link(page, "로그인").click();
  await expect(page).toHaveURL("/login");
  await link(page, "회원가입").click();
  await expect(page).toHaveURL("/signup");

  await expect(page.getByText("비밀번호가 서로 달라요.").filter({ visible: true })).toHaveCount(0);
  await expect(field(page, "login-id")).toHaveValue("");
  await expect(field(page, "password")).toHaveValue("");
  await expect(field(page, "password-again")).toHaveValue("");

  await field(page, "login-id").fill("lee_02");
  await field(page, "password").fill("test1234");
  await field(page, "password-again").fill("test1234");
  await button(page, "다음").click();
  const search = page.getByRole("searchbox", { name: "학교 검색" });
  await expect(search).toHaveValue("");
  // 검색어만 적다 떠나도 남지 않는다.
  await search.fill("다원");
  await link(page, "로그인").click();
  await expect(page).toHaveURL("/login");
  await link(page, "회원가입").click();
  await expect(page).toHaveURL("/signup");
  await expect(field(page, "login-id")).toHaveValue("");
  await field(page, "login-id").fill("lee_02");
  await field(page, "password").fill("test1234");
  await field(page, "password-again").fill("test1234");
  await button(page, "다음").click();
  await expect(search).toHaveValue("");

  await pickSchool(page);
  await button(page, "다음").click();
  await expect(field(page, "grade")).toHaveText(/^학년/);
  await expect(field(page, "name")).toHaveValue("");
  await pickNumber(page);
  await field(page, "name").fill("이서준");
});

test("숨겼다 다시 보인 가입 화면에 이동 직후 바로 적어도 값이 지워지지 않는다", async ({ page }) => {
  await openStudentApp(page);
  await page.goto("/signup");
  await field(page, "login-id").fill("kim_01");
  await link(page, "로그인").click();
  await expect(page).toHaveURL("/login");

  // 이동이 끝났는지 기다리지 않고 바로 적는다. 늦게 도는 정리가 새로 적은 값을 지우면 여기서 드러난다.
  // 로그인 화면에도 같은 id의 칸이 있어, 가입 화면이 보이는 것만 기다리고 URL은 기다리지 않는다.
  await link(page, "회원가입").click();
  await expect(page.getByRole("heading", { name: "학생 회원가입" }).filter({ visible: true })).toBeVisible();
  await field(page, "login-id").fill("lee_02");
  await page.waitForTimeout(500);
  await expect(field(page, "login-id")).toHaveValue("lee_02");
});

test("새 비밀번호를 적다 떠나면 적은 값이 남지 않는다", async ({ page }) => {
  await openStudentApp(page, { [ME]: profileOf("김하늘", { mustChangePassword: true }) });
  await page.goto("/signup");
  await openLogin(page);
  await submitStudentLogin(page);
  await expect(page).toHaveURL("/password");
  await field(page, "password").fill("newpass1");
  await field(page, "password-again").fill("newpass2");
  await button(page, "비밀번호 바꾸고 시작하기").click();
  await expect(page.getByText("비밀번호가 서로 달라요.")).toBeVisible();
  await expect(field(page, "password")).toHaveValue("newpass1");

  await page.goBack();
  await expect(page).toHaveURL("/signup");
  await page.goForward();
  await expect(page).toHaveURL("/password");
  await expect(field(page, "password")).toHaveValue("");
  await expect(field(page, "password-again")).toHaveValue("");
  await expect(page.getByText("비밀번호가 서로 달라요.").filter({ visible: true })).toHaveCount(0);
});

test("마이페이지에서 비밀번호를 적다 로그아웃하면 다음 학생에게는 닫혀 있다", async ({ page }, testInfo) => {
  const stubs = await openStudentApp(page);
  await signInStudent(page);
  await link(page, "마이").click();
  await button(page, "비밀번호 바꾸기").click();
  await field(page, "password").fill("newpass1");
  await field(page, "password-again").fill("newpass1");
  await button(page, "로그아웃").click();
  await expect(page).toHaveURL("/login");
  await expect.poll(() => passwordsInDocument(page)).toBe("");

  stubs[ME] = profileOf("이서준");
  await submitStudentLogin(page);
  await expect(page).toHaveURL("/");
  await link(page, "마이").click();
  await expect(page).toHaveURL("/mypage");
  await expect(main(page).getByText("이서준")).toBeVisible();
  await expect(button(page, "비밀번호 바꾸기")).toBeVisible();
  await expect(field(page, "password")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("evidence-02-다음-학생의-마이.png") });
});

test("비밀번호를 바꿨다는 문구는 화면을 떠나면 사라지고, 떠난 뒤 온 응답으로도 생기지 않는다", async ({ page }) => {
  await openStudentApp(page);
  await signInStudent(page);
  const done = page.getByText("비밀번호를 바꿨어요.", { exact: false }).filter({ visible: true });
  const change = async () => {
    await button(page, "비밀번호 바꾸기").click();
    await field(page, "password").fill("newpass1");
    await field(page, "password-again").fill("newpass1");
    await button(page, "비밀번호 바꾸기").click();
  };
  const comeBack = async () => {
    await link(page, "홈").click();
    await expect(page).toHaveURL("/");
  };

  await link(page, "마이").click();
  await change();
  await expect(done).toBeVisible();
  await comeBack();
  await link(page, "마이").click();
  await expect(button(page, "비밀번호 바꾸기")).toBeVisible();
  await expect(done).toHaveCount(0);

  const held = await holdApi(page, "/api/v1/student-profiles/me/password");
  await change();
  await expect.poll(held.waiting).toBe(1);
  await comeBack();
  const response = page.waitForResponse("**/api/v1/student-profiles/me/password");
  held.release();
  await response;
  await page.waitForTimeout(300);
  await link(page, "마이").click();
  await expect(button(page, "비밀번호 바꾸기")).toBeVisible();
  await expect(done).toHaveCount(0);
});

const NEXT_MEMBERSHIPS = [{ ...MEMBERSHIPS[0], id: 9, classroomId: 7, subjectName: "수학", classNo: 2 }];

for (const how of ["로그인", "가입"] as const) {
  test(`세션이 끊긴 뒤 다른 학생이 ${how}하면 응답을 기다리는 동안에도 앞 학생이 보이지 않는다`, async ({ page }) => {
    const stubs = await openStudentApp(page);
    await signInStudent(page);
    await loseSession(page);

    stubs[ME] = profileOf("이서준");
    stubs["/api/v1/classroom-memberships"] = NEXT_MEMBERSHIPS;
    stubs["/api/v1/classrooms/7/report"] = { ...REPORT, classroomId: 7, subjectName: "수학", classNo: 2, openLesson: null };
    // 로그인 화면이 갈 곳을 정하려고 부르는 첫 응답은 보내고, 홈이 부르는 것부터 붙잡는다.
    const profile = await holdApi(page, ME, how === "로그인" ? 1 : 0);
    const classrooms = await holdApi(page, "/api/v1/classroom-memberships");

    if (how === "로그인") {
      await submitStudentLogin(page, "lee_02");
    } else {
      await link(page, "회원가입").click();
      await expect(page).toHaveURL("/signup");
      await fillAccountStep(page, "lee_02");
      await pickSchool(page);
      await button(page, "다음").click();
      await pickNumber(page, "13번");
      await field(page, "name").fill("이서준");
      await button(page, "가입하기").click();
    }

    await expect(page).toHaveURL("/");
    await expect(page.getByRole("heading", { level: 1, name: /학생!/ })).toBeVisible();
    await expect.poll(profile.waiting).toBe(1);
    await expect.poll(classrooms.waiting).toBe(1);
    await expect(main(page)).not.toContainText("김하늘");
    await expect(main(page)).not.toContainText("과학");
    await expect(link(page, "김하늘 마이페이지")).toHaveCount(0);

    profile.release();
    classrooms.release();
    await expect(page.getByRole("heading", { level: 1, name: /이서준 학생!/ })).toBeVisible();
    await link(page, "마이").click();
    await expect(main(page).getByText("3학년 수학 2반")).toBeVisible();
    await expect(main(page)).not.toContainText("김하늘");
    await expect(main(page)).not.toContainText("과학");
  });
}

test("이름을 적다 떠나면 다음 학생의 가입 정보 화면에 앞 학생의 이름과 아이디가 없다", async ({ page }) => {
  await openStudentApp(page, { [ME]: { profile: null } });
  await page.goto("/signup");
  await openLogin(page);
  await submitStudentLogin(page);
  await expect(page).toHaveURL("/signup/profile");
  await pickSchool(page);
  await pickNumber(page);
  await field(page, "name").fill("김하늘");
  await expect(main(page)).toContainText("kim_01");

  await page.goBack();
  await expect(page).toHaveURL("/signup");
  await openLogin(page);
  await submitStudentLogin(page, "lee_02");
  await expect(page).toHaveURL("/signup/profile");
  await expect(main(page)).toContainText("lee_02");
  await expect(main(page)).not.toContainText("kim_01");
  await expect(field(page, "name")).toHaveValue("");
  await expect(field(page, "grade")).toHaveText(/^학년/);
  await expect(page.getByRole("searchbox", { name: "학교 검색" })).toHaveValue("");
});

// --- 교사 ---

const application = (name: string) => ({
  application: {
    id: 7,
    email: "first@example.com",
    schoolId: 1,
    schoolName: "다원중학교",
    name,
    status: "PENDING",
    rejectReason: null,
    createdAt: "2026-11-28T09:00:00+09:00",
  },
});

const APPLICATION_ME = "/api/v1/teacher-applications/me";

const fillTeacherLogin = async (page: Page, email: string) => {
  await field(page, "email").fill(email);
  await field(page, "password").fill("test1234");
  await button(page, "로그인").click();
};

const fillTeacherSignup = async (page: Page, email: string) => {
  await field(page, "email").fill(email);
  await field(page, "password").fill("test1234");
  await field(page, "password-confirm").fill("test1234");
  await button(page, "계정 만들기").click();
};

test("승인 전 교사가 로그아웃하면 교사 로그인이 비어 있다", async ({ page }, testInfo) => {
  await mockSupabaseAuth(page);
  await mockApi(page, { [APPLICATION_ME]: application("첫 선생님") });
  await page.goto("/teacher/login");
  await fillTeacherLogin(page, "first@example.com");
  await expect(page).toHaveURL("/teacher/apply");
  await expect(page.getByText("첫 선생님", { exact: true })).toBeVisible();
  await expect.poll(() => passwordsInDocument(page)).toBe("");

  await button(page, "로그아웃").click();
  await expect(page).toHaveURL("/teacher/login");
  await expect(field(page, "email")).toHaveValue("");
  await expect(field(page, "password")).toHaveValue("");
  await expect(button(page, "로그인")).toBeDisabled();
  await page.screenshot({ path: testInfo.outputPath("evidence-03-비어-있는-교사-로그인.png") });
});

test("교사 로그인에 실패하면 적은 값이 남는다", async ({ page }) => {
  await page.route("**/auth/v1/token**", (route) =>
    route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant" }) }),
  );
  await page.goto("/teacher/login");
  await fillTeacherLogin(page, "first@example.com");
  await expect(page.getByText("이메일이나 비밀번호가 맞지 않아요.")).toBeVisible();
  await expect(field(page, "email")).toHaveValue("first@example.com");
  await expect(field(page, "password")).toHaveValue("test1234");
});

test("교사 계정 만들기도 다시 열면 비어 있다", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockApi(page, { [APPLICATION_ME]: application("첫 선생님") });
  await page.goto("/teacher/signup");
  await fillTeacherSignup(page, "first@example.com");
  await expect(page).toHaveURL("/teacher/apply");
  await button(page, "로그아웃").click();
  await expect(page).toHaveURL("/teacher/login");
  await link(page, "교사 계정 만들기").click();
  await expect(page).toHaveURL("/teacher/signup");
  for (const id of ["email", "password", "password-confirm"]) {
    await expect(field(page, id)).toHaveValue("");
  }
  await expect(button(page, "계정 만들기")).toBeDisabled();
});

test("메일 확인 안내에서 떠났다 돌아오면 빈 계정 만들기 화면이 열린다", async ({ page }) => {
  await page.route("**/auth/v1/signup**", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ id: "new-user", aud: "authenticated", email: "first@example.com" }),
    }),
  );
  await page.goto("/teacher/signup");
  await fillTeacherSignup(page, "first@example.com");
  await expect(page.getByRole("heading", { name: "메일을 확인해 주세요" })).toBeVisible();
  await link(page, "로그인으로 가기").click();
  await expect(page).toHaveURL("/teacher/login");
  await link(page, "교사 계정 만들기").click();
  await expect(page).toHaveURL("/teacher/signup");
  await expect(field(page, "email")).toHaveValue("");
  await expect(field(page, "password")).toHaveValue("");
  await expect(page.getByText("first@example.com").filter({ visible: true })).toHaveCount(0);
});

for (const how of ["로그인", "계정 만들기"] as const) {
  test(`로그아웃하지 않고 다른 교사가 들어와도(${how}) 앞 교사의 신청이 보이지 않는다`, async ({ page }) => {
    await mockSupabaseAuth(page);
    const stubs: Record<string, unknown> = { [APPLICATION_ME]: application("첫 선생님") };
    await mockApi(page, stubs);
    await page.goto("/teacher/signup");
    await openLogin(page);
    await fillTeacherLogin(page, "first@example.com");
    await expect(page).toHaveURL("/teacher/apply");
    const visible = (name: string) => page.getByText(name, { exact: true }).filter({ visible: true });
    await expect(visible("첫 선생님")).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL("/teacher/signup");
    stubs[APPLICATION_ME] = application("다음 선생님");
    const held = await holdApi(page, APPLICATION_ME);
    if (how === "로그인") {
      await openLogin(page);
      await fillTeacherLogin(page, "second@example.com");
    } else {
      await fillTeacherSignup(page, "second@example.com");
    }
    await expect(page).toHaveURL("/teacher/apply");
    await expect.poll(held.waiting).toBe(1);
    await expect(visible("첫 선생님")).toHaveCount(0);
    held.release();
    await expect(visible("다음 선생님")).toBeVisible();
  });
}

// --- 떠난 뒤에 온 응답 ---

/** 붙잡은 요청이 나간 것을 보고 화면을 떠난 뒤 응답을 풀어 준다. */
const answerAfterLeaving = async (page: Page, path: string, submit: () => Promise<void>, leave: () => Promise<void>) => {
  const held = await holdApi(page, path);
  await submit();
  await expect.poll(held.waiting).toBe(1);
  await leave();
  const response = page.waitForResponse(`**${path}`);
  held.release();
  await response;
  await page.waitForTimeout(300);
};

const openByLink = async (page: Page, name: string, url: string) => {
  await link(page, name).click();
  await expect(page).toHaveURL(url);
};

const rejectAuth = (page: Page, kind: "token" | "signup", body: object) =>
  page.route(`**/auth/v1/${kind}**`, (route) =>
    route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify(body) }),
  );

test("학생 로그인을 떠난 뒤 온 실패는 다음 사람에게 보이지 않는다", async ({ page }) => {
  await openStudentApp(page);
  await rejectAuth(page, "token", { error: "invalid_grant" });
  await page.goto("/login");
  await answerAfterLeaving(
    page,
    "/auth/v1/token**",
    () => submitStudentLogin(page),
    () => openByLink(page, "회원가입", "/signup"),
  );

  await openByLink(page, "로그인", "/login");
  await expectEmptyStudentLogin(page);
  await expect(page.getByText("아이디나 비밀번호가 맞지 않아요.")).toHaveCount(0);
});

test("학생 가입을 떠난 뒤 온 실패는 다음 사람에게 보이지 않는다", async ({ page }) => {
  await openStudentApp(page);
  await rejectAuth(page, "signup", { code: 422, error_code: "user_already_exists", msg: "exists" });
  await page.goto("/signup");
  await field(page, "login-id").fill("kim_01");
  await field(page, "password").fill("test1234");
  await field(page, "password-again").fill("test1234");
  await button(page, "다음").click();
  await pickSchool(page);
  await button(page, "다음").click();
  await pickNumber(page);
  await field(page, "name").fill("김하늘");
  await answerAfterLeaving(
    page,
    "/auth/v1/signup**",
    () => button(page, "가입하기").click(),
    () => openByLink(page, "로그인", "/login"),
  );

  await openByLink(page, "회원가입", "/signup");
  await expect(field(page, "login-id")).toHaveValue("");
  await expect(page.getByText("이미 사용 중인 아이디예요.", { exact: false })).toHaveCount(0);
});

test("이름 저장 화면을 떠난 뒤 온 실패는 다음 학생에게 보이지 않는다", async ({ page }) => {
  await openStudentApp(page, { [ME]: { profile: null } });
  const failed = "저장하지 못한 학번이에요.";
  await page.route("**/api/v1/student-profiles", (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({ status: 409, title: "CONFLICT", detail: failed, code: "SP001" }),
    }),
  );
  await page.goto("/signup");
  await openLogin(page);
  await submitStudentLogin(page);
  await expect(page).toHaveURL("/signup/profile");
  await pickSchool(page);
  await pickNumber(page);
  await field(page, "name").fill("김하늘");
  await answerAfterLeaving(
    page,
    "/api/v1/student-profiles",
    () => button(page, "저장하고 시작하기").click(),
    async () => {
      await page.goBack();
      await expect(page).toHaveURL("/signup");
    },
  );

  await page.goForward();
  await expect(page).toHaveURL("/signup/profile");
  await expect(field(page, "name")).toHaveValue("");
  await expect(page.getByText(failed)).toHaveCount(0);
});

test("교사 로그인을 떠난 뒤 온 실패는 다음 사람에게 보이지 않는다", async ({ page }) => {
  await rejectAuth(page, "token", { error: "invalid_grant" });
  await page.goto("/teacher/login");
  await answerAfterLeaving(
    page,
    "/auth/v1/token**",
    () => fillTeacherLogin(page, "first@example.com"),
    () => openByLink(page, "교사 계정 만들기", "/teacher/signup"),
  );

  await openByLink(page, "로그인", "/teacher/login");
  await expect(field(page, "email")).toHaveValue("");
  await expect(page.getByText("이메일이나 비밀번호가 맞지 않아요.")).toHaveCount(0);
});

for (const [what, status, body, late] of [
  ["실패", 400, { code: 422, error_code: "user_already_exists", msg: "User already registered" }, "이미 가입한 이메일이에요. 로그인해 주세요."],
  ["메일 확인 안내", 200, { id: "new-user", aud: "authenticated", email: "first@example.com" }, "메일을 확인해 주세요"],
] as const) {
  test(`교사 계정 만들기를 떠난 뒤 온 ${what}는 다음 사람에게 보이지 않는다`, async ({ page }) => {
    await page.route("**/auth/v1/signup**", (route) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }),
    );
    await page.goto("/teacher/signup");
    await answerAfterLeaving(
      page,
      "/auth/v1/signup**",
      () => fillTeacherSignup(page, "first@example.com"),
      () => openByLink(page, "로그인", "/teacher/login"),
    );

    await openByLink(page, "교사 계정 만들기", "/teacher/signup");
    await expect(page.getByText(late)).toHaveCount(0);
    await expect(field(page, "email")).toHaveValue("");
  });
}

test("학교를 고르다 떠나면 늦게 온 응답이 학교를 바꾸지 않는다", async ({ page }) => {
  await openStudentApp(page);
  await page.goto("/signup");
  await fillAccountStep(page);
  await answerAfterLeaving(
    page,
    "/api/v1/schools",
    () => pickSchool(page),
    () => openByLink(page, "로그인", "/login"),
  );

  await openByLink(page, "회원가입", "/signup");
  await fillAccountStep(page);
  await expect(page.getByRole("searchbox", { name: "학교 검색" })).toHaveValue("");
  await expect(button(page, "다음")).toBeDisabled();
  await expect(button(page, "다른 학교 찾기")).toHaveCount(0);
});

test("로그아웃한 뒤 새로고침해도 로그인 화면은 비어 있다", async ({ page }) => {
  await openStudentApp(page);
  await signInStudent(page);
  await signOutStudent(page);
  await page.reload();
  await expectEmptyStudentLogin(page);
});

test("수업 코드를 적다 홈을 떠나면 코드와 오류가 남지 않는다", async ({ page }) => {
  await openStudentApp(page);
  const wrong = "맞는 수업 코드가 없어요.";
  await page.route("**/api/v1/classroom-memberships", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ status: 404, title: "NOT_FOUND", detail: wrong, code: "C001" }),
        })
      : route.fallback(),
  );
  await signInStudent(page);
  const comeBack = async () => {
    await openByLink(page, "마이", "/mypage");
    await openByLink(page, "홈", "/");
  };

  // 반이 있으면 수업 코드는 홈 맨 위 카드의 참여하기가 여는 창에서 적는다.
  const dialog = page.getByRole("dialog", { name: "수업 코드를 입력해 주세요" });
  const code = dialog.getByLabel("수업 코드");
  const openJoin = async () => {
    await button(page, "참여하기").click();
    await expect(dialog).toBeVisible();
  };

  await openJoin();
  await code.fill("7K3QPA");
  await dialog.getByRole("button", { name: "참여하기", exact: true }).click();
  await expect(dialog.getByText(wrong)).toBeVisible();
  // 틀렸을 때는 고쳐 적을 수 있게 남는다.
  await expect(code).toHaveValue("7K3QPA");
  await page.keyboard.press("Escape");
  await comeBack();
  await openJoin();
  await expect(code).toHaveValue("");
  await expect(page.getByText(wrong)).toHaveCount(0);

  await code.fill("7K3QPA");
  await answerAfterLeaving(
    page,
    "/api/v1/classroom-memberships",
    () => dialog.getByRole("button", { name: "참여하기", exact: true }).click(),
    async () => {
      await page.keyboard.press("Escape");
      await openByLink(page, "마이", "/mypage");
    },
  );
  await openByLink(page, "홈", "/");
  await openJoin();
  await expect(code).toHaveValue("");
  await expect(page.getByText(wrong)).toHaveCount(0);
});

const ATTEMPT = "/api/v1/classrooms/2/lessons/1/attempt";

for (const [type, answer] of [
  ["MULTIPLE_CHOICE", "객관식"],
  ["SHORT_ANSWER", "주관식"],
] as const) {
  const attemptOf = () => ({
    phase: "IN_QUESTION",
    total: 1,
    nextIndex: 0,
    current: {
      questionIndex: 0,
      question: {
        id: 102,
        type,
        content: "광합성이 일어나는 곳은?",
        imageUrl: null,
        timeLimitSec: 300,
        options:
          type === "MULTIPLE_CHOICE"
            ? [
                { id: 102, displayOrder: 0, content: "엽록체", imageUrl: null },
                { id: 103, displayOrder: 1, content: "핵", imageUrl: null },
              ]
            : [],
      },
      remainingMillis: 300_000,
      draftOptionId: null,
      draftText: null,
    },
  });
  const solving = {
    "/api/v1/classroom-memberships": [{ ...MEMBERSHIPS[0], openLessonNumber: 1 }],
    "/api/v1/classrooms/2/report": {
      ...REPORT,
      openLesson: { ...REPORT.openLesson, phase: "IN_QUESTION" },
    },
    "/api/v1/classrooms/2/lessons/1": {},
    [ATTEMPT]: attemptOf(),
  };
  const enter = async (page: Page) => {
    await main(page).getByRole("button", { name: "이어서 풀기" }).first().click();
    await expect(page).toHaveURL("/lessons/2/1");
    await expect(page.getByRole("heading", { name: "광합성이 일어나는 곳은?" })).toBeVisible();
  };
  const option = (page: Page) => page.getByRole("button", { name: /엽록체/ });
  const input = (page: Page) => page.getByRole("textbox", { name: "답", exact: true });
  const give = (page: Page) =>
    type === "MULTIPLE_CHOICE" ? option(page).click() : input(page).fill("엽록체");
  const expectAnswer = async (page: Page, given: boolean) => {
    if (type === "MULTIPLE_CHOICE") {
      await expect(option(page)).toHaveAttribute("aria-pressed", String(given));
    } else {
      await expect(input(page)).toHaveValue(given ? "엽록체" : "");
    }
    await expect(button(page, "제출")).toBeEnabled({ enabled: given });
  };

  test(`${answer}: 앞 학생이 고른 답이 다음 학생의 문제에 남지 않는다`, async ({ page }) => {
    const stubs = await openStudentApp(page, solving);
    await signInStudent(page);
    await enter(page);
    await give(page);
    await expectAnswer(page, true);

    // 새로고침 없이 세션만 끊겨 로그인으로 밀려난다. 화면을 더 거치면 숨은 풀이 화면이 버려져
    // 문제가 가려지므로, 뒤로 가기로 바로 홈에 간다.
    await page.context().clearCookies();
    await page.goBack();
    await expect(page).toHaveURL("/login");

    stubs[ME] = profileOf("이서준");
    await submitStudentLogin(page, "lee_02");
    await expect(page.getByRole("heading", { level: 1, name: /이서준 학생!/ })).toBeVisible();
    await enter(page);
    await expectAnswer(page, false);
  });

  test(`${answer}: 같은 학생이 나갔다 돌아오면 고른 답이 그대로 있다`, async ({ page }) => {
    await openStudentApp(page, solving);
    await signInStudent(page);
    await enter(page);
    await give(page);
    await page.getByRole("button", { name: /나가기/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "나가기" }).click();
    await expect(page).toHaveURL("/classrooms/2");
    await enter(page);
    await expectAnswer(page, true);
  });
}
