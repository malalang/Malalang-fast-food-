export type CurrencyCode = "ZAR";

export interface RecipeLine {
  itemId: string;
  quantity: number;
  unit: string;
}

export interface Product {
  id: string;
  name: string;
  portionGrams: number;
  sellingPriceCents: number;
  unitCostCents: number;
  recipeItems?: RecipeLine[];
  isActive: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  purchaseQuantity: number;
  purchaseUnit: string;
  purchasePriceCents: number;
  onHandQuantity: number;
  reorderLevel: number;
  smallUsage: number;
  mediumUsage: number;
  largeUsage: number;
  updatedAt?: string;
}

export interface Sale {
  id: string;
  productId: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;
  totalCents: number;
  createdAt: string;
}

export interface Expense {
  id: string;
  description: string;
  amountCents: number;
  category: string;
  createdAt: string;
}

export type * from "./domain";
