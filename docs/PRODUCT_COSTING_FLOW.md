# Product, pricing and inventory flow

The admin app uses one Firestore collection, `costItems`, as the source of truth for ingredients, consumables and packaging.

## Shared item record

Each item stores:
- Name and category.
- Purchase pack quantity and unit (for example, 5 L).
- Latest purchase price in integer cents (for example, R150.00).
- Available stock quantity and reorder threshold in the same unit.
- Legacy small, medium and large usage values for older calculator recipes.

Unit purchase cost is `purchasePriceCents / purchaseQuantity`. Recipe quantities must use the same unit as the item's purchase unit. For example, if cooking oil is purchased in litres, recipe usage is entered in litres (10 ml = 0.01 L).

## Product recipe

A product may contain `recipeItems`, an array of item references:
- `itemId`: ID from `costItems`.
- `quantity`: amount consumed per product serving.
- `unit`: the matching item's purchase unit.

The product's `unitCostCents` is calculated from the recipe. Saving an item purchase price recalculates every product that references that item, so prices and margins stay aligned. An item cannot be deleted while a product recipe references it.

## Admin workflow

1. Create ingredients, consumables and packaging under **Items & stock**.
2. Enter pack quantity, purchase unit, purchase price, available stock and reorder level.
3. Add those shared items to a product recipe when creating or editing a product.
4. Set the product's selling price. Prices & margins reads the product's current unit cost.
5. Use the financial calculator for sales mix, revenue, gross profit and startup-cash projections.
6. Record stock adjustments against the same shared item record.

The Items & stock page includes a one-time import action for records from the older `stock` collection. It copies missing records into `costItems` and leaves the original records intact.

## Important operational boundary

## Sale-time stock consumption

Sales are recorded through the Firebase callable function `recordSale` in `functions/src/index.ts`. The function verifies the signed-in user's Firestore role, reads the active product and its recipe, checks available stock, then writes the sale, deducts every recipe item and creates immutable `stockMovements` audit records in one Firestore transaction. If any ingredient is short, the whole transaction fails and no sale is recorded. The function uses a client-generated request ID as an idempotency key so retrying a request does not deduct stock twice.

Manual administrator adjustments use a Firestore transaction that updates the item and adds a `manual_adjustment` movement. The admin Items & stock screen displays both sale consumption and manual adjustments. Staff cannot directly write stock quantities, sales or movement records; sale and consumption writes are performed by the Admin SDK callable function.

**Important:** a product only consumes inventory when it has recipe lines. Add its ingredient, oil, sauce and packaging quantities in the product editor before recording sales if you want those supplies deducted. Older products without recipes continue to record sales using their saved unit-cost estimate, without stock deductions.

Deploy the callable function and Firestore rules before using sale-time deductions. Firebase Functions deployment requires the project to use the Blaze (pay-as-you-go) billing plan.

All prices are stored in integer cents. Recipe quantities are decimal values in the item's purchase unit. Use Firestore rules from the repository before enabling this workflow in production.
