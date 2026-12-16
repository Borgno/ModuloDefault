import { expect, test } from "@playwright/test";
import {
  USER,
  createUser,
  goToProfile,
  login,
  loginAsAdmin,
  logout,
  profileButton,
  findUserRow,
  uniqueEmail,
} from "./helpers";

test("admin cria usuário e o e-mail repetido aparece no campo", async ({ page }) => {
  await loginAsAdmin(page);
  const email = uniqueEmail("ana");
  await createUser(page, { fullName: "Ana Teste", email, password: "inicial-123" });
  await expect(page.getByText("Usuário criado")).toBeVisible();
  await findUserRow(page, "Ana Teste");

  await page.getByRole("button", { name: "Novo usuário" }).click();
  const dialog = page.getByRole("dialog", { name: "Novo usuário" });
  await dialog.getByLabel("Nome").fill("Outra Ana");
  await dialog.getByLabel("E-mail").fill(email.toUpperCase());
  await dialog.getByLabel("Senha inicial").fill("inicial-123");
  await dialog.getByRole("button", { name: "Criar usuário" }).click();
  await expect(dialog.getByText("Já existe um usuário com este e-mail.")).toBeVisible();
});

test("senha gerada no padrão e definitiva: a pessoa entra direto no app", async ({ page }) => {
  await loginAsAdmin(page);
  const email = uniqueEmail("jose");
  await page.goto("/users");
  await page.getByRole("button", { name: "Novo usuário" }).click();
  const dialog = page.getByRole("dialog", { name: "Novo usuário" });
  await dialog.getByLabel("Nome").fill("José da Silva");
  await dialog.getByLabel("E-mail").fill(email);
  await dialog.getByRole("button", { name: "Gerar" }).click();
  const password = await dialog.getByLabel("Senha inicial").inputValue();
  expect(password).toMatch(/^Jose\.silva@\d{4}$/);
  await expect(dialog.getByLabel("Exigir troca no primeiro acesso")).not.toBeChecked();
  await dialog.getByRole("button", { name: "Criar usuário" }).click();
  await expect(dialog).toBeHidden();

  await logout(page);
  await login(page, email, password);
  await expect(page).toHaveURL("/");
  await expect(profileButton(page)).toContainText("José da Silva");
});

test("drawer: trocar role aparece no histórico, e Esc fecha", async ({ page }) => {
  await loginAsAdmin(page);
  await createUser(page, {
    fullName: "Bruno Role",
    email: uniqueEmail("bruno"),
    password: "inicial-123",
  });

  await (await findUserRow(page, "Bruno Role")).click();
  const drawer = page.getByRole("dialog", { name: "Bruno Role" });
  await expect(drawer).toBeVisible();
  await expect(page).toHaveURL(/userId=/);

  await drawer.getByRole("combobox", { name: "Cargo" }).click();
  await page.getByRole("option", { name: "Administrador" }).click();
  await drawer.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Alterações salvas")).toBeVisible();
  // O Radix desmonta a aba inativa: o histórico só existe depois de abrir a aba.
  await drawer.getByRole("tab", { name: "Histórico" }).click();
  await expect(drawer.getByRole("list", { name: "Histórico" })).toContainText("Cargo alterado");
  await expect(drawer.getByRole("list", { name: "Histórico" })).toContainText(
    "Usuário para Administrador",
  );

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(page).not.toHaveURL(/userId=/);
});

test("drawer: a aba fica na URL, e outro usuário abre em Dados", async ({ page }) => {
  await loginAsAdmin(page);
  await createUser(page, {
    fullName: "Gil Abas",
    email: uniqueEmail("gil"),
    password: "inicial-123",
  });
  await createUser(page, {
    fullName: "Hana Abas",
    email: uniqueEmail("hana"),
    password: "inicial-123",
  });

  await (await findUserRow(page, "Gil Abas")).click();
  const gil = page.getByRole("dialog", { name: "Gil Abas" });
  await expect(gil.getByRole("tab", { name: "Dados" })).toHaveAttribute("aria-selected", "true");
  await expect(page).not.toHaveURL(/tab=/);

  await gil.getByRole("tab", { name: "Histórico" }).click();
  await expect(page).toHaveURL(/tab=historico/);
  await expect(gil.getByRole("list", { name: "Histórico" })).toContainText("Usuário criado");

  // Recarregar mantém a aba.
  await page.reload();
  await expect(gil.getByRole("tab", { name: "Histórico" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // Voltar para a primeira aba tira o parâmetro da URL.
  await gil.getByRole("tab", { name: "Dados" }).click();
  await expect(page).not.toHaveURL(/tab=/);
  await gil.getByRole("tab", { name: "Histórico" }).click();

  await page.keyboard.press("Escape");
  await expect(gil).toBeHidden();
  await expect(page).not.toHaveURL(/userId=|tab=/);

  await (await findUserRow(page, "Hana Abas")).click();
  const hana = page.getByRole("dialog", { name: "Hana Abas" });
  await expect(hana.getByRole("tab", { name: "Dados" })).toHaveAttribute("aria-selected", "true");
  await expect(hana.getByLabel("Nome")).toHaveValue("Hana Abas");
});

test("drawer: admin troca o e-mail e a pessoa entra com o novo", async ({ page }) => {
  await loginAsAdmin(page);
  const email = uniqueEmail("elisa");
  const newEmail = uniqueEmail("elisa-nova");
  await createUser(page, { fullName: "Elisa Email", email, password: "inicial-123" });

  await (await findUserRow(page, "Elisa Email")).click();
  const drawer = page.getByRole("dialog", { name: "Elisa Email" });
  await drawer.getByLabel("E-mail").fill(USER.email);
  await drawer.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(drawer.getByText("Já existe um usuário com este e-mail.")).toBeVisible();

  await drawer.getByLabel("E-mail").fill(newEmail);
  await drawer.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Alterações salvas")).toBeVisible();
  await drawer.getByRole("tab", { name: "Histórico" }).click();
  await expect(drawer.getByRole("list", { name: "Histórico" })).toContainText("E-mail alterado");
  await expect(drawer.getByRole("list", { name: "Histórico" })).toContainText(
    `${email} para ${newEmail}`,
  );

  await page.keyboard.press("Escape");
  await logout(page);
  await login(page, newEmail, "inicial-123");
  await expect(page).toHaveURL("/");
});

test("reset de senha com troca exigida: a pessoa entra e é obrigada a trocar", async ({ page }) => {
  await loginAsAdmin(page);
  const email = uniqueEmail("carla");
  await createUser(page, { fullName: "Carla Reset", email, password: "inicial-123" });

  await (await findUserRow(page, "Carla Reset")).click();
  const drawer = page.getByRole("dialog", { name: "Carla Reset" });
  await drawer.getByRole("button", { name: "Resetar senha" }).click();
  const dialog = page.getByRole("dialog", { name: "Resetar senha" });
  await dialog.getByRole("button", { name: "Gerar" }).click();
  const temporary = await dialog.getByLabel("Senha nova").inputValue();
  expect(temporary).toMatch(/^Carla\.reset@\d{4}$/);
  await dialog.getByLabel("Exigir troca no próximo acesso").check();
  await dialog.getByRole("button", { name: "Resetar senha" }).click();
  await expect(dialog).toBeHidden();
  await drawer.getByRole("tab", { name: "Histórico" }).click();
  const history = drawer.getByRole("list", { name: "Histórico" });
  await expect(history).toContainText("Senha resetada");
  await expect(history).toContainText("Troca exigida no próximo acesso");

  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await logout(page);
  await login(page, email, temporary);
  await expect(page).toHaveURL("/change-password");

  // Com a troca pendente, o app não abre.
  await page.goto("/");
  await expect(page).toHaveURL("/change-password");

  // As senhas abrem visíveis e não há confirmação da nova.
  await expect(page.getByLabel("Senha atual")).toHaveAttribute("type", "text");
  await expect(page.getByLabel("Nova senha", { exact: true })).toHaveAttribute("type", "text");
  await expect(page.getByLabel("Confirme a nova senha")).toHaveCount(0);
  await page.getByLabel("Senha atual").fill(temporary);
  await page.getByLabel("Nova senha", { exact: true }).fill("nova-senha-123");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(profileButton(page)).toContainText("Carla Reset");
});

test("desativar derruba a sessão aberta da pessoa em outro navegador", async ({
  page,
  browser,
}) => {
  await loginAsAdmin(page);
  const email = uniqueEmail("davi");
  await createUser(page, { fullName: "Davi Ativo", email, password: "inicial-123" });

  // A pessoa entra em outro navegador.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await login(otherPage, email, "inicial-123");
  await expect(otherPage).toHaveURL("/");

  await (await findUserRow(page, "Davi Ativo")).click();
  await page
    .getByRole("dialog", { name: "Davi Ativo" })
    .getByRole("button", { name: "Desativar" })
    .click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Desativar" }).click();
  // O mesmo texto também entra no histórico do drawer: confere o toast.
  await expect(
    page.getByRole("region", { name: /Notifications/ }).getByText("Usuário desativado"),
  ).toBeVisible();

  // A próxima ação da pessoa (abrir o perfil) recebe 401 e volta para o login.
  await goToProfile(otherPage);
  await expect(otherPage).toHaveURL(/\/login/);
  await other.close();
});

test("usuário comum não vê nem acessa a gestão de usuários", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Usuários" })).toHaveCount(0);

  await page.goto("/users");
  await expect(page).toHaveURL("/");

  const res = await page.request.get("/api/v1/users");
  expect(res.status()).toBe(403);
  expect(res.headers()["content-type"]).toContain("application/problem+json");
});

test("perfil: trocar o próprio nome atualiza a sidebar", async ({ page }) => {
  await login(page, USER.email, USER.password);
  await goToProfile(page);
  await page.getByLabel("Nome").fill("Usuário Renomeado");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Nome atualizado")).toBeVisible();
  await expect(profileButton(page)).toContainText("Usuário Renomeado");
});

test("a busca filtra a lista pela API e fica na URL", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/users");
  await expect(page.getByRole("row", { name: /Administrador/ })).toBeVisible();

  // Busca pelo e-mail: outro teste da rodada renomeia o usuário comum.
  await page.getByRole("searchbox", { name: "Buscar usuário" }).fill("user@borgno");
  await expect(page).toHaveURL(/search=user%40borgno|search=user@borgno/);
  await expect(page.getByRole("row", { name: /Abrir/ })).toHaveCount(1);
  await expect(page.getByRole("row", { name: "Abrir Administrador" })).toHaveCount(0);

  // O termo sobrevive ao reload.
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Buscar usuário" })).toHaveValue("user@borgno");
});

test("todo select tem busca: filtra as opções e escolhe", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/users");
  await page.getByRole("button", { name: "Novo usuário" }).click();
  const dialog = page.getByRole("dialog", { name: "Novo usuário" });

  await dialog.getByRole("combobox", { name: "Cargo" }).click();
  await page.getByRole("combobox", { name: "Buscar cargo..." }).fill("adm");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.getByRole("option", { name: "Administrador" }).click();
  await expect(dialog.getByRole("combobox", { name: "Cargo" })).toHaveText("Administrador");

  const email = uniqueEmail("gabi");
  await dialog.getByLabel("Nome").fill("Gabi Admin");
  await dialog.getByLabel("E-mail").fill(email);
  await dialog.getByLabel("Senha inicial").fill("inicial-123");
  await dialog.getByRole("button", { name: "Criar usuário" }).click();
  await expect(dialog).toBeHidden();

  // O filtro da lista também é pesquisável, dentro do painel de filtros.
  await page.getByRole("button", { name: /^Filtros/ }).click();
  const filtros = page.getByRole("dialog", { name: "Filtros de pesquisa" });
  await filtros.getByRole("combobox", { name: "Cargo" }).click();
  await page.getByRole("combobox", { name: "Buscar cargo..." }).fill("admin");
  await page.getByRole("option", { name: "Administrador" }).click();
  await expect(page).toHaveURL(/role=admin/);
  await expect(page.getByRole("row", { name: "Abrir Gabi Admin" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Usuário Comum|Usuário Renomeado/ })).toHaveCount(0);
});

test("o botão de filtros conta os ativos e limpa todos de uma vez", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/users?role=admin&active=true");
  const botao = page.getByRole("button", { name: /^Filtros/ });
  await expect(botao).toHaveAccessibleName("Filtros, 2 ativos");

  await botao.click();
  const filtros = page.getByRole("dialog", { name: "Filtros de pesquisa" });
  await expect(filtros.getByRole("combobox", { name: "Cargo" })).toHaveText("Administrador");
  await expect(filtros.getByRole("combobox", { name: "Status" })).toHaveText("Ativos");

  await filtros.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page).not.toHaveURL(/role=|active=/);
  await expect(botao).toHaveAccessibleName("Filtros");
  await expect(filtros.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();

  // O período fica no mesmo painel, recolhido; conta como filtro e sai no "Limpar filtros".
  await filtros.getByRole("button", { name: "Período de criação" }).click();
  await filtros.getByLabel("Até").fill("2000-01-01");
  const box = page.getByRole("searchbox", { name: "Buscar usuário" });
  await expect(box).toHaveValue("ate:01/01/2000");
  await expect(botao).toHaveAccessibleName("Filtros, 1 ativo");
  await filtros.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(box).toHaveValue("");
  await expect(botao).toHaveAccessibleName("Filtros");
});

test("a busca aceita campo:valor e o período escrito pelo painel", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/users");
  const box = page.getByRole("searchbox", { name: "Buscar usuário" });

  // O painel insere a chave; o valor curto avisa, o completo filtra. Campos e período ficam recolhidos.
  await page.getByRole("button", { name: /^Filtros/ }).click();
  await page.getByRole("button", { name: "Campos da busca" }).click();
  await page.getByRole("button", { name: "cargo:", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("cargo:");
  await box.fill("cargo:ad");
  await expect(page.getByText("O valor de cargo: é curto demais")).toBeVisible();
  await box.fill("cargo:administrador");
  await expect(page).toHaveURL(/search=cargo%3Aadministrador/);
  // Outros testes da rodada criam admins: o que importa é o usuário comum sair.
  await expect(page.getByRole("row", { name: "Abrir Administrador" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "user@borgno.local" })).toHaveCount(0);

  // Período no passado: ninguém foi criado antes de 2000. Com `cargo:` na caixa, a seção de campos já
  // abre aberta.
  await page.getByRole("button", { name: /^Filtros/ }).click();
  await expect(page.getByRole("button", { name: "cargo:", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Período de criação" }).click();
  await page.getByLabel("Até").fill("2000-01-01");
  await page.keyboard.press("Escape");
  await expect(box).toHaveValue("cargo:administrador ate:01/01/2000");
  await expect(page.getByText("Nenhum usuário encontrado")).toBeVisible();

  await page.getByRole("button", { name: "Limpar busca" }).click();
  await expect(page.getByRole("row", { name: "Abrir Administrador" })).toBeVisible();
});
