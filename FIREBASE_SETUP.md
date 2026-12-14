# Firebase setup — Malalang Fast Food

## 1. Enable Authentication

In Firebase Console → Authentication → Sign-in method, enable **Email/Password**.

Create staff/admin accounts from Firebase Console → Authentication → Users. Do not add public sign-up to the app.

## 2. Assign roles

After creating an account, copy its Authentication UID. In Firestore, create a document in the `users` collection whose document ID is exactly that UID:

```json
{
  "email": "person@example.com",
  "role": "admin"
}
```

Use `admin` for the business owner and `staff` for employees. Only an existing admin can create or change role documents under the supplied rules. For the first admin, create the user and role document manually in the Firebase Console.

## 3. Create Firestore and publish rules/indexes

Create the Firestore database in the Firebase Console. From the repository root, authenticate the Firebase CLI and publish the checked-in security rules and composite index:

```bash
firebase login
firebase deploy --project malalang-fast-food --only firestore:rules,firestore:indexes
```

The rules deny access by default. Staff can read active products and their own sales. Administrators can manage products, ingredient cost items, stock, expenses, team roles and all sales. Cost-item records are secured for administrators only. Sales are created by the trusted `recordSale` Firebase callable function, which verifies the user's role and current product price/cost, then atomically records the sale, deducts recipe stock and writes stock movement history. Clients cannot create sales or write sale-consumption movements directly. Stock and expense records are restricted to administrators.

## 4. Add the starter menu

Sign in to the admin app with an account whose `users/{uid}` document has `role: "admin"`. Open **Products**. If the catalogue is empty, choose **Add starter chips menu**. This creates:

| Product | Portion | Selling price | Estimated unit cost |
|---|---:|---:|---:|
| Small chips | 150 g | R15.00 | R5.10 |
| Medium chips | 220 g | R20.00 | R6.72 |
| Large chips | 300 g | R25.00 | R8.56 |

These are starter estimates and can be changed in the admin Products and Prices pages. The client menu listens to the same Firestore collection and updates automatically.

## 5. Administrator operations

- **Financial calculator:** add and edit ingredient, consumable and packaging costs (for example, cooking oil purchased as 5 L for R150). Enter pack quantity, purchase price and usage for small, medium and large servings. The calculator estimates unit costs, margins, batch revenue/profit, startup stock budget, working cash reserve, and weekly/monthly projections. Use **Apply calculated costs to menu products** to copy calculated unit costs to matching Small, Medium and Large chips products; selling prices are preserved. Add actual seasoning, electricity and other variable costs as separate cost items when known.

After publishing the Firestore rules, the admin navigation provides:

- **Stock & inventory:** create, edit and delete stock items; track quantity, unit, unit cost and reorder level. Items at or below the reorder level are flagged.
- **Expenses:** record and delete expense entries with a category, amount and date.
- **Reports & analytics:** review revenue, estimated gross profit, recorded expenses and estimated net for the last 7 days, last 30 days or all time.
- **Team & permissions:** view Firestore user profiles and change staff/admin roles. To add a new person, first create their Firebase Authentication account in Firebase Console, then create a `users/{uid}` profile with their email and role. The web app intentionally does not create Auth users because doing so safely requires a trusted server/Admin SDK.

Reports are management estimates, not a full accounting ledger. Net is calculated as estimated gross profit minus recorded expenses; costs not entered in the system are excluded.

## 6. Configure both Next.js apps

Copy each app's `.env.example` to `.env.local`, then run `pnpm install` and `pnpm dev`. Add all seven `NEXT_PUBLIC_FIREBASE_*` values to both Vercel projects for Production, Preview and Development. The root `turbo.json` declares these public Firebase values as global build environment variables so Turborepo passes them to Next.js builds.

## Security notes

- Firebase web configuration is client-side configuration, not an admin credential.
- Never place a service-account JSON file or Admin SDK private key in either browser app.
- The first admin role is provisioned manually in Firebase Console.
- Review and test rules with the Firebase Emulator before using the system for live business operations.


## Shared items, product recipes and stock

The admin workflow now uses the `costItems` collection as the shared source of truth for ingredients, consumables and packaging. Each record stores purchase pack size/unit, purchase price, available stock quantity and reorder level. Product records can reference those items through `recipeItems`; each recipe line stores an item ID, quantity per serving and the item's purchase unit.

When an administrator changes an item's purchase price, the Firebase package recalculates the unit cost of products that reference it. Product pricing and the financial calculator therefore use the same recipe cost. An item cannot be deleted while a product recipe references it.

The **Items & stock** screen replaces the old stock-entry screen and includes **Import existing stock records** to copy records from the legacy `stock` collection into `costItems`. The original records are retained.

Stock adjustments currently change the shared on-hand quantity manually. Sales do not yet deduct recipe quantities automatically; that needs a trusted server-side transaction or Cloud Function and matching Firestore rules before it can be enabled safely for staff accounts.

See [docs/PRODUCT_COSTING_FLOW.md](docs/PRODUCT_COSTING_FLOW.md) for the data model and admin workflow.


## 7. Deploy automatic sale-time stock consumption

The repository includes a Firebase Cloud Function in `functions/src/index.ts`. It records a sale and deducts all recipe ingredients and packaging in one Firestore transaction. If any required stock is unavailable, the entire sale is rejected. The same transaction creates an immutable audit movement for each item deducted. Administrator stock adjustments also create movement-history entries.

Firebase Functions deployment requires the Firebase project to be on the **Blaze (pay-as-you-go) plan** and the required Google Cloud APIs/billing to be enabled.

From the repository root:

```bash
cd functions
npm install
cd ..
firebase deploy --project malalang-fast-food --only functions:recordSale
firebase deploy --project malalang-fast-food --only firestore:rules,firestore:indexes
```

The function is configured to run in `africa-south1` (Johannesburg). The browser app calls it through Firebase Functions; do not add a service-account key or Admin SDK credentials to either Next.js app.

Before taking sales, open each product in **Products** and add its recipe lines. Products with no recipe continue to use their saved cost estimate and will not deduct stock. After deployment, test with a small quantity and verify both the available stock and the **Stock movement history** on the Items & stock page.
