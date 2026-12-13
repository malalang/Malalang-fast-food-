# Malalang Fast Food

A pnpm/Turborepo monorepo for managing a small fast-food business, starting with the chips/fries operation.

## Applications

- `apps/client` — business dashboard with sale recording, daily revenue/profit summaries, starter product pricing and recent sales.
- `apps/admin` — initial administration shell for products, stock, expenses, reports, users and activity history.

## Shared packages

- `packages/business` — reusable revenue, gross-profit and break-even calculations.
- `packages/contracts` — shared TypeScript contracts.
- `packages/firebase` — shared Firebase Authentication, Firestore sales persistence and browser SDK initialisation.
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

Firebase is shared by both Next.js apps through `packages/firebase`. Both apps use Firebase Email/Password Authentication. The client dashboard saves sales to Cloud Firestore; the admin workspace requires an account with the `admin` role.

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

Follow [FIREBASE_SETUP.md](./FIREBASE_SETUP.md) to enable Email/Password sign-in, create the first administrator, assign staff roles and publish the restrictive `firestore.rules`. The supplied web configuration is public client configuration. Never put service-account JSON or Admin SDK private keys in either browser app.

For Vercel, add the same `NEXT_PUBLIC_FIREBASE_*` variables to both the client and admin projects.

## Current development status

The client dashboard now requires a Firebase account with a `staff` or `admin` role and synchronises that user's sales with Firestore. The admin dashboard requires the `admin` role. Staff can read their own sales; admins can read all sales and manage user-role documents and sales.

Product prices and unit costs remain starter estimates in client code. Inventory, expense workflows, editable pricing, reports and a full audit log are not implemented. Sales are currently submitted from the browser, so production financial integrity should be strengthened with trusted server-side validation before relying on the data for accounting. Test Firestore rules with the Firebase Emulator and configure backups before using live business records.
