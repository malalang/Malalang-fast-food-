import type { BaseUnit } from "@fast-food/contracts";

const TO_BASE: Record<BaseUnit, number> = {
  g: 1,
  kg: 1000,
  ml: 1,
  l: 1000,
  each: 1,
};

const FAMILY: Record<BaseUnit, "mass" | "volume" | "count"> = {
  g: "mass",
  kg: "mass",
  ml: "volume",
  l: "volume",
  each: "count",
};

export function convertQuantity(quantity: number, from: BaseUnit, to: BaseUnit): number {
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error("Quantity must be a finite, non-negative number.");
  }
  if (FAMILY[from] !== FAMILY[to]) {
    throw new Error(`Cannot convert ${from} to ${to}.`);
  }
  return (quantity * TO_BASE[from]) / TO_BASE[to];
}

export function toBaseUnits(quantity: number, unit: BaseUnit): number {
  return convertQuantity(quantity, unit, baseUnitFor(unit));
}

function baseUnitFor(unit: BaseUnit): BaseUnit {
  if (unit === "kg" || unit === "g") return "g";
  if (unit === "l" || unit === "ml") return "ml";
  return "each";
}

export function calculatePackUnitCostCents(packPriceCents: number, packQuantity: number): number {
  if (!Number.isSafeInteger(packPriceCents) || packPriceCents < 0) {
    throw new Error("Pack price must be a non-negative integer in cents.");
  }
  if (!Number.isFinite(packQuantity) || packQuantity <= 0) {
    throw new Error("Pack quantity must be greater than zero.");
  }
  return packPriceCents / packQuantity;
}
