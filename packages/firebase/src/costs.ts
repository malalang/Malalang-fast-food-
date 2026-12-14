import {
  collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, setDoc, writeBatch, type Unsubscribe,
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
export async function saveCostItem(item: CostItemInput, adminId: string): Promise<void> {
  validate(item);
  const firestore = db();
  await setDoc(doc(firestore, "costItems", item.id), {
    ...item, onHandQuantity: item.onHandQuantity ?? 0, reorderLevel: item.reorderLevel ?? 0,
    name: item.name.trim(), updatedBy: adminId,
    updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp(),
  });
  const [itemSnapshot, productSnapshot] = await Promise.all([
    getDocs(collection(firestore, "costItems")),
    getDocs(collection(firestore, "products")),
  ]);
  const items = new Map(itemSnapshot.docs.map(snapshot => [snapshot.id, snapshot.data()]));
  const batch = writeBatch(firestore);
  let changed = 0;
  for (const productDoc of productSnapshot.docs) {
    const recipe = productDoc.data().recipeItems;
    if (!Array.isArray(recipe) || recipe.length === 0) continue;
    const unitCostCents = recipe.reduce((total: number, line: { itemId: string; quantity: number; unit: string }) => {
      const source = items.get(line.itemId);
      if (!source || source.purchaseUnit !== line.unit || !(Number(source.purchaseQuantity) > 0)) return total;
      return total + Number(source.purchasePriceCents) / Number(source.purchaseQuantity) * Number(line.quantity);
    }, 0);
    batch.update(productDoc.ref, {
      unitCostCents: Math.round(unitCostCents), updatedBy: adminId,
      updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp(),
    });
    changed += 1;
  }
  if (changed) await batch.commit();
}
export async function adjustStock(itemId: string, quantityChange: number, adminId: string): Promise<void> {
  if (!Number.isFinite(quantityChange) || quantityChange === 0) throw new Error("Enter a non-zero stock adjustment.");
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  const ref = doc(firebase.db, "costItems", itemId);
  await runTransaction(firebase.db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("Inventory item not found.");
    const current = Number(snapshot.data().onHandQuantity ?? 0);
    const next = current + quantityChange;
    if (next < 0) throw new Error("This adjustment would make stock negative.");
    transaction.update(ref, {
      onHandQuantity: next, updatedBy: adminId,
      updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp(),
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
    batch.set(doc(firestore, "costItems", id), {
      id, name, category: String(legacy.category ?? "Other"),
      purchaseQuantity: 1, purchaseUnit: unit,
      purchasePriceCents: Math.max(0, Math.round(Number(legacy.unitCostCents ?? 0))),
      onHandQuantity: Math.max(0, Number(legacy.quantity ?? 0)),
      reorderLevel: Math.max(0, Number(legacy.reorderLevel ?? 0)),
      smallUsage: 0, mediumUsage: 0, largeUsage: 0,
      updatedBy: adminId, updatedAt: new Date().toISOString(),
      serverUpdatedAt: serverTimestamp(),
    });
    existing.add(id);
    migrated += 1;
  }
  if (migrated) await batch.commit();
  return migrated;
}
