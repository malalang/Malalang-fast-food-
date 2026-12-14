import {
  collection, deleteDoc, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, setDoc, writeBatch, type Timestamp, type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseServices } from "./index";

export interface CostItem {
  id: string;
  name: string;
  category: string;
  purchaseQuantity: number;
  purchaseUnit: string;
  purchasePriceCents: number;
  onHandQuantity?: number;
  reorderLevel?: number;
  smallUsage: number;
  mediumUsage: number;
  largeUsage: number;
  updatedAt?: string;
}
export type CostItemInput = Omit<CostItem, "updatedAt">;

export interface StockMovement {
  id: string;
  type: "sale_consumption" | "manual_adjustment";
  saleId?: string;
  itemId: string;
  itemName: string;
  quantityDelta: number;
  quantityBefore: number;
  quantityAfter: number;
  unit: string;
  totalCostCents: number;
  createdBy: string;
  serverCreatedAt?: Timestamp;
}

function db() {
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  return firebase.db;
}
function validate(item: CostItemInput) {
  if (!/^[a-z0-9-]{2,48}$/.test(item.id)) throw new Error("Use a lowercase item ID with numbers or hyphens.");
  if (!item.name.trim() || !item.purchaseUnit.trim()) throw new Error("Enter an item name and purchase unit.");
  if (!Number.isFinite(item.purchaseQuantity) || item.purchaseQuantity <= 0) throw new Error("Purchase quantity must be greater than zero.");
  if (item.onHandQuantity !== undefined && (!Number.isFinite(item.onHandQuantity) || item.onHandQuantity < 0)) throw new Error("Stock quantity must be zero or more.");
  if (item.reorderLevel !== undefined && (!Number.isFinite(item.reorderLevel) || item.reorderLevel < 0)) throw new Error("Reorder level must be zero or more.");
  if (!Number.isInteger(item.purchasePriceCents) || item.purchasePriceCents < 0) throw new Error("Purchase price must be zero or more.");
  for (const usage of [item.smallUsage, item.mediumUsage, item.largeUsage]) {
    if (!Number.isFinite(usage) || usage < 0) throw new Error("Usage per serving must be zero or more.");
  }
}
export function watchCostItems(callback: (items: CostItem[]) => void, onError: (error: Error) => void): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) { onError(new Error("Firebase is not configured.")); return () => undefined; }
  return onSnapshot(query(collection(firebase.db, "costItems"), orderBy("name", "asc")), snapshot => {
    callback(snapshot.docs.map(item => {
      const data = item.data();
      return {
        id: item.id,
        ...(data as Omit<CostItem, "id">),
        onHandQuantity: typeof data.onHandQuantity === "number" ? data.onHandQuantity : 0,
        reorderLevel: typeof data.reorderLevel === "number" ? data.reorderLevel : 0,
      };
    }));
  }, onError);
}
export function watchStockMovements(callback: (movements: StockMovement[]) => void, onError: (error: Error) => void): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) { onError(new Error("Firebase is not configured.")); return () => undefined; }
  return onSnapshot(
    query(collection(firebase.db, "stockMovements"), orderBy("serverCreatedAt", "desc"), limit(40)),
    snapshot => callback(snapshot.docs.map(item => ({ id: item.id, ...(item.data() as Omit<StockMovement, "id">) }))),
    onError,
  );
}
export async function saveCostItem(item: CostItemInput, adminId: string): Promise<void> {
  validate(item);
  const firestore = db();
  const itemRef = doc(firestore, "costItems", item.id);
  const existingItem = await getDoc(itemRef);
  const openingQuantity = existingItem.exists() ? Number(existingItem.data().onHandQuantity ?? 0) : Number(item.onHandQuantity ?? 0);
  const batch = writeBatch(firestore);
  batch.set(itemRef, {
    ...item, onHandQuantity: openingQuantity, reorderLevel: item.reorderLevel ?? 0,
    name: item.name.trim(), updatedBy: adminId,
    updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp(),
  });
  if (!existingItem.exists() && openingQuantity > 0) {
    const movementRef = doc(collection(firestore, "stockMovements"));
    const unitCostCents = item.purchasePriceCents / item.purchaseQuantity;
    batch.set(movementRef, {
      type: "manual_adjustment", itemId: item.id, itemName: item.name.trim(),
      quantityDelta: openingQuantity, quantityBefore: 0, quantityAfter: openingQuantity,
      unit: item.purchaseUnit, totalCostCents: Math.round(openingQuantity * unitCostCents),
      createdBy: adminId, serverCreatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  const [itemSnapshot, productSnapshot] = await Promise.all([
    getDocs(collection(firestore, "costItems")),
    getDocs(collection(firestore, "products")),
  ]);
  const items = new Map(itemSnapshot.docs.map(snapshot => [snapshot.id, snapshot.data()]));
  const costingBatch = writeBatch(firestore);
  let changed = 0;
  for (const productDoc of productSnapshot.docs) {
    const recipe = productDoc.data().recipeItems;
    if (!Array.isArray(recipe) || recipe.length === 0) continue;
    const unitCostCents = recipe.reduce((total: number, line: { itemId: string; quantity: number; unit: string }) => {
      const source = items.get(line.itemId);
      if (!source || source.purchaseUnit !== line.unit || !(Number(source.purchaseQuantity) > 0)) return total;
      return total + Number(source.purchasePriceCents) / Number(source.purchaseQuantity) * Number(line.quantity);
    }, 0);
    costingBatch.update(productDoc.ref, {
      unitCostCents: Math.round(unitCostCents), updatedBy: adminId,
      updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp(),
    });
    changed += 1;
  }
  if (changed) await costingBatch.commit();
}
export async function adjustStock(itemId: string, quantityChange: number, adminId: string): Promise<void> {
  if (!Number.isFinite(quantityChange) || quantityChange === 0) throw new Error("Enter a non-zero stock adjustment.");
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  const ref = doc(firebase.db, "costItems", itemId);
  const movementRef = doc(collection(firebase.db, "stockMovements"));
  await runTransaction(firebase.db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("Inventory item not found.");
    const data = snapshot.data();
    const current = Number(data.onHandQuantity ?? 0);
    const next = Math.round((current + quantityChange) * 1_000_000) / 1_000_000;
    if (next < -0.000001) throw new Error("This adjustment would make stock negative.");
    const after = Math.max(0, next);
    const unitCostCents = Number(data.purchasePriceCents) / Number(data.purchaseQuantity);
    transaction.update(ref, {
      onHandQuantity: after, updatedBy: adminId,
      updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp(),
    });
    transaction.set(movementRef, {
      type: "manual_adjustment", itemId, itemName: String(data.name),
      quantityDelta: quantityChange, quantityBefore: current, quantityAfter: after,
      unit: String(data.purchaseUnit), totalCostCents: Math.round(Math.abs(quantityChange) * unitCostCents),
      createdBy: adminId, serverCreatedAt: serverTimestamp(),
    });
  });
}
export async function deleteCostItem(id: string): Promise<void> {
  const firestore = db();
  const products = await getDocs(collection(firestore, "products"));
  const usedBy = products.docs.find(snapshot => {
    const recipe = snapshot.data().recipeItems;
    return Array.isArray(recipe) && recipe.some((line: { itemId?: string }) => line.itemId === id);
  });
  if (usedBy) throw new Error(`This item is used by product "${usedBy.data().name}". Remove it from that product's recipe first.`);
  await deleteDoc(doc(firestore, "costItems", id));
}

export async function migrateLegacyStockToCostItems(adminId: string): Promise<number> {
  const firestore = db();
  const [legacySnapshot, itemSnapshot] = await Promise.all([
    getDocs(collection(firestore, "stock")),
    getDocs(collection(firestore, "costItems")),
  ]);
  const existing = new Set(itemSnapshot.docs.map(snapshot => snapshot.id));
  const batch = writeBatch(firestore);
  let migrated = 0;
  for (const snapshot of legacySnapshot.docs) {
    const legacy = snapshot.data();
    const name = String(legacy.name ?? "Inventory item").trim();
    const baseId = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const id = (baseId.length >= 2 ? baseId : `legacy-${snapshot.id}`).slice(0, 48);
    if (existing.has(id)) continue;
    const unit = String(legacy.unit ?? "each");
    const quantity = Math.max(0, Number(legacy.quantity ?? 0));
    const unitCostCents = Math.max(0, Math.round(Number(legacy.unitCostCents ?? 0)));
    batch.set(doc(firestore, "costItems", id), {
      id, name, category: String(legacy.category ?? "Other"),
      purchaseQuantity: 1, purchaseUnit: unit,
      purchasePriceCents: unitCostCents,
      onHandQuantity: quantity,
      reorderLevel: Math.max(0, Number(legacy.reorderLevel ?? 0)),
      smallUsage: 0, mediumUsage: 0, largeUsage: 0,
      updatedBy: adminId, updatedAt: new Date().toISOString(),
      serverUpdatedAt: serverTimestamp(),
    });
    if (quantity > 0) {
      const movementRef = doc(collection(firestore, "stockMovements"));
      batch.set(movementRef, {
        type: "manual_adjustment", itemId: id, itemName: name,
        quantityDelta: quantity, quantityBefore: 0, quantityAfter: quantity,
        unit, totalCostCents: Math.round(quantity * unitCostCents),
        createdBy: adminId, serverCreatedAt: serverTimestamp(),
      });
    }
    existing.add(id);
    migrated += 1;
  }
  if (migrated) await batch.commit();
  return migrated;
}
