// Cria um projeto a partir do Default com os módulos escolhidos, e depois atualiza o projeto um
// módulo por vez. Roda de dentro do Default: `bun run modulos <comando>`. Guia em docs/MODULOS.md.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  addDependencies,
  CORE,
  devEnv,
  fileModules,
  hashOf,
  isProjectOwned,
  moduleOf,
  parseManifest,
  projectFiles,
  resolveModules,
  type Formatter,
  type Manifest,
  type SourceFile,
} from "./modulos/catalog";
import { readMarkers } from "./modulos/markers";

const DEFAULT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

// O prettier do Default, com a config dele: o arquivo gerado passa no format:check do projeto.
const formatWithPrettier: Formatter = async (path, text) => {
  const prettier = await import("prettier");
  const filepath = join(DEFAULT_DIR, path);
  const info = await prettier.getFileInfo(filepath);
  if (info.ignored || !info.inferredParser) return text;
  const config = (await prettier.resolveConfig(filepath)) ?? {};
  return prettier.format(text, { ...config, filepath });
};
const LOCK_FILE = "default.lock.json";
// Versão do Default de um arquivo em conflito, para o merge à mão.
const CONFLICT_DIR = ".tmp/default";

type Lock = {
  origem: { ref: string; commit: string };
  modulos: string[];
  // Hash de cada arquivo como saiu do Default na última criação ou atualização.
  arquivos: Record<string, string>;
};

// O lock vai no git do projeto: sai no formato do prettier, como o resto.
const lockText = (lock: Lock) =>
  formatWithPrettier(LOCK_FILE, `${JSON.stringify(lock, null, 2)}\n`);

function git(args: string[], input?: string): Buffer {
  const result = spawnSync("git", args, {
    cwd: DEFAULT_DIR,
    input,
    maxBuffer: 1024 * 1024 * 512,
  });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")}: ${result.stderr.toString().trim()}`);
  }
  return result.stdout;
}

type Source = { commit: string; files: SourceFile[]; manifest: Manifest };

// Pasta de trabalho do Default, com o que ainda não foi commitado. Só para testar o script e os
// marcadores antes do commit: o lock registra "local" e não um commit.
function readWorkingTree(): Source {
  const files = workingTreePaths(DEFAULT_DIR).map((path): SourceFile => {
    const full = join(DEFAULT_DIR, path);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink())
      return { path, content: Buffer.from(readlinkSync(full)), mode: "symlink" };
    return { path, content: readFileSync(full), mode: stat.mode & 0o100 ? "executable" : "file" };
  });
  const manifest = parseManifest(readFileSync(join(DEFAULT_DIR, "modulos.json"), "utf8"));
  return { commit: "local", files, manifest };
}

function workingTreePaths(dir: string): string[] {
  return spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: dir,
  })
    .stdout.toString()
    .split("\0")
    .filter((path) => path && existsSync(join(dir, path)));
}

// Arquivos do Default no ref, lidos do git: o que não foi commitado não vai para os projetos.
function readSource(ref: string): Source {
  if (ref === "local") return readWorkingTree();
  const commit = git(["rev-parse", "--verify", `${ref}^{commit}`])
    .toString()
    .trim();
  const entries = git(["ls-tree", "-r", "-z", commit])
    .toString()
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const [meta, path] = line.split("\t");
      const [mode, type, sha] = meta.split(" ");
      return { mode, type, sha, path };
    })
    .filter((entry) => entry.type === "blob");

  // Um `git cat-file --batch` para todos, em vez de um processo por arquivo.
  const output = git(["cat-file", "--batch"], `${entries.map((entry) => entry.sha).join("\n")}\n`);
  const contents: Buffer[] = [];
  let offset = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const headerEnd = output.indexOf(0x0a, offset);
    const size = Number(output.subarray(offset, headerEnd).toString().split(" ")[2]);
    contents.push(output.subarray(headerEnd + 1, headerEnd + 1 + size));
    offset = headerEnd + 1 + size + 1;
  }

  const files = entries.map((entry, i): SourceFile => ({
    path: entry.path,
    content: contents[i],
    mode: entry.mode === "120000" ? "symlink" : entry.mode === "100755" ? "executable" : "file",
  }));
  const manifestFile = files.find((file) => file.path === "modulos.json");
  if (!manifestFile) throw new Error(`modulos.json não existe em ${ref}`);
  return { commit, files, manifest: parseManifest(manifestFile.content.toString("utf8")) };
}

function readLocal(path: string): Buffer | null {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return Buffer.from(readlinkSync(path));
    return readFileSync(path);
  } catch {
    return null;
  }
}

function writeFile(root: string, file: SourceFile) {
  const target = join(root, file.path);
  mkdirSync(dirname(target), { recursive: true });
  rmSync(target, { force: true });
  if (file.mode === "symlink") {
    symlinkSync(file.content.toString("utf8"), target);
    return;
  }
  writeFileSync(target, file.content);
  if (file.mode === "executable") chmodSync(target, 0o755);
}

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const [key, value] = arg.slice(2).split("=", 2);
    if (value !== undefined) flags.set(key, value);
    else if (argv[i + 1] && !argv[i + 1].startsWith("--") && ["com", "nome", "ref"].includes(key)) {
      flags.set(key, argv[i + 1]);
      i += 1;
    } else flags.set(key, true);
  }
  return { positional, flags };
}

const list = (value: string | true | undefined) =>
  typeof value === "string"
    ? value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

// --- lista ------------------------------------------------------------------------------------------

function cmdList(ref: string) {
  const { manifest } = readSource(ref);
  console.log(
    `${CORE}: login, sessão, usuários com audit, perfil, dashboard, layout e design system`,
  );
  for (const [name, spec] of Object.entries(manifest.modulos)) {
    const requires = spec.requer.length ? ` (requer ${spec.requer.join(", ")})` : "";
    console.log(`${name}: ${spec.descricao}${requires}`);
  }
}

// --- novo -------------------------------------------------------------------------------------------

async function cmdNew(dest: string | undefined, flags: Map<string, string | true>, ref: string) {
  if (!dest)
    throw new Error("uso: bun run modulos novo <pasta> [--com chat,notificacoes] [--nome x]");
  const root = resolve(process.cwd(), dest);
  if (existsSync(root) && readdirSync(root).length > 0) {
    throw new Error(`${root} já existe e não está vazia`);
  }

  const { commit, files: source, manifest } = readSource(ref);
  const installed = resolveModules(list(flags.get("com")), manifest);
  const name = typeof flags.get("nome") === "string" ? (flags.get("nome") as string) : undefined;
  const files = await projectFiles(source, manifest, installed, {
    name,
    format: formatWithPrettier,
  });

  mkdirSync(root, { recursive: true });
  for (const file of files) writeFile(root, file);

  const lock: Lock = {
    origem: { ref, commit },
    modulos: [...installed].sort(),
    arquivos: Object.fromEntries(
      files
        .filter((file) => !isProjectOwned(file.path, manifest))
        .map((file) => [file.path, hashOf(file.content)]),
    ),
  };
  writeFileSync(join(root, LOCK_FILE), await lockText(lock));

  const example = files.find((file) => file.path === ".env.example");
  if (example) writeFileSync(join(root, ".env"), devEnv(example.content.toString("utf8")));

  const modules = lock.modulos.length ? lock.modulos.join(", ") : "nenhum";
  console.log(`Projeto criado em ${root}`);
  console.log(
    `Core e módulos: ${modules}. ${files.length} arquivos, Default em ${commit.slice(0, 7)}.`,
  );
  console.log("\nPróximos passos:");
  console.log(`  cd ${dest}`);
  console.log("  git init && bun install && bun run dev");
  console.log(
    "  o .env de dev já foi gerado; entre com admin@borgno.local ou user@borgno.local, senha test1234",
  );
  console.log(
    `  troque o nome e os ícones (public/manifest.webmanifest, public/icons/) e o ${LOCK_FILE} vai no git`,
  );
}

// --- atualizar --------------------------------------------------------------------------------------

type Action =
  | { kind: "novo" | "atualizado" | "igual"; file: SourceFile }
  | { kind: "conflito"; file: SourceFile; reason: string }
  | { kind: "apagado-no-projeto"; file: SourceFile }
  | { kind: "removido"; path: string }
  | { kind: "conflito-remocao"; path: string };

async function cmdUpdate(
  dest: string | undefined,
  args: string[],
  flags: Map<string, string | true>,
  ref: string,
) {
  if (!dest)
    throw new Error("uso: bun run modulos atualizar <pasta> [core|módulo...] [--aplicar] [--diff]");
  const root = resolve(process.cwd(), dest);
  const lockPath = join(root, LOCK_FILE);
  if (!existsSync(lockPath))
    throw new Error(`${lockPath} não existe: o projeto não nasceu do script`);
  const lock = JSON.parse(readFileSync(lockPath, "utf8")) as Lock;

  const { commit, files: source, manifest } = readSource(ref);
  const requested = args.filter((name) => name !== CORE);
  const before = new Set(lock.modulos);
  const installed = resolveModules([...before, ...requested], manifest);
  const added = new Set([...installed].filter((name) => !before.has(name)));
  // Sem módulo na linha de comando: core e tudo o que está instalado.
  const scope = args.length
    ? new Set([...resolveModules(requested, manifest), ...(args.includes(CORE) ? [CORE] : [])])
    : new Set([CORE, ...installed]);
  for (const name of added) scope.add(name);

  const inScope = (path: string) => scope.has(moduleOf(path, manifest));
  const allFiles = await projectFiles(source, manifest, installed, { format: formatWithPrettier });
  const files = allFiles.filter((file) => !isProjectOwned(file.path, manifest));
  // Módulo novo no projeto também traz os trechos dele que ficam em arquivos de fora do escopo.
  const touchesAdded = (file: SourceFile) => [...fileModules(file)].some((name) => added.has(name));
  // Arquivo do projeto que faz parte de um módulo novo (o store dele) e ainda não existe: é criado, e
  // dali em diante é do projeto.
  const ownedToCreate = allFiles.filter(
    (file) =>
      isProjectOwned(file.path, manifest) &&
      added.has(moduleOf(file.path, manifest)) &&
      !readLocal(join(root, file.path)),
  );
  // Arquivos do projeto (.env.example...) com trecho de módulo novo: o script não mexe, só avisa.
  const ownedToReview = allFiles.filter(
    (file) =>
      isProjectOwned(file.path, manifest) && touchesAdded(file) && !ownedToCreate.includes(file),
  );
  const target = files.filter((file) => inScope(file.path) || touchesAdded(file));
  const targetPaths = new Set(target.map((file) => file.path));

  const actions: Action[] = target.map((file): Action => {
    const local = readLocal(join(root, file.path));
    const known = lock.arquivos[file.path];
    if (!local) return known ? { kind: "apagado-no-projeto", file } : { kind: "novo", file };
    const localHash = hashOf(local);
    if (localHash === hashOf(file.content)) return { kind: "igual", file };
    if (known && localHash === known) return { kind: "atualizado", file };
    return {
      kind: "conflito",
      file,
      reason: known
        ? "alterado no projeto e no Default"
        : "o projeto tem um arquivo próprio neste caminho",
    };
  });
  for (const path of Object.keys(lock.arquivos)) {
    if (targetPaths.has(path) || !inScope(path)) continue;
    if (moduleOf(path, manifest) !== CORE && !installed.has(moduleOf(path, manifest))) continue;
    const local = readLocal(join(root, path));
    if (!local) continue;
    actions.push(
      hashOf(local) === lock.arquivos[path]
        ? { kind: "removido", path }
        : { kind: "conflito-remocao", path },
    );
  }

  report(actions, scope, added, commit, lock);
  if (flags.has("diff")) showDiff(root, actions);
  const apply = flags.has("aplicar");
  if (ownedToCreate.length) {
    console.log(
      "\nArquivos do projeto que os módulos novos trazem (criados, e depois do projeto):",
    );
    for (const file of ownedToCreate) console.log(`  ${file.path}`);
  }
  if (ownedToReview.length) {
    console.log(
      `\nArquivos do projeto com trecho dos módulos novos, para ajustar à mão (a versão do Default vai para ${CONFLICT_DIR}/):`,
    );
    for (const file of ownedToReview) console.log(`  ${file.path}`);
  }

  const newDeps = missingDependencies(root, manifest, installed, source, apply);
  if (!apply) {
    console.log("\nNada foi gravado. Rode de novo com --aplicar para gravar.");
    return;
  }

  const hashes = { ...lock.arquivos };
  for (const file of ownedToCreate) writeFile(root, file);
  for (const file of ownedToReview) writeFile(join(root, CONFLICT_DIR), file);
  for (const action of actions) {
    switch (action.kind) {
      case "novo":
      case "atualizado":
        writeFile(root, action.file);
        hashes[action.file.path] = hashOf(action.file.content);
        break;
      case "igual":
        hashes[action.file.path] = hashOf(action.file.content);
        break;
      case "conflito":
        // O arquivo do projeto fica; a versão do Default vai para o lado, e o lock continua com o
        // hash antigo, para a próxima atualização ainda acusar o conflito até o merge.
        writeFile(join(root, CONFLICT_DIR), action.file);
        break;
      case "removido":
        rmSync(join(root, action.path), { force: true });
        delete hashes[action.path];
        break;
      case "apagado-no-projeto":
      case "conflito-remocao":
        break;
    }
  }
  const next: Lock = { origem: { ref, commit }, modulos: [...installed].sort(), arquivos: hashes };
  writeFileSync(lockPath, await lockText(next));
  console.log(`\nGravado. ${LOCK_FILE} aponta para ${commit.slice(0, 7)}.`);
  if (newDeps.length)
    console.log("Rode bun install no projeto para instalar as dependências novas.");
}

function report(
  actions: Action[],
  scope: Set<string>,
  added: Set<string>,
  commit: string,
  lock: Lock,
) {
  console.log(
    `Default ${lock.origem.commit.slice(0, 7)} → ${commit.slice(0, 7)}. Escopo: ${[...scope].join(", ")}.`,
  );
  if (added.size) console.log(`Módulos novos no projeto: ${[...added].join(", ")}.`);
  const groups: Array<[string, (action: Action) => boolean]> = [
    ["Novos", (a) => a.kind === "novo"],
    ["Atualizados", (a) => a.kind === "atualizado"],
    ["Removidos no Default", (a) => a.kind === "removido"],
    [
      "Conflitos (o projeto mudou o arquivo; a versão do Default vai para .tmp/default/)",
      (a) => a.kind === "conflito",
    ],
    [
      "Removidos no Default, mas alterados no projeto (ficam)",
      (a) => a.kind === "conflito-remocao",
    ],
    ["Apagados no projeto (não voltam)", (a) => a.kind === "apagado-no-projeto"],
  ];
  for (const [title, test] of groups) {
    const items = actions.filter(test);
    if (!items.length) continue;
    console.log(`\n${title}:`);
    for (const item of items) {
      const path = "file" in item ? item.file.path : item.path;
      const reason = item.kind === "conflito" ? `  (${item.reason})` : "";
      console.log(`  ${path}${reason}`);
    }
  }
  const unchanged = actions.filter((a) => a.kind === "igual").length;
  console.log(`\n${unchanged} arquivo(s) já iguais ao Default.`);
}

// Diff de cada arquivo que muda, do projeto para o Default, pelo git diff.
function showDiff(root: string, actions: Action[]) {
  const temp = mkdtempSync(join(tmpdir(), "modulos-"));
  try {
    for (const action of actions) {
      if (action.kind !== "novo" && action.kind !== "atualizado" && action.kind !== "conflito")
        continue;
      writeFile(temp, action.file);
      const local = join(root, action.file.path);
      spawnSync(
        "git",
        [
          "--no-pager",
          "diff",
          "--no-index",
          "--color=auto",
          existsSync(local) ? local : "/dev/null",
          join(temp, action.file.path),
        ],
        { stdio: "inherit" },
      );
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

// Dependências dos módulos instalados que faltam no package.json do projeto. Com --aplicar elas entram
// com a versão do Default; sem, o relatório só lista.
function missingDependencies(
  root: string,
  manifest: Manifest,
  installed: Set<string>,
  source: SourceFile[],
  apply: boolean,
) {
  const pkgPath = join(root, "package.json");
  const fromDefault = source.find((file) => file.path === "package.json");
  if (!existsSync(pkgPath) || !fromDefault) return [];
  const deps = [...installed].flatMap((name) => manifest.modulos[name].dependencias);
  const { text, added } = addDependencies(
    readFileSync(pkgPath, "utf8"),
    fromDefault.content.toString("utf8"),
    deps,
  );
  if (!added.length) return [];
  if (apply) writeFileSync(pkgPath, text);
  console.log(
    apply
      ? `\nDependências adicionadas ao package.json: ${added.join(", ")}`
      : `\nDependências que entram no package.json com --aplicar: ${added.join(", ")}`,
  );
  return added;
}

// --- verificar --------------------------------------------------------------------------------------

// Confere o Default na pasta de trabalho: marcadores fechados, nomes de módulo e caminhos do catálogo.
export function verify(dir = DEFAULT_DIR): string[] {
  const manifest = parseManifest(readFileSync(join(dir, "modulos.json"), "utf8"));
  const tracked = workingTreePaths(dir);
  const problems: string[] = [];

  for (const [name, spec] of Object.entries(manifest.modulos)) {
    for (const required of spec.requer) {
      if (!manifest.modulos[required]) problems.push(`${name} requer ${required}, que não existe`);
    }
    for (const entry of spec.arquivos) {
      const found = entry.endsWith("/")
        ? tracked.some((path) => path.startsWith(entry))
        : tracked.includes(entry);
      if (!found) problems.push(`${name}: ${entry} não existe`);
    }
  }
  for (const path of tracked) {
    if (lstatSync(join(dir, path)).isSymbolicLink()) continue;
    const content = readFileSync(join(dir, path));
    if (content.includes(0)) continue;
    const text = content.toString("utf8");
    if (!text.includes("@modulo:")) continue;
    try {
      for (const marker of readMarkers(text)) {
        if (marker.module !== "fim" && !manifest.modulos[marker.module]) {
          problems.push(`${path}:${marker.line}: módulo ${marker.module} não está no catálogo`);
        }
      }
    } catch (error) {
      problems.push(`${path}: ${(error as Error).message}`);
    }
  }
  return problems;
}

// --- main -------------------------------------------------------------------------------------------

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest);
  const ref = flags.has("local")
    ? "local"
    : typeof flags.get("ref") === "string"
      ? (flags.get("ref") as string)
      : "HEAD";

  switch (command) {
    case "lista":
      return cmdList(ref);
    case "novo":
      return await cmdNew(positional[0], flags, ref);
    case "atualizar":
      return await cmdUpdate(positional[0], positional.slice(1), flags, ref);
    case "verificar": {
      const problems = verify();
      problems.forEach((problem) => console.error(problem));
      if (problems.length) process.exitCode = 1;
      else console.log("Catálogo e marcadores em ordem.");
      return;
    }
    default:
      console.log(
        "uso: bun run modulos <lista|novo|atualizar|verificar> (guia em docs/MODULOS.md)",
      );
      process.exitCode = command ? 1 : 0;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
