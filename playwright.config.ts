import { defineConfig, devices } from "@playwright/test";
import webpush from "web-push";

const PORT = 4173;

// O build roda em produção, que exige o par VAPID. Um par novo a cada execução, sem chave no código.
const vapid = webpush.generateVAPIDKeys();

// Roda contra o build de produção (SPA e API na mesma origem), como no deploy.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // O build de produção com NODE_ENV=test: o seed só roda fora de produção.
    command: "bun run build && NODE_ENV=test node build/api/index.js",
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      PORT: String(PORT),
      SESSION_SECRET: "e2e-secret-with-at-least-32-characters",
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
    },
  },
});
