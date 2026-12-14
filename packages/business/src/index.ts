import type { InventoryItem, RecipeLine } from "@fast-food/contracts";

export type PortionSize = "small" | "medium" | "large";

export interface ProductCost {
  name: PortionSize;
  potatoGrams: number;
  potatoCost: number;
  packagingCost: number;
  sauceCost: number;
  oilAndSeasoningCost: number;
}

export interface SaleSummary {
  quantity: number;
  unitPrice: number;
  unitCost: number;
  revenue: number;
  cost: number;
  grossProfit: number;
}

export function calculateRecipeCost(recipe: RecipeLine[], items: Pick<InventoryItem, "id" | "name" | "purchaseQuantity" | "purchaseUnit" | "purchasePriceCents">[]): number {
  return recipe.reduce((total, line) => {
    const item = items.find((candidate) => candidate.id === line.itemId);
    if (!item) throw new Error(`Recipe item "${line.itemId}" no longer exists.`);
    if (line.unit !== item.purchaseUnit) {
      throw new Error(`Recipe unit for ${item.name} must match its purchase unit (${item.purchaseUnit}).`);
    }
    if (!Number.isFinite(line.quantity) || line.quantity < 0) {
      throw new Error(`Recipe quantity for ${item.name} must be zero or more.`);
    }
    if (item.purchaseQuantity <= 0) throw new Error(`Purchase quantity for ${item.name} must be greater than zero.`);
    return total + (item.purchasePriceCents / item.purchaseQuantity) * line.quantity;
  }, 0);
}

export function calculateMargin(sellingPriceCents: number, unitCostCents: number) {
  const contributionCents = sellingPriceCents - unitCostCents;
  return {
    contributionCents,
    marginPercent: sellingPriceCents > 0 ? (contributionCents / sellingPriceCents) * 100 : 0,
    markupPercent: unitCostCents > 0 ? (contributionCents / unitCostCents) * 100 : null,
  };
}

export function calculateSale(quantity: number, unitPrice: number, unitCost: number): SaleSummary {
  if (quantity < 0 || unitPrice < 0 || unitCost < 0) {
    throw new Error("Quantity, price and cost cannot be negative.");
  }
  const revenue = quantity * unitPrice;
  const cost = quantity * unitCost;
  return { quantity, unitPrice, unitCost, revenue, cost, grossProfit: revenue - cost };
}

export function calculateBreakEvenUnits(fixedCosts: number, sellingPrice: number, variableCost: number): number | null {
  const contribution = sellingPrice - variableCost;
  if (fixedCosts < 0 || sellingPrice < 0 || variableCost < 0) {
    throw new Error("Costs and prices cannot be negative.");
  }
  if (contribution <= 0) return null;
  return Math.ceil(fixedCosts / contribution);
}

export * from "./money";
export * from "./units";
