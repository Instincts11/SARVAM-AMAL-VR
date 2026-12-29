import { defineConfig, devices } from "@playwright/test";

const python = process.platform === "win32" ? "backend/.venv/Scripts/python" : "backend/.venv/bin/python";

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  workers: 2,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    channel: "chrome",
    permissions: ["microphone"],
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  // Build first with BACKEND_URL=http://127.0.0.1:8100 (npm run build:e2e).
  webServer: [
    { command: `"${python}" backend/tests/e2e_server.py`, url: "http://127.0.0.1:8100/api/health", timeout: 30_000 },
    { command: "npx next start -p 3100", url: "http://localhost:3100", timeout: 30_000 },
  ],
});
