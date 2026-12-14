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

Stock quantities currently change through administrator stock adjustments. Sales are still recorded against the product's saved cost snapshot; automatic recipe-based stock deduction at sale time requires a trusted server-side transaction or Cloud Function and corresponding staff-safe Firestore rules. Do not treat manual stock counts as automatically reconciled with sales until that workflow is implemented.

All prices are stored in integer cents. Recipe quantities are decimal values in the item's purchase unit. Use Firestore rules from the repository before enabling this workflow in production.
