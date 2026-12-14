# Malalang Fast Food — Full Platform Rebuild

## Purpose

Rebuild the client and administration applications as one reliable, easy-to-use business platform for Malalang Fast Food. This is a clean product and architecture rebuild, not a destructive reset of Firebase data. Existing code is reference material; existing business records must be preserved and migrated deliberately.

## Product principles

1. **One source of truth:** items, recipes, products, prices, stock, sales and expenses share one domain model.
2. **Simple daily operation:** staff should be able to sign in, see the menu, record a sale and understand the result with minimal steps.
3. **Admin control:** administrators configure the menu, ingredients, suppliers, stock, pricing, expenses, staff and reports.
4. **Reliable money:** store money as integer cents; display ZAR; calculate margin, markup, contribution and profit consistently.
5. **Reliable inventory:** record every opening balance, purchase, adjustment, waste event and sale consumption as an immutable stock movement. Never silently overwrite stock.
6. **Trusted transactions:** sales, stock changes and purchase receiving use server-side transactional operations, with idempotency keys.
7. **Offline-aware UX:** cache safe read data and queue eligible drafts; never show a queued sale as completed until the server confirms it.
8. **Accessible and responsive:** mobile-first screens, large touch targets, clear labels, keyboard support and readable contrast.
9. **Auditable:** capture who did what, when, and the reason; corrections use reversals/adjustments rather than destructive edits.
10. **Operational clarity:** empty, loading, success, validation, permission and failure states are designed—not left blank.

## Applications

### 1. Client / point-of-sale app

Primary users: cashier and kitchen/front-counter staff.

- Sign-in and role-aware access.
- Fast POS screen with categories, searchable products, product variants and cart.
- Quantity controls, notes/modifiers where enabled, discounts only when permitted.
- Payment method and tendered/change fields; support cash, card and EFT as configured.
- Confirm sale and print/share a receipt where supported.
- Sale history with search, date filters and receipt detail.
- Shift summary: transactions, units, gross sales, payment breakdown and cash expected.
- Low-stock and unavailable-product warnings.
- Clear handling of connectivity loss and duplicate submission.
- Staff profile, shift open/close and sign out.

### 2. Admin app

Primary users: owner and authorized managers.

- Overview: sales today, gross profit estimate, expenses, net operating result, cash/card split, low stock and recent activity.
- Products: categories, product variants, availability, images, recipes and menu display order.
- Items catalogue: ingredients, packaging, consumables and supplies; purchase units and pack conversions.
- Suppliers and purchasing: supplier details, purchase orders, receiving and supplier price history.
- Recipes and costing: quantities, units, yield/waste, per-serving cost, packaging, overhead assumptions and cost revision history.
- Prices and margins: selling price, unit cost, contribution, gross margin %, markup %, price suggestions and effective dates.
- Inventory: on-hand, reserved (if enabled), reorder levels, stock counts, adjustments, waste/spoilage and movement ledger.
- Sales: all transactions, receipts, voids/refunds and payment reconciliation.
- Expenses: categories, supplier, amount, date, payment method, notes and attachment support.
- Financial calculator: startup budget, unit economics, sales mix, break-even, daily/weekly/monthly projections, working capital and scenario comparisons.
- Reports: sales, products, margins, stock valuation, stock movement, purchases, expenses, cash-up and profit summaries; date filters and CSV export.
- Team: invite/provision staff, roles, permissions, disable access and audit trail.
- Settings: business profile, currency, tax configuration, branches (future-ready), receipt details and operating hours.
- Activity/audit log and backup/export controls.

## Core business workflows

### Item → purchase → stock → recipe → product → price → sale

1. Create an item with a base stock unit (for example, ml, g or each), purchase pack size (for example, 5 L), pack price and conversion.
2. Receive a purchase against a supplier/invoice. The system records a stock-in movement and updates on-hand quantity atomically.
3. Build a recipe using base units. The recipe supports yield and waste so actual usable cost is not understated.
4. Attach the recipe to a sellable product/variant. Cost is calculated from recipe ingredients, packaging and configured variable overheads.
5. Set a selling price and review contribution, gross margin and markup before publishing.
6. Staff record a sale in the POS. A trusted server operation validates the product/price/permissions, records payment and sale lines, deducts recipe stock, and writes the stock ledger in one transaction.
7. Reports derive from persisted sale lines, movements and expenses—not from hard-coded sample values.

### Stock count and adjustment

- Start a count session with a timestamp and staff member.
- Record counted quantities without changing live stock until the count is submitted.
- On submission, calculate variances and create adjustment movements with a mandatory reason.
- Preserve the before/after quantity and user in the ledger.

### Refund / void

- Never delete a completed sale.
- Create a linked refund/void record with reason, user, amount and payment impact.
- Restock only when the operator explicitly confirms goods are returned to usable stock.
- Reports must net refunds correctly and preserve the original transaction.

### Expenses and profit

- Record operating expenses separately from ingredient consumption.
- Show revenue, cost of goods sold, gross profit, operating expenses and estimated net operating profit as distinct measures.
- Avoid calling gross profit “net profit”; clearly disclose excluded tax, owner drawings, financing and other unrecorded costs.

## Domain model (logical)

- `users`: identity, role, permissions, status.
- `businessSettings`: currency, locale, tax and receipt settings.
- `productCategories`: name, sort order, active status.
- `products`: name, category, description, image, active status.
- `productVariants`: sellable size/variant, SKU, price, recipe reference, availability.
- `items`: ingredient/packaging/supply, base unit, conversion rules, reorder point.
- `suppliers`: contact and account details.
- `purchaseOrders` and `purchaseLines`: supplier order and expected quantities/prices.
- `stockMovements`: immutable stock ledger for opening, receiving, sale, adjustment, waste and refund restock.
- `recipes` and `recipeLines`: versioned ingredient quantities, yield and waste.
- `sales` and `saleLines`: immutable transaction header and line snapshots (name, SKU, unit price, cost snapshot, quantity, discounts).
- `payments`: payment method, amount and reference per sale.
- `refunds` and `refundLines`: linked reversals.
- `expenses`: operating expenses with category and payment metadata.
- `shifts` and `cashMovements`: opening float, cash in/out and close reconciliation.
- `auditEvents`: actor, action, entity, timestamp and safe change summary.

Firestore document layout and indexes will be finalized alongside security rules. Every transaction uses server timestamps and integer cents. Client-supplied totals are never trusted.

## Architecture

- Keep the pnpm/Turborepo monorepo with two separately deployable Next.js applications.
- Use shared packages for domain contracts, validation, business calculations, Firebase client access and UI primitives.
- Keep UI components thin; business calculations and validation belong in shared domain modules.
- Put privileged operations in Firebase Cloud Functions (or another trusted server runtime), never in the browser.
- Use callable functions for sale, refund, purchase receiving, stock count submission and other multi-document financial/inventory transactions.
- Use Firestore rules for least-privilege reads and writes; rules are not a substitute for server-side validation.
- Use typed runtime validation at every API boundary.
- Use deterministic query/index definitions, emulator tests and seeded demo data isolated from production.
- Avoid introducing microservices or extra infrastructure without a demonstrated need.

## UX standards

- Mobile-first, tablet-ready and desktop-optimized.
- Persistent, predictable navigation with plain-language labels.
- Primary action visible without scrolling on common workflows.
- Search, filters and pagination for growing datasets.
- Forms grouped by task; sensible defaults; inline validation and confirmation for destructive actions.
- Use South African formats: ZAR, en-ZA dates and metric quantities.
- Show stock units consistently and make pack-to-base-unit conversions explicit.
- Use charts only when they answer a business question; every chart has a text/table alternative.
- No fake metrics, hard-coded production menu entries or silent fallback data.

## Security and operational requirements

- Roles: owner/admin, manager and cashier/staff; permissions are explicit and checked server-side.
- Staff cannot edit catalogue cost, selling prices, roles or stock counts unless granted permission.
- Server derives actor identity from verified authentication, never from a client-supplied user ID.
- Idempotency key for every operation that may be retried.
- Immutable movement/audit records; corrections use compensating entries.
- Validate integer money values, positive quantities, unit conversions and stock availability.
- Configure Firebase App Check where compatible, backups, alerting and budget limits.
- Keep secrets out of Git and browser bundles.
- Use separate development/staging/production Firebase projects before production rollout.

## Rebuild phases and acceptance gates

### Phase 0 — audit and foundation
- Inventory existing routes, components, data collections, rules, indexes, functions and Vercel configuration.
- Agree on domain contracts, roles, navigation and environment separation.
- Establish formatting, lint, typecheck, build and emulator test gates.
- Do not delete or migrate live data.

**Exit:** clean baseline installs; all workspace packages build/typecheck; environment setup is documented.

### Phase 1 — shared platform and authentication
- Shared contracts, schemas, money/unit helpers, error model and UI primitives.
- Auth/session handling, route guards and role/permission checks.
- App shells, responsive navigation, loading/empty/error states.

**Exit:** both apps run and authenticate against emulator/staging; unauthorized access is denied.

### Phase 2 — items, suppliers and inventory
- Items, units/conversions, suppliers, purchases/receiving, stock ledger, stock counts and adjustments.

**Exit:** receiving and adjustment transactions produce correct ledger balances; tests cover concurrency and invalid units.

### Phase 3 — recipes, products and pricing
- Recipe editor, versioning, cost rollups, products/variants, pricing and margin analysis.

**Exit:** recipe costs reconcile to item prices; price changes never rewrite historical sale cost snapshots.

### Phase 4 — POS and sales
- Cart, payments, sale callable, receipts, sale history, shifts and cash-up.

**Exit:** duplicate requests do not duplicate sales; concurrent sales cannot oversell; sale, payment and stock ledger commit atomically.

### Phase 5 — expenses, calculator and reporting
- Expenses, startup calculator, break-even scenarios, reports and exports.

**Exit:** reports reconcile to sales, refunds, stock cost and expenses; gross and net measures are clearly distinguished.

### Phase 6 — team, audit and production hardening
- Team management, permissions, audit log, backup/export, monitoring, accessibility and performance review.

**Exit:** emulator/security tests pass; production checklist, rollback and data migration plan approved.

## Delivery rules

- Build on a dedicated rebuild branch; do not force-push over the existing feature branch.
- Keep the existing PR as a reference until the replacement is validated.
- Implement in small reviewable commits with working tests.
- Never report a build, deployment, migration or test as successful unless it was actually run and verified.
- Do not deploy destructive schema/rules changes against live data without an explicit migration and rollback plan.
