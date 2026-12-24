// Limite de tentativas de login com falha, em memória. Duas chaves: por e-mail (protege uma conta de
// adivinhação) e por IP (freia quem testa muitas contas). Sucesso zera a chave do e-mail.
const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = { email: 5, ip: 20 };
// A cada tantos buckets criados, varre e remove os vencidos. Sem isso, um script com e-mails
// aleatórios faz o mapa crescer até o processo reiniciar.
const SWEEP_EVERY = 100;

type Bucket = { failures: number; resetAt: number };
const buckets = new Map<string, Bucket>();
let createdSinceSweep = 0;

function sweep(now: number) {
  for (const [key, current] of buckets) {
    if (current.resetAt <= now) buckets.delete(key);
  }
  createdSinceSweep = 0;
}

function activeBucket(key: string, now: number) {
  const current = buckets.get(key);
  return current && current.resetAt > now ? current : undefined;
}

function bucket(key: string, now: number) {
  const current = activeBucket(key, now);
  if (current) return current;
  if (++createdSinceSweep >= SWEEP_EVERY) sweep(now);
  const fresh = { failures: 0, resetAt: now + WINDOW_MS };
  buckets.set(key, fresh);
  return fresh;
}

// Segundos até liberar, ou null se ainda pode tentar. Só lê: consultar não cria bucket.
export function retryAfterSeconds(email: string, ip: string, now = Date.now()): number | null {
  const byEmail = activeBucket(`email:${email}`, now);
  const byIp = activeBucket(`ip:${ip}`, now);
  const blocked = [
    byEmail && byEmail.failures >= LIMITS.email ? byEmail.resetAt : 0,
    byIp && byIp.failures >= LIMITS.ip ? byIp.resetAt : 0,
  ];
  const until = Math.max(...blocked);
  return until > now ? Math.ceil((until - now) / 1000) : null;
}

export function recordFailure(email: string, ip: string, now = Date.now()) {
  bucket(`email:${email}`, now).failures += 1;
  bucket(`ip:${ip}`, now).failures += 1;
}

export function recordSuccess(email: string) {
  buckets.delete(`email:${email}`);
}

export function resetLoginThrottle() {
  buckets.clear();
  createdSinceSweep = 0;
}

// Só para teste: quantos buckets estão guardados.
export function loginThrottleSize() {
  return buckets.size;
}
