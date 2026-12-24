import { expect, test, type Page } from "@playwright/test";
import { ADMIN, login, loginAsAdmin, USER } from "./helpers";

// Título único: a memória do servidor é dividida entre os testes da rodada.
const stamp = `Auditoria ${Date.now()}`;

async function criarFormulario(page: Page, titulo: string) {
  const res = await page.request.post("/api/v1/formularios", {
    data: { titulo, descricao: null, campos: [] },
  });
  expect(res.status(), await res.text()).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

// Dia de Brasília em DD/MM/AAAA, deslocado em dias.
const dia = (offset = 0) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(
    new Date(Date.now() + offset * 24 * 3600 * 1000),
  );

test("admin busca, filtra por quem fez e por período, e vê o que mudou", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await expect(page).toHaveURL("/");
  await criarFormulario(page, `${stamp} do usuário`);
  await page.context().clearCookies();
  await login(page, ADMIN.email, ADMIN.password);
  await expect(page).toHaveURL("/");
  const id = await criarFormulario(page, `${stamp} do admin`);
  await page.request.put(`/api/v1/formularios/${id}`, {
    data: { titulo: `${stamp} renomeado`, descricao: "<p>Nova</p>", campos: [] },
  });
  await page.request.delete(`/api/v1/formularios/${id}`);

  await page.getByRole("link", { name: "Auditoria" }).first().click();
  const busca = page.getByRole("searchbox");
  await busca.fill(stamp);
  const rows = page.getByRole("row", { name: new RegExp(stamp) });
  await expect(rows).toHaveCount(4);
  // O registro excluído continua na trilha, com o nome.
  await expect(rows.first()).toContainText("Formulário excluído");

  // O drawer mostra o de/para e sobrevive ao reload, porque fica na URL.
  await page.getByRole("row", { name: /Ver Formulário alterado/ }).click();
  const drawer = page.getByRole("dialog", { name: `${stamp} renomeado` });
  await expect(drawer).toContainText("O que mudou");
  await expect(drawer.locator("del")).toHaveText(`${stamp} do admin`);
  await expect(drawer).toContainText("O conteúdo não fica no histórico");
  await page.reload();
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();

  await page.getByRole("button", { name: /^Filtros/ }).click();
  await page.getByRole("combobox", { name: "Quem fez" }).click();
  await page.getByRole("option", { name: new RegExp(USER.email) }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(`${stamp} do usuário`);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(rows).toHaveCount(4);
  await page.keyboard.press("Escape");

  await busca.fill(`${stamp} de:${dia(1)}`);
  await expect(page.getByText("Ajuste a busca ou os filtros.")).toBeVisible();
  await busca.fill(`${stamp} de:${dia()} ate:${dia()}`);
  await expect(rows).toHaveCount(4);
});

test("usuário comum não vê nem acessa a auditoria", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Auditoria" })).toHaveCount(0);
  await page.goto("/auditoria");
  await expect(page.getByRole("heading", { name: "Auditoria" })).toHaveCount(0);
});

test("no celular, a auditoria vira cards e a barra continua cabendo", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await loginAsAdmin(page);
  await criarFormulario(page, `${stamp} no celular`);
  await page.goto("/auditoria");
  const card = page.getByRole("button", { name: new RegExp(`${stamp} no celular`) });
  await expect(card).toContainText("Formulário criado");
  const larguras = await page
    .getByRole("navigation", { name: "Navegação" })
    .locator("a, button")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(Math.min(...larguras)).toBe(44);
  await card.click();
  await expect(page.getByRole("dialog", { name: `${stamp} no celular` })).toBeVisible();
});
