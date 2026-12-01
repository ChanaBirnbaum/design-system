# ips-design-system — prototype for the @ips/design-tokens spec

Verified with Node 22.23, npm 10.9 (npm workspaces).

| Folder | What it is |
| --- | --- |
| `packages/design-tokens` | `@ips/design-tokens`: token source in `tokens/` (developer-owned, edited with `npm run tokens`; see CONTRIBUTING.md), Style Dictionary 5 build, tests, scripts |
| `packages/eslint-plugin` | `@ips/eslint-plugin` with `no-hardcoded-design-values` |
| `packages/stylelint-config` | `@ips/stylelint-config` |
| `examples/ui-library` | The parts of `ui-library` that change: `createIpsTheme`, Storybook 10 config (guide for 8 and 10: `STORYBOOK.md`), Foundations docs, visual tests. In the real monorepo this lives in `packages/ui-library`. |
| `examples/tailwind-service`, `examples/css-service` | The same service page built with Tailwind v4 / plain CSS on the tokens only (no React, no MUI) |
| `examples/mfe` | Module Federation configs and mount code for shell / modern remote / legacy (MUI v4) remote |
| `azure-pipelines/` | `setup.yml`, `pr-validation.yml`, `release.yml` (syntax-checked only) |
| `scripts/` | `azdo.mjs` (PRs/comments via REST), `sync-codeowners.mjs` |

```bash
npm install          # uses the registry npm is configured with (inside the IPS network: the organisation feed)
npm run build && npm test
npm run lint -w @ips/design-tokens
```

Initial token values came from the Figma file **Design-System** (`d7lPp7EgiBFJ9YM6J8rZ2X`, Nov 2026); since then they are maintained in code (`packages/design-tokens/CONTRIBUTING.md`). Design issues found in Figma: `packages/design-tokens/FIGMA-REPORT.md`.
