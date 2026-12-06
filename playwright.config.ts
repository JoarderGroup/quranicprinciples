import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3202";
const mobileSize = { width: 390, height: 844 };
const desktopSize = { width: 1440, height: 900 };
const schemes = ["light", "dark"] as const;

export default defineConfig({
  testDir: "./tests/visual",
  fullyParallel: true,
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    reducedMotion: "reduce",
    // Restricted macOS runners can deny Chromium's child-process bootstrap.
    launchOptions: process.env.QP_VISUAL_SINGLE_PROCESS === "1"
      ? { args: ["--single-process", "--disable-gpu"] }
      : undefined,
  },
  projects: schemes.flatMap((colorScheme) => [
    {
      name: `mobile-${colorScheme}`,
      use: { ...devices["Pixel 7"], viewport: mobileSize, screen: mobileSize, colorScheme },
    },
    {
      name: `desktop-${colorScheme}`,
      use: { ...devices["Desktop Chrome"], viewport: desktopSize, screen: desktopSize, colorScheme },
    },
  ]),
  webServer: {
    command: "next start -p 3202 -H 127.0.0.1",
    url: `${baseURL}/en`,
    reuseExistingServer: false,
    // Run against `npm run build:test`: the Journal article renders only with
    // the local test publication record (never trusted on Vercel).
    env: { NEXT_TELEMETRY_DISABLED: "1", QP_EDITORIAL_TEST_KEYS: "1" },
  },
});
