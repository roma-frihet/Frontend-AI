import { expect, test, type Page, type Route } from "@playwright/test";

import { mockApi, mockSupabaseAuth } from "./fixtures";

// 로그인 실패를 모두 비밀번호 오류로 안내하면, 와이파이가 끊겨도 맞는 비밀번호를 고치게 된다.

const UNAVAILABLE = "지금은 로그인할 수 없어요. 잠시 뒤 다시 시도해 주세요.";

const CAUSES: [string, (route: Route) => Promise<void>, string | RegExp][] = [
  ["연결이 끊기면", (route) => route.abort("internetdisconnected"), "인터넷 연결을 확인하고 다시 시도해 주세요."],
  ["서버 오류면", (route) => route.fulfill({ status: 503, body: "" }), UNAVAILABLE],
  [
    "요청이 몰리면",
    (route) =>
      route.fulfill({
        status: 429,
        json: { code: 429, error_code: "over_request_rate_limit", msg: "rate limit" },
      }),
    UNAVAILABLE,
  ],
  [
    "비밀번호가 틀리면",
    (route) =>
      route.fulfill({
        status: 400,
        json: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" },
      }),
    /비밀번호가 맞지 않아요/,
  ],
];

const SCREENS = [
  ["학생", "/login", "#login-id", "kim_01"],
  ["교사", "/teacher/login", "#email", "teacher1@example.com"],
] as const;

const failAuth = async (page: Page, answer: (route: Route) => Promise<void>) => {
  await mockSupabaseAuth(page);
  await mockApi(page, {});
  await page.route(/\/auth\/v1\/(token|signup)/, answer);
};

for (const [who, path, field, id] of SCREENS) {
  for (const [cause, answer, message] of CAUSES) {
    test(`${who} 로그인에서 ${cause} 그 이유를 알려 준다`, async ({ page }) => {
      await failAuth(page, answer);
      await page.goto(path);
      await page.locator(field).fill(id);
      await page.locator("#password").fill("test1234");
      await page.getByRole("button", { name: "로그인", exact: true }).click();
      await expect(page.locator("form").getByRole("alert")).toHaveText(message);
    });
  }
}

test("교사 가입은 문장이 아니라 오류 코드로 이미 가입한 이메일을 가린다", async ({ page }) => {
  await failAuth(page, (route) =>
    route.fulfill({
      status: 422,
      json: { code: 422, error_code: "user_already_exists", msg: "바뀐 문장" },
    }),
  );
  await page.goto("/teacher/signup");
  await page.locator("#email").fill("teacher1@example.com");
  await page.locator("#password").fill("test1234");
  await page.getByLabel("비밀번호 확인").fill("test1234");
  await page.locator("form button[type=submit]").click();
  await expect(page.getByText("이미 가입한 이메일이에요. 로그인해 주세요.")).toBeVisible();
});
