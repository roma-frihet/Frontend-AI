import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
// CI는 배포할 때와 같은 빌드를 띄워 검사한다. 로컬은 고치면서 바로 돌리게 개발 서버를 쓴다.
// 로컬에서 빌드로 돌리려면 npm run e2e:build. 끝나면 .next에 가짜 주소로 만든 빌드가 남으므로,
// npm run start로 직접 띄워 보려면 npm run build부터 다시 한다.
const useBuild = !!process.env.CI || process.env.E2E_SERVER === "build";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // json은 scripts/report-flaky.mjs가 읽는다.
  reporter: process.env.CI
    ? [["github"], ["json", { outputFile: "test-results/e2e.json" }]]
    : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: useBuild ? "npm run build && npm run start" : "npm run dev",
    url: `http://localhost:${PORT}`,
    // 빌드로 돌릴 때 이미 떠 있는 개발 서버에 붙으면 빌드를 검사하지 못한다.
    reuseExistingServer: !useBuild,
    timeout: 300 * 1000,
    // 테스트는 백엔드도 Supabase도 띄우지 않는다. 네트워크는 전부 가로채고,
    // 앱이 뜨는 데 필요한 값만 가짜로 채운다.
    env: {
      // 가로채지 못한 요청이 .env.local의 백엔드로 나가지 않게, 아무것도 없는 주소로 막는다.
      API_ORIGIN: "http://127.0.0.1:9",
      // 이 값이 있으면 브라우저가 위 주소를 거치지 않고 백엔드를 바로 부른다.
      NEXT_PUBLIC_API_BASE_URL: "",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-publishable-key",
      NEXT_PUBLIC_STUDENT_LOGIN_EMAIL_DOMAIN: "students.roma-frihet.app",
    },
  },
});
