export type CurrencyCode = "ZAR";

export interface Product {
  id: string;
  name: string;
  portionGrams: number;
  sellingPriceCents: number;
  unitCostCents: number;
  isActive: boolean;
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
