import { defineConfig, devices } from "@playwright/test";
// @modulo:notificacoes
import webpush from "web-push";
// @modulo:fim

const PORT = 4173;

// @modulo:notificacoes
// O build roda em produção, que exige o par VAPID. Um par novo a cada execução, sem chave no código.
const vapid = webpush.generateVAPIDKeys();
// @modulo:fim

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
      // @modulo:notificacoes
      VAPID_PUBLIC_KEY: vapid.publicKey,
      VAPID_PRIVATE_KEY: vapid.privateKey,
      // @modulo:fim
    },
  },
});
