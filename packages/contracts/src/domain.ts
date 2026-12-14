export type UserRole = "owner" | "admin" | "manager" | "cashier";
export type PaymentMethod = "cash" | "card" | "eft" | "other";
export type StockMovementType = "opening" | "purchase" | "sale" | "refund_restock" | "adjustment" | "waste" | "transfer_in" | "transfer_out";
export type ItemKind = "ingredient" | "packaging" | "consumable" | "supply";
export type BaseUnit = "g" | "kg" | "ml" | "l" | "each";

export interface Actor {
  uid: string;
  displayName: string;
  role: UserRole;
}

export interface ProductCategory {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  sku: string;
  sellingPriceCents: number;
  recipeId: string | null;
  isAvailable: boolean;
}

export interface Item {
  id: string;
  name: string;
  kind: ItemKind;
  baseUnit: BaseUnit;
  purchasePackQuantity: number;
  purchasePackUnit: BaseUnit;
  purchasePriceCents: number;
  reorderPointBaseUnits: number;
  isActive: boolean;
}

export interface Recipe {
  id: string;
  productVariantId: string;
  version: number;
  yieldQuantity: number;
  wastePercent: number;
  isActive: boolean;
}

export interface RecipeLine {
  itemId: string;
  quantityBaseUnits: number;
}

export interface StockMovement {
  id: string;
  itemId: string;
  type: StockMovementType;
  quantityDeltaBaseUnits: number;
  quantityBeforeBaseUnits: number;
  quantityAfterBaseUnits: number;
  unitCostCents: number;
  referenceId: string | null;
  reason: string | null;
  actorUid: string;
  createdAt: string;
}

export interface SaleLineSnapshot {
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;
  discountCents: number;
  lineTotalCents: number;
}

export interface Payment {
  method: PaymentMethod;
  amountCents: number;
  reference: string | null;
}

export interface SaleTransaction {
  id: string;
  receiptNumber: string;
  lines: SaleLineSnapshot[];
  payments: Payment[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  costOfGoodsCents: number;
  grossProfitCents: number;
  status: "completed" | "partially_refunded" | "refunded" | "voided";
  cashierUid: string;
  createdAt: string;
}

export interface OperatingExpense {
  id: string;
  categoryId: string;
  description: string;
  amountCents: number;
  paymentMethod: PaymentMethod;
  incurredAt: string;
  createdBy: string;
}

export interface AuditEvent {
  id: string;
  actorUid: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}
