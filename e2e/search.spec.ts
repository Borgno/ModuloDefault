import { expect, test } from "@playwright/test";
import { login, loginAsAdmin, USER } from "./helpers";

test("Ctrl+K abre a busca em qualquer tela e o Enter leva para a tela achada", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Busca" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("option", { name: "Dashboard" })).toBeVisible();

  await dialog.getByRole("combobox").fill("usua");
  await expect(dialog.getByRole("option", { name: "Usuários" })).toBeVisible();
  await expect(dialog.getByRole("option", { name: "Dashboard" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/users");
  await expect(dialog).toBeHidden();

  // Reabrir começa com o termo vazio.
  await page.keyboard.press("Control+k");
  await expect(dialog.getByRole("combobox")).toHaveValue("");
  await page.keyboard.press("Control+k");
  await expect(dialog).toBeHidden();
});

test("busca de usuários pelo botão da sidebar: texto livre e campo:valor, e abre o drawer", async ({
  page,
}) => {
  await loginAsAdmin(page);
  await page.getByRole("button", { name: "Buscar" }).click();
  const dialog = page.getByRole("dialog", { name: "Busca" });
  const input = dialog.getByRole("combobox");

  await input.fill("cargo:admin");
  await expect(
    dialog.getByRole("option", { name: /Administrador.*admin@borgno\.local/ }),
  ).toBeVisible();
  await expect(dialog.getByRole("option", { name: /user@borgno\.local/ })).toHaveCount(0);

  await input.fill("user@borgno");
  const result = dialog.getByRole("option", { name: /Usuário Comum/ });
  await expect(result).toBeVisible();
  await result.click();
  await expect(page).toHaveURL(/\/users\?userId=/);
  await expect(page.getByRole("dialog", { name: "Usuário Comum" })).toBeVisible();
});

test("usuário comum busca só as telas que vê, sem a fonte de usuários", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await expect(page).toHaveURL("/");

  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Busca" });
  await expect(dialog.getByRole("combobox")).toHaveAttribute("placeholder", "Buscar telas");
  await expect(dialog.getByRole("option", { name: "Meu perfil" })).toBeVisible();
  await expect(dialog.getByRole("option", { name: "Usuários" })).toHaveCount(0);

  await dialog.getByRole("combobox").fill("comum");
  await expect(dialog.getByText("Nada encontrado.")).toBeVisible();
});

test.describe("celular", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("a lupa da barra inferior abre a busca", async ({ page }) => {
    await loginAsAdmin(page);
    await page
      .getByRole("navigation", { name: "Navegação" })
      .getByRole("button", { name: "Buscar" })
      .click();
    await expect(page.getByRole("dialog", { name: "Busca" })).toBeVisible();
  });
});
