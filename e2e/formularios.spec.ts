import { expect, test } from "@playwright/test";
import { USER, login } from "./helpers";

// Usuário comum: todo usuário com sessão gerencia formulários.
test("cria um formulário com pergunta condicional, edita e apaga", async ({ page }) => {
  const sufixo = Date.now();
  const titulo = `Vistoria ${sufixo}`;

  await login(page, USER.email, USER.password);
  await page.getByRole("link", { name: "Formulários" }).first().click();
  await page.getByRole("link", { name: "Novo formulário" }).click();
  await expect(page.getByRole("heading", { name: "Novo formulário" })).toBeVisible();

  // exact: sem ele o rótulo casa com outros campos com "Título" no nome.
  await page.getByLabel("Título", { exact: true }).fill(titulo);
  await page.getByRole("textbox", { name: "Descrição" }).fill("Preencha na saída do pátio.");

  await page.getByLabel("Texto da pergunta 1").fill("Tem veículo?");
  await page.getByRole("combobox", { name: "Tipo da pergunta 1" }).click();
  await page.getByRole("option", { name: "Caixa de seleção" }).click();
  await page.getByLabel("Opção 1 da pergunta 1").fill("Sim");
  await page.getByRole("button", { name: "Pergunta se escolher “Sim”" }).click();
  await page.getByLabel("Texto da pergunta 1.1.1").fill("Placa");

  // Pré-visualização: responde como no link público, a condicional abre, e nada é enviado.
  await page.getByRole("button", { name: "Pré-visualizar" }).click();
  await expect(page.getByText(titulo, { exact: true })).toBeVisible();
  await expect(page.getByText("Placa")).toHaveCount(0);
  await page.getByLabel("Sim").check();
  await expect(page.getByText("Placa")).toBeVisible();
  await page.getByRole("button", { name: "Editar", exact: true }).click();

  // Sair com alteração não salva pede confirmação.
  await page.getByRole("link", { name: "Voltar" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Descartar as alterações?");
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("heading", { name: "Novo formulário" })).toBeVisible();

  await page.getByRole("button", { name: "Adicionar pergunta" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  // A pergunta 2 ficou sem texto: o servidor recusa e a mensagem aparece nela.
  await expect(page.getByRole("region", { name: "Pergunta 2" })).toContainText(
    "Escreva a pergunta.",
  );
  await page.getByRole("button", { name: "Excluir pergunta 2" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByText("Formulário criado")).toBeVisible();

  await page.getByPlaceholder("Buscar formulário").fill(String(sufixo));
  await expect(page).toHaveURL(new RegExp(`search=${sufixo}`));
  await expect(page.getByRole("row")).toHaveCount(2);
  const linha = page.getByRole("row", { name: new RegExp(titulo) });
  // Duas perguntas: a principal e a condicional.
  await expect(linha.getByRole("cell").nth(1)).toHaveText("2");

  // A linha abre o editor.
  await linha.click();
  await expect(page.getByLabel("Texto da pergunta 1.1.1")).toHaveValue("Placa");
  await expect(page.getByRole("textbox", { name: "Descrição" })).toHaveText(
    "Preencha na saída do pátio.",
  );
  await page.getByLabel("Título", { exact: true }).fill(`${titulo} editada`);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Formulário salvo")).toBeVisible();

  await page.getByRole("button", { name: `Apagar ${titulo} editada` }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Apagar" }).click();
  await expect(page.getByText("Formulário apagado")).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(titulo) })).toHaveCount(0);
});

test("arrasta a última pergunta para o topo e a nova ordem fica salva", async ({ page }) => {
  const sufixo = Date.now();
  const titulo = `Ordem ${sufixo}`;
  const total = 12;

  await login(page, USER.email, USER.password);
  await page.getByRole("link", { name: "Formulários" }).first().click();
  await page.getByRole("link", { name: "Novo formulário" }).click();
  await page.getByLabel("Título", { exact: true }).fill(titulo);
  await page.getByLabel("Texto da pergunta 1").fill("Pergunta 1");
  for (let n = 2; n <= total; n++) {
    await page.getByRole("button", { name: "Adicionar pergunta" }).click();
    // A pergunta nova ganha o foco no frame seguinte; esperar evita que ele roube o foco da alça.
    await expect(page.getByLabel(`Texto da pergunta ${n}`)).toBeFocused();
    await page.getByLabel(`Texto da pergunta ${n}`).fill(`Pergunta ${n}`);
  }

  // Pelo teclado, como o @hello-pangea/dnd permite: espaço pega, setas movem, espaço solta.
  // A última, aberta, vai para o topo de uma vez e continua aberta.
  await page.getByRole("button", { name: `Arrastar pergunta ${total}` }).focus();
  await page.keyboard.press("Space");
  for (let n = 1; n < total; n++) await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Space");
  await expect(page.getByLabel("Texto da pergunta 1")).toHaveValue(`Pergunta ${total}`);
  await expect(page.getByRole("button", { name: "Editar pergunta 2" })).toContainText("Pergunta 1");

  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Formulário criado")).toBeVisible();

  await page.getByPlaceholder("Buscar formulário").fill(String(sufixo));
  await page.getByRole("row", { name: new RegExp(titulo) }).click();
  await expect(page.getByLabel("Texto da pergunta 1")).toHaveValue(`Pergunta ${total}`);
  for (let n = 2; n <= total; n++) {
    await expect(page.getByRole("button", { name: `Editar pergunta ${n}` })).toContainText(
      `Pergunta ${n - 1}`,
    );
  }
});
