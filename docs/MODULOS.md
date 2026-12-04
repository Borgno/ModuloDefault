---
tags: [modulos, template]
status: current
updated: 2026-12-04
related:
  - ../README.md
---

# Módulos do Default

Um projeto novo nasce do Default com o core e só os módulos que ele usa. Depois ele atualiza um
módulo por vez, sem copiar o programa inteiro de novo. Quem faz as duas coisas é o
`server/scripts/modulos.ts`, que roda de dentro do Default.

## Core e módulos

| Módulo         | O que traz                                                                  | Requer         |
| :------------- | :-------------------------------------------------------------------------- | :------------- |
| `core`         | login, sessão, usuários com audit, perfil, dashboard, layout, design system | sempre vem     |
| `notificacoes` | sininho com avisos, stream SSE, Web Push, som, configurações por tipo       |                |
| `chat`         | conversas de duas pessoas e em grupo, menção, resposta, reação              | `notificacoes` |
| `formularios`  | criador de formulários com perguntas condicionais e pré-visualização        |                |

O catálogo é o `modulos.json`: cada módulo lista os arquivos e as pastas dele (caminho terminado em
`/`), o que ele requer e as dependências do `package.json` que só ele usa. Arquivo fora do catálogo é
do core.

## Comandos

```bash
bun run modulos lista
bun run modulos novo ../MeuProjeto --com chat --nome meu-projeto
bun run modulos atualizar ../MeuProjeto                # core e todos os módulos instalados
bun run modulos atualizar ../MeuProjeto notificacoes   # só um módulo
bun run modulos atualizar ../MeuProjeto chat           # módulo novo no projeto
bun run modulos verificar
```

- Os arquivos saem do **commit** do Default (`HEAD`, ou `--ref <branch|tag|commit>`). Mudança sem
  commit não vai para os projetos. `--local` lê a pasta de trabalho, só para testar antes do commit.
- `atualizar` só mostra o que faria. `--diff` mostra o diff de cada arquivo, e `--aplicar` grava.
- `--com chat` traz também `notificacoes`, que o chat requer.
- `novo` gera também o `.env` de dev a partir do `.env.example`, com `SESSION_SECRET` aleatório. Ele
  fica fora do git e do lock. Os usuários de teste vêm do seed (`admin@borgno.local` e
  `user@borgno.local`, senha `test1234`).

## O lock do projeto

O `novo` grava `default.lock.json` na raiz do projeto, que vai para o git dele. Ele guarda o commit do
Default, os módulos instalados e o hash de cada arquivo como saiu do Default. Na atualização, cada
arquivo cai num destes casos:

| Caso                                     | O que acontece                                                     |
| :--------------------------------------- | :----------------------------------------------------------------- |
| O projeto não mexeu e o Default mudou    | atualizado                                                         |
| O projeto mexeu e o Default também       | conflito: o do projeto fica, o do Default vai para `.tmp/default/` |
| Arquivo novo no Default                  | criado                                                             |
| Removido no Default, intacto no projeto  | apagado                                                            |
| Removido no Default, alterado no projeto | fica, e o relatório avisa                                          |
| Apagado pelo projeto                     | não volta                                                          |

O conflito continua aparecendo nas próximas atualizações até o merge à mão. Depois dele, rodar
`atualizar` de novo acerta o lock.

`README.md`, `CLAUDE.md`, `AGENTS.md`, `.env.example` e `package.json` são do projeto (`doProjeto` no
catálogo): saem na criação e a atualização não mexe neles, com uma exceção: quando um módulo entra,
o `--aplicar` acrescenta ao `package.json` as dependências dele que faltam, com a versão do Default
(depois, `bun install` no projeto). Os outros arquivos do projeto que têm trecho do módulo novo, como
as variáveis VAPID do `.env.example`, o relatório só lista.

Os `*.store.ts` de `server/services/` também são `doProjeto`: é neles que o projeto liga o banco dele
(ver `docs/PATTERNS/BACKEND-ARCH.md`). A regra fica nos `*.service.ts`, que seguem atualizando. Store
de um módulo que entra depois no projeto é criado pelo `--aplicar` com a versão em memória do Default,
para o projeto trocar pelo banco.

## Trecho de módulo dentro de arquivo do core

O que só existe com um módulo instalado fica entre duas linhas de comentário, com o nome dele:

```tsx
// @modulo:notificacoes
import { NotificationBell } from "./NotificationBell";
// @modulo:fim

{
  /* @modulo:notificacoes */
}
<NotificationBell />;
{
  /* @modulo:fim */
}
```

Vale `//`, `#`, `{/* */}` e `<!-- -->`, com a linha só com o marcador. Trechos podem ser aninhados
(um de `chat` dentro de um de `notificacoes`). Sem o módulo, o trecho sai inteiro e o arquivo passa
pelo prettier do Default. Para o arquivo sem o trecho continuar válido:

- O trecho é uma unidade inteira: um import, uma instrução, um item de lista, um membro de união. Import
  de um módulo fica em linha própria dentro do trecho, mesmo que repita o pacote de outro import.
- Nada fora do trecho pode depender só dele: uma variável usada só ali entra no trecho, senão o lint
  acusa variável sem uso. Para somar ou juntar valores, o core cria a lista e o trecho faz `push`.
- Sem `else` que atravesse o marcador: o trecho do módulo faz o caso dele e retorna, e o core segue.
- Em união de tipos, o último membro é do core, para o `;` final não ficar dentro do trecho.

`bun run modulos verificar` (também no `test:run`) confere marcadores abertos e nomes fora do
catálogo. Ele não prova que o projeto gerado compila: depois de mexer em marcador, gere um projeto sem
o módulo e rode os gates nele.

```bash
bun run modulos novo /tmp/so-core --local
cd /tmp/so-core && bun install && bun run typecheck && bun run typecheck:api && bun run lint
```

## Módulo novo

1. Ponha os arquivos dele numa pasta própria quando der (`app/routes/<nome>/`,
   `server/services/<nome>/`) e liste no `modulos.json`.
2. Marque os pontos de ligação no core: rota em `app/routes.ts`, router em `server/routes/index.ts`,
   item em `app/config/navigation.ts`, tag do contrato em `server/app.ts`, coleção no
   `server/lib/memoryStore.ts`.
3. O acesso a dados do módulo fica no `<nome>.store.ts` dele, com a interface no `<nome>.model.ts`.
   Liste o store em `doProjeto`.
4. Rode `verificar` e os gates num projeto gerado sem o módulo.
