// Usado pelo `bun run dev`: segura o Vite até a API responder o health check, para o proxy não pegar
// a primeira requisição com a API ainda subindo. Desiste depois de 60 segundos.
import { setTimeout as sleep } from "node:timers/promises";
try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const url = `http://127.0.0.1:${process.env.API_PORT || 3001}/api/health`;
const deadline = Date.now() + 60_000;

while (Date.now() < deadline) {
  try {
    if ((await fetch(url)).ok) process.exit(0);
  } catch {
    // API ainda não escuta na porta.
  }
  await sleep(200);
}

console.error(`A API não respondeu em ${url} depois de 60 segundos.`);
process.exit(1);
