import { z } from "zod";

// Em desenvolvimento as variáveis vêm do .env da raiz. Em produção vêm do ambiente do container, e o
// arquivo não existe.
try {
  process.loadEnvFile(".env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  // Porta que o navegador acessa. Em dev é a do Vite; em produção é a do Hono, que serve SPA e API.
  PORT: z.coerce.number().int().positive().default(3000),
  // Porta do Hono em dev, atrás do proxy do Vite. Em produção não é usada.
  API_PORT: z.coerce.number().int().positive().default(3001),
  // Chave do HMAC que assina o cookie de sessão. Trocar invalida todas as sessões abertas.
  SESSION_SECRET: z.string().min(32, "use ao menos 32 caracteres"),
  // @modulo:notificacoes
  // Par VAPID do Web Push, próprio de cada deploy: bunx web-push generate-vapid-keys. Trocar invalida
  // as inscrições (os navegadores se inscrevem de novo ao abrir o app). Obrigatório em produção; em dev
  // e teste, sem ele, um par é gerado a cada start.
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  // Contato de quem envia, exigido pelo serviço de push: mailto: ou a URL https:// do sistema.
  VAPID_SUBJECT: z
    .string()
    .regex(/^(mailto:|https:\/\/)/, "use mailto: ou https://")
    .default("mailto:notificacoes@localhost"),
  // @modulo:fim
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Variáveis de ambiente inválidas:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

export const env = parsed.data;

// @modulo:notificacoes
if (env.NODE_ENV === "production" && !(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY)) {
  console.error(
    "Variáveis de ambiente inválidas:\n✖ VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY são obrigatórias em produção",
  );
  process.exit(1);
}
// @modulo:fim

// Fora do dev há um processo só, servindo o build (SPA e API na mesma porta): em produção e no e2e,
// que roda o build com NODE_ENV=test para ter os usuários do seed. Em dev o Hono fica atrás do Vite.
export const servesBuild = env.NODE_ENV !== "development";
export const listenPort = servesBuild ? env.PORT : env.API_PORT;
