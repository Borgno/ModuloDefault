// Marcadores de módulo dentro de arquivos do core. Um trecho que só existe com um módulo instalado
// fica entre duas linhas de comentário:
//
//   // @modulo:chat
//   ...
//   // @modulo:fim
//
// Vale qualquer sintaxe de comentário de linha (`//`, `#`, `{/* */}`, `<!-- -->`), desde que a linha
// tenha só o marcador. Trechos podem ser aninhados. Com o módulo instalado, as linhas ficam como estão
// (marcadores incluídos, para a próxima atualização casar com o Default); sem ele, o trecho sai inteiro.

const MARKER =
  /^\s*(?:\/\/|#|\{\/\*|\/\*|<!--)\s*@modulo:([a-z][a-z0-9-]*)\s*(?:\*\/\}|\*\/|-->)?\s*$/;
const END = "fim";

export class MarkerError extends Error {}

type Marker = { module: string; line: number };

// Lê os marcadores de um texto. Lança MarkerError se um trecho não fecha ou fecha sem abrir.
export function readMarkers(text: string): Marker[] {
  const markers: Marker[] = [];
  let depth = 0;
  text.split("\n").forEach((content, index) => {
    const match = MARKER.exec(content);
    if (!match) return;
    const line = index + 1;
    if (match[1] === END) {
      if (depth === 0) throw new MarkerError(`linha ${line}: @modulo:fim sem trecho aberto`);
      depth -= 1;
    } else {
      depth += 1;
    }
    markers.push({ module: match[1], line });
  });
  if (depth > 0) throw new MarkerError("trecho de módulo sem @modulo:fim");
  return markers;
}

// Módulos citados nos marcadores do texto.
export function markedModules(text: string): Set<string> {
  return new Set(
    readMarkers(text)
      .map((marker) => marker.module)
      .filter((module) => module !== END),
  );
}

// Tira os trechos dos módulos que não estão em `installed`. Um trecho que sai entre duas linhas em
// branco (ou no começo do arquivo) leva uma delas junto, para o resultado continuar no formato do
// prettier.
export function stripMarkers(text: string, installed: ReadonlySet<string>): string {
  readMarkers(text);
  const stack: boolean[] = [];
  const kept: string[] = [];
  let removedBlock = false;
  const keep = (content: string) => {
    const lastBlank = kept.length === 0 || kept[kept.length - 1].trim() === "";
    if (removedBlock && lastBlank && content.trim() === "") return;
    removedBlock = false;
    kept.push(content);
  };
  for (const content of text.split("\n")) {
    const match = MARKER.exec(content);
    const visible = stack.every(Boolean);
    if (match && match[1] !== END) {
      stack.push(installed.has(match[1]));
      if (visible && stack.at(-1)) keep(content);
      continue;
    }
    if (match) {
      const wasKept = stack.every(Boolean);
      stack.pop();
      if (wasKept) keep(content);
      else if (stack.every(Boolean)) removedBlock = true;
      continue;
    }
    if (visible) keep(content);
  }
  return kept.join("\n");
}
