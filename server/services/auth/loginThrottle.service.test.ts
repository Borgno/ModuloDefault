import { beforeEach, describe, expect, it } from "vitest";
import {
  loginThrottleSize,
  recordFailure,
  recordSuccess,
  resetLoginThrottle,
  retryAfterSeconds,
} from "./loginThrottle.service";

const WINDOW_MS = 15 * 60 * 1000;

describe("loginThrottle.service", () => {
  beforeEach(() => resetLoginThrottle());

  it("bloqueia o e-mail na quinta falha e libera depois da janela", () => {
    const now = Date.now();
    for (let i = 0; i < 4; i++) recordFailure("a@x.com", "1.1.1.1", now);
    expect(retryAfterSeconds("a@x.com", "1.1.1.1", now)).toBeNull();

    recordFailure("a@x.com", "1.1.1.1", now);
    expect(retryAfterSeconds("a@x.com", "1.1.1.1", now)).toBe(WINDOW_MS / 1000);
    expect(retryAfterSeconds("a@x.com", "1.1.1.1", now + WINDOW_MS)).toBeNull();
  });

  it("bloqueia o IP na vigésima falha, com e-mails diferentes", () => {
    const now = Date.now();
    for (let i = 0; i < 20; i++) recordFailure(`u${i}@x.com`, "2.2.2.2", now);
    expect(retryAfterSeconds("novo@x.com", "2.2.2.2", now)).not.toBeNull();
    expect(retryAfterSeconds("novo@x.com", "3.3.3.3", now)).toBeNull();
  });

  it("sucesso zera o e-mail", () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) recordFailure("a@x.com", "1.1.1.1", now);
    recordSuccess("a@x.com");
    expect(retryAfterSeconds("a@x.com", "4.4.4.4", now)).toBeNull();
  });

  it("consultar não cria bucket", () => {
    for (let i = 0; i < 50; i++) retryAfterSeconds(`u${i}@x.com`, `10.0.0.${i}`);
    expect(loginThrottleSize()).toBe(0);
  });

  it("remove buckets vencidos quando cria novos", () => {
    const now = Date.now();
    for (let i = 0; i < 60; i++) recordFailure(`u${i}@x.com`, `10.0.0.${i}`, now);
    expect(loginThrottleSize()).toBe(120);

    const later = now + WINDOW_MS;
    for (let i = 0; i < 60; i++) recordFailure(`v${i}@x.com`, `10.1.0.${i}`, later);
    // Os 120 antigos venceram e saem na varredura; ficam só os 120 novos.
    expect(loginThrottleSize()).toBe(120);
  });

  it("varredura mantém os buckets ainda válidos", () => {
    const now = Date.now();
    for (let i = 0; i < 5; i++) recordFailure("alvo@x.com", "9.9.9.9", now);
    for (let i = 0; i < 200; i++) recordFailure(`u${i}@x.com`, `10.0.${i}.1`, now + 1000);
    expect(retryAfterSeconds("alvo@x.com", "8.8.8.8", now + 1000)).not.toBeNull();
  });
});
