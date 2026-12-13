// PR 화면 증거용 Playwright 설정. 기본 설정에 영상과 스크린샷만 켠다.
// pr-evidence.sh가 저장소 루트에서 실행한다.
import path from "node:path";
import { defineConfig } from "@playwright/test";
import base from "../../../../playwright.config";

const root = process.cwd();
const webServer = Array.isArray(base.webServer) ? base.webServer[0] : base.webServer;

export default defineConfig({
  ...base,
  testDir: path.join(root, "e2e"),
  outputDir: path.join(root, "test-results", "evidence"),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    ...base.use,
    video: { mode: "on", size: { width: 1280, height: 720 } },
    screenshot: { mode: "on", fullPage: true },
    trace: "off",
  },
  webServer: webServer && { ...webServer, cwd: root },
});
