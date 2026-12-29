// A descrição do formulário é gravada em HTML pelo RichTextEditor. As descrições antigas são texto
// puro com quebra de linha, e continuam assim até alguém editá-las.

// Texto puro não começa com tag: é assim que a descrição antiga é reconhecida.
export function ehHtml(texto: string) {
  return /^\s*<[a-z][\s\S]*>/i.test(texto);
}

function escapar(texto: string) {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Texto puro vira um parágrafo por linha, para o editor não juntar tudo numa linha só.
export function textoParaHtml(texto: string) {
  if (!texto || ehHtml(texto)) return texto;
  return texto
    .split(/\r?\n/)
    .map((linha) => `<p>${escapar(linha)}</p>`)
    .join("");
}

// O TipTap devolve "<p></p>" para o editor vazio.
export function normalizarHtml(html: string) {
  return html === "<p></p>" ? "" : html;
}
