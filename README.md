# Malalang Fast Food

A monorepo for managing a small fast-food business, starting with the chips/fries operation.

## Applications

- `apps/client` — business workspace for recording sales, expenses, stock and product pricing.
- `apps/admin` — administration and reporting workspace.

## Shared packages

- `packages/business` — reusable business calculations (cost, revenue, profit and break-even).
- `packages/contracts` — shared TypeScript types and validation contracts.
- `packages/typescript-config` — shared TypeScript configuration.

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS, pnpm workspaces, Turborepo and Biome.

Database integration is intentionally not selected yet. The first version can be developed with local/demo data, then connected to a production database once the deployment and data requirements are confirmed.

## Requirements

- Node.js 24 LTS
- pnpm 10+

## Getting started

```bash
corepack enable
pnpm install
pnpm dev
```

The client runs on http://localhost:3000 and the admin app runs on http://localhost:3001.

## Useful commands

- `pnpm dev` — run both apps
- `pnpm build` — build all apps and packages
- `pnpm lint` — check formatting and lint rules
- `pnpm typecheck` — check TypeScript types
