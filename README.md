# Malalang Fast Food

A pnpm/Turborepo monorepo for managing a small fast-food business, starting with the chips/fries operation.

## Applications

- `apps/client` — business dashboard with sale recording, daily revenue/profit summaries, starter product pricing and recent sales.
- `apps/admin` — initial administration shell for products, stock, expenses, reports, users and activity history.

## Shared packages

- `packages/business` — reusable revenue, gross-profit and break-even calculations.
- `packages/contracts` — shared TypeScript contracts.
- `packages/typescript-config` — shared TypeScript configuration.

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS v4, pnpm workspaces, Turborepo and Biome.

## Requirements

- Node.js 24 LTS
- pnpm 10+

## Getting started

```bash
corepack enable
pnpm install
pnpm dev
```

- Client dashboard: http://localhost:3000
- Admin workspace: http://localhost:3001

## Useful commands

- `pnpm dev` — run both apps
- `pnpm build` — build all apps and packages
- `pnpm lint` — check formatting and lint rules
- `pnpm typecheck` — check TypeScript types

## Firebase setup

Firebase is initialised through the shared `packages/firebase` workspace package and used by both Next.js apps. It exposes Firebase Authentication, Cloud Firestore, Cloud Storage and browser-safe Analytics initialisation.

Copy the environment template into each app directory:

```bash
cp apps/client/.env.example apps/client/.env.local
cp apps/admin/.env.example apps/admin/.env.local
```

On Windows PowerShell, use:

```powershell
Copy-Item apps/client/.env.example apps/client/.env.local
Copy-Item apps/admin/.env.example apps/admin/.env.local
```

The supplied web configuration is public client configuration. Do not put service-account JSON or Admin SDK private keys in either app. Configure Firebase Authentication providers, Firestore rules, Storage rules and authorized domains in the Firebase Console before using live data. The status indicator confirms SDK initialisation only; it does not verify database permissions or sign-in.

For Vercel, add the same `NEXT_PUBLIC_FIREBASE_*` variables to both the client and admin projects.

## Current development status

The client currently records sales in browser localStorage. This is demo storage tied to the browser/device; it is not a shared database, and clearing browser data can remove those records. Product prices and unit costs are starter estimates and are currently defined in the client code.

The admin app is a visual scaffold only. Authentication, permissions, inventory, expense workflows, editable pricing, reports and database integration are not implemented yet. Do not use this version as the sole record system for real business transactions.

Database provider selection is intentionally deferred until deployment, backup, access and offline-sync requirements are agreed.
