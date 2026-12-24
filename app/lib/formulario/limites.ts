// Limites do anexo numa pergunta de arquivo. O projeto que recebe as respostas confere de novo no
// servidor: estes só evitam começar um envio que vai ser recusado.
export const TAMANHO_MAXIMO_ANEXO = 10 * 1024 * 1024;
export const MAX_ARQUIVOS_POR_CAMPO = 10;
export const TAMANHO_MAXIMO_ENVIO = 60 * 1024 * 1024;

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
