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

export function calculateSale(
  quantity: number,
  unitPrice: number,
  unitCost: number,
): SaleSummary {
  if (quantity < 0 || unitPrice < 0 || unitCost < 0) {
    throw new Error("Quantity, price and cost cannot be negative.");
  }

  const revenue = quantity * unitPrice;
  const cost = quantity * unitCost;

  return {
    quantity,
    unitPrice,
    unitCost,
    revenue,
    cost,
    grossProfit: revenue - cost,
  };
}

export function calculateBreakEvenUnits(
  fixedCosts: number,
  sellingPrice: number,
  variableCost: number,
): number | null {
  const contribution = sellingPrice - variableCost;

  if (fixedCosts < 0 || sellingPrice < 0 || variableCost < 0) {
    throw new Error("Costs and prices cannot be negative.");
  }

  if (contribution <= 0) return null;
  return Math.ceil(fixedCosts / contribution);
}
