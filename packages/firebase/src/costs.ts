import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, type Unsubscribe } from "firebase/firestore";
import { getFirebaseServices } from "./index";

export interface CostItem {
  id: string;
  name: string;
  category: string;
  purchaseQuantity: number;
  purchaseUnit: string;
  purchasePriceCents: number;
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
  if (!Number.isInteger(item.purchasePriceCents) || item.purchasePriceCents < 0) throw new Error("Purchase price must be zero or more.");
  for (const usage of [item.smallUsage, item.mediumUsage, item.largeUsage]) {
    if (!Number.isFinite(usage) || usage < 0) throw new Error("Usage per serving must be zero or more.");
  }
}
export function watchCostItems(callback: (items: CostItem[]) => void, onError: (error: Error) => void): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) { onError(new Error("Firebase is not configured.")); return () => undefined; }
  return onSnapshot(query(collection(firebase.db, "costItems"), orderBy("name", "asc")), snapshot => {
    callback(snapshot.docs.map(item => ({ id: item.id, ...(item.data() as Omit<CostItem, "id">) })));
  }, onError);
}
export async function saveCostItem(item: CostItemInput, adminId: string): Promise<void> {
  validate(item);
  await setDoc(doc(db(), "costItems", item.id), { ...item, name: item.name.trim(), updatedBy: adminId, updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp() });
}
export async function deleteCostItem(id: string): Promise<void> {
  await deleteDoc(doc(db(), "costItems", id));
}
