import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers";

test.use({ viewport: { width: 390, height: 844 } });

test("no celular, a sidebar vira barra inferior", async ({ page }) => {
  await loginAsAdmin(page);
  const bottomNav = page.getByRole("navigation", { name: "Navegação" });
  await expect(bottomNav).toBeVisible();
  await expect(page.getByRole("button", { name: "Controle do menu lateral" })).toBeHidden();

  await bottomNav.getByRole("link", { name: "Usuários" }).click();
  await expect(page).toHaveURL("/users");
  await expect(page.getByRole("heading", { name: "Usuários" })).toBeVisible();

  await bottomNav.getByRole("button", { name: /Menu do perfil/ }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL("/login");
});

test("no celular, nenhuma tela rola na horizontal", async ({ page }) => {
  await loginAsAdmin(page);
  for (const path of ["/", "/users", "/profile"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBe(0);
  }
});

test("no celular, a lista vira cards: ordena pela linha de contagem e abre o drawer em tela cheia", async ({
  page,
}) => {
  await loginAsAdmin(page);
  // Só o admin do seed na lista: com dado real, ele não está entre os primeiros cards.
  await page.goto("/users?search=admin%40borgno.local");

  // A tabela fica escondida; o card de usuário tem duas linhas, sem rótulos de coluna nem selo "Ativo".
  await expect(page.getByRole("table")).toBeHidden();
  const card = page.getByRole("button", { name: "Abrir Administrador" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("admin@borgno.local");
  await expect(card).not.toContainText("Cargo");
  await expect(card).not.toContainText("Ativo");

  const sort = page.getByRole("combobox", { name: "Ordenar por" });
  await expect(sort).toHaveText("Nome A–Z");
  await sort.click();
  await page.getByRole("option", { name: "Nome Z–A" }).click();
  await expect(page).toHaveURL(/sort=-fullName/);

  await card.click();
  const drawer = page.getByRole("dialog", { name: "Administrador" });
  await expect(drawer).toBeVisible();
  const box = await drawer.boundingBox();
  // Medida durante a animação de entrada pode vir com fração de pixel.
  expect(box?.width).toBeCloseTo(390, 0);
});
