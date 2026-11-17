import { createHash, randomBytes } from "node:crypto";
import { markedModules, stripMarkers } from "./markers";

export const CORE = "core";

export type ModuleSpec = {
  descricao: string;
  requer: string[];
  dependencias: string[];
  arquivos: string[];
};

export type Manifest = {
  modulos: Record<string, ModuleSpec>;
  // Arquivos que existem só no Default (o próprio script e o catálogo).
  soNoDefault: string[];
  // Copiados na criação e depois do projeto: a atualização não mexe neles.
  doProjeto: string[];
};

// Um arquivo como sai do Default: link simbólico guarda o alvo no conteúdo, como no git.
export type SourceFile = { path: string; content: Buffer; mode: "file" | "executable" | "symlink" };

export function parseManifest(text: string): Manifest {
  const raw = JSON.parse(text) as Partial<Manifest>;
  return {
    modulos: raw.modulos ?? {},
    soNoDefault: raw.soNoDefault ?? [],
    doProjeto: raw.doProjeto ?? [],
  };
}

const matches = (path: string, entry: string) =>
  entry.endsWith("/") ? path.startsWith(entry) : path === entry;

// Módulo dono do arquivo: o opcional que o lista, ou o core.
export function moduleOf(path: string, manifest: Manifest): string {
  for (const [name, spec] of Object.entries(manifest.modulos)) {
    if (spec.arquivos.some((entry) => matches(path, entry))) return name;
  }
  return CORE;
}

export const isDefaultOnly = (path: string, manifest: Manifest) =>
  manifest.soNoDefault.some((entry) => matches(path, entry));

export const isProjectOwned = (path: string, manifest: Manifest) =>
  manifest.doProjeto.some((entry) => matches(path, entry));

// Os módulos pedidos mais os que eles exigem. Lança erro com nome desconhecido.
export function resolveModules(requested: Iterable<string>, manifest: Manifest): Set<string> {
  const resolved = new Set<string>();
  const visit = (name: string) => {
    if (name === CORE || resolved.has(name)) return;
    const spec = manifest.modulos[name];
    if (!spec) {
      const known = Object.keys(manifest.modulos).join(", ");
      throw new Error(`módulo desconhecido: ${name} (existem: ${known})`);
    }
    resolved.add(name);
    spec.requer.forEach(visit);
  };
  for (const name of requested) visit(name);
  return resolved;
}

// Texto é o que não tem byte nulo; só nele os marcadores são lidos.
export const isText = (content: Buffer) => !content.includes(0);

export function fileModules(file: SourceFile): Set<string> {
  if (file.mode === "symlink" || !isText(file.content)) return new Set();
  const text = file.content.toString("utf8");
  return text.includes("@modulo:") ? markedModules(text) : new Set();
}

// package.json do projeto: nome próprio, sem as dependências dos módulos de fora e sem o script
// `modulos`, que só roda de dentro do Default.
export function processPackageJson(content: Buffer, removed: string[], name: string | undefined) {
  const pkg = JSON.parse(content.toString("utf8")) as Record<string, unknown>;
  if (name) pkg.name = name;
  const scripts = pkg.scripts as Record<string, string> | undefined;
  if (scripts) delete scripts.modulos;
  for (const field of ["dependencies", "devDependencies"]) {
    const deps = pkg[field] as Record<string, string> | undefined;
    if (deps) for (const dep of removed) delete deps[dep];
  }
  return Buffer.from(`${JSON.stringify(pkg, null, 2)}\n`);
}

// Formata um arquivo que perdeu trechos (o prettier do Default), para ele sair como se tivesse sido
// escrito assim. Devolve o texto como está quando o tipo de arquivo não é formatável.
export type Formatter = (path: string, text: string) => Promise<string>;

// Arquivos do projeto com os módulos `installed`: o core, os módulos e os trechos marcados deles.
export async function projectFiles(
  source: SourceFile[],
  manifest: Manifest,
  installed: ReadonlySet<string>,
  options: { name?: string; format?: Formatter } = {},
): Promise<SourceFile[]> {
  const removedDeps = Object.entries(manifest.modulos)
    .filter(([name]) => !installed.has(name))
    .flatMap(([, spec]) => spec.dependencias);

  const kept = source
    .filter((file) => !isDefaultOnly(file.path, manifest))
    .filter((file) => {
      const owner = moduleOf(file.path, manifest);
      return owner === CORE || installed.has(owner);
    });

  return Promise.all(
    kept.map(async (file) => {
      if (file.path === "package.json") {
        return { ...file, content: processPackageJson(file.content, removedDeps, options.name) };
      }
      const modules = fileModules(file);
      if ([...modules].every((name) => installed.has(name))) return file;
      const stripped = stripMarkers(file.content.toString("utf8"), installed);
      const text = options.format ? await options.format(file.path, stripped) : stripped;
      return { ...file, content: Buffer.from(text) };
    }),
  );
}

// Acrescenta ao package.json do projeto as dependências `deps` que faltam, com a versão e o campo
// (dependencies ou devDependencies) do package.json do Default. O resto do arquivo fica como está.
export function addDependencies(project: string, fromDefault: string, deps: string[]) {
  const pkg = JSON.parse(project) as Record<string, unknown>;
  const source = JSON.parse(fromDefault) as Record<string, Record<string, string> | undefined>;
  const added: string[] = [];
  for (const dep of deps) {
    for (const field of ["dependencies", "devDependencies"]) {
      const version = source[field]?.[dep];
      if (!version) continue;
      const current = (pkg[field] ?? {}) as Record<string, string>;
      const other = field === "dependencies" ? "devDependencies" : "dependencies";
      const elsewhere = (pkg[other] as Record<string, string> | undefined)?.[dep];
      if (current[dep] || elsewhere) break;
      current[dep] = version;
      pkg[field] = Object.fromEntries(
        Object.entries(current).sort(([a], [b]) => a.localeCompare(b)),
      );
      added.push(`${dep}@${version}`);
      break;
    }
  }
  return { text: `${JSON.stringify(pkg, null, 2)}\n`, added };
}

export const hashOf = (content: Buffer) => createHash("sha256").update(content).digest("hex");

// .env de dev a partir do .env.example do projeto: segredo de sessão aleatório e a senha de dev do
// admin@local.test. Fica fora do git (está no .gitignore) e fora do lock.
export function devEnv(example: string, secret = randomBytes(48).toString("base64")): string {
  return example
    .replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${secret}`)
    .replace(/^SEED_PASSWORD=.*$/m, "SEED_PASSWORD=12345678");
}
