// Senha no padrão da empresa: primeiro nome com inicial maiúscula, último sobrenome em minúsculas, sem
// acento, e quatro dígitos aleatórios ("José da Silva" vira "Jose.silva@4821"). Nome de uma palavra só
// fica "Nome@1234". Devolve null quando o nome não tem letra.
function nameWords(fullName: string) {
  return fullName
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}]/gu, ""))
    .filter(Boolean);
}

// O botão Gerar só funciona com uma letra ao menos no nome.
export function canGeneratePassword(fullName: string) {
  return nameWords(fullName).length > 0;
}

export function generatePassword(fullName: string) {
  const words = nameWords(fullName);
  if (words.length === 0) return null;

  const first = words[0];
  const name = first[0].toUpperCase() + first.slice(1).toLowerCase();
  const surname = words.length > 1 ? `.${words[words.length - 1].toLowerCase()}` : "";
  const digits = String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");
  return `${name}${surname}@${digits}`;
}
