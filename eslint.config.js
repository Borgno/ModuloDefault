import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["build/", ".react-router/", "coverage/"]),

  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },

  // Frontend: navegador, hooks do React
  {
    files: ["app/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/server/**", "@prisma/client"],
              message:
                "ARCHITECTURE_VIOLATION: o frontend fala com o backend só por app/lib/api.ts, nunca importando o servidor.",
            },
            {
              group: ["~/components/ui/select", "**/components/ui/select"],
              message:
                "Todo select é pesquisável: use SearchableSelect (~/components/patterns/SearchableSelect).",
            },
          ],
        },
      ],
    },
  },

  // Código usado pelos dois lados: não importa a página nem o servidor.
  {
    files: ["shared/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["~/*", "**/app/**", "**/server/**"],
              message:
                "ARCHITECTURE_VIOLATION: shared/ é usado pelos dois lados e não importa nenhum deles.",
            },
          ],
        },
      ],
    },
  },

  // Backend: Node
  {
    files: ["server/**/*.ts"],
    languageOptions: { globals: globals.node },
  },

  // Acesso a dados só nos `*.store.ts` de server/services/: o service tem a regra e fala com o store
  // pelo contrato do `*.model.ts`. Testes ficam de fora: eles leem o store para conferir o efeito de
  // uma requisição.
  {
    files: ["server/**/*.ts"],
    ignores: ["**/*.test.ts", "server/test/**", "server/services/**/*.store.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/lib/memoryStore*", "**/lib/prisma*", "@prisma/client"],
              message:
                "ARCHITECTURE_VIOLATION: acesso a dados só nos *.store.ts de server/services/.",
            },
          ],
        },
      ],
    },
  },

  // Desliga as regras de estilo que o Prettier cuida
  prettier,
]);
