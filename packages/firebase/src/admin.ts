import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseServices } from "./index";

export interface StockItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  reorderLevel: number;
  unitCostCents: number;
  updatedAt?: string;
}

export interface StockInput {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  reorderLevel: number;
  unitCostCents: number;
}

export interface ExpenseRecord {
  id: string;
  description: string;
  category: string;
  amountCents: number;
  createdAt: string;
  createdBy: string;
}

export interface ExpenseInput {
  description: string;
  category: string;
  amountCents: number;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  email?: string;
  displayName?: string;
  role: "admin" | "staff";
}

function services() {
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  return firebase;
}

function positive(value: number, label: string, allowZero = false) {
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    throw new Error(`${label} must be ${allowZero ? "zero or more" : "greater than zero"}.`);
  }
}

export function watchStock(callback: (items: StockItem[]) => void, onError: (error: Error) => void): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) { onError(new Error("Firebase is not configured.")); return () => undefined; }
  return onSnapshot(query(collection(firebase.db, "stock"), orderBy("name", "asc")), (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<StockItem, "id">) })));
  }, onError);
}

export async function createStockItem(input: StockInput, adminId: string): Promise<void> {
  const firebase = services();
  if (!input.name.trim() || !input.category.trim() || !input.unit.trim()) throw new Error("Complete the stock item details.");
  positive(input.quantity, "Quantity", true); positive(input.reorderLevel, "Reorder level", true); positive(input.unitCostCents, "Unit cost", true);
  await addDoc(collection(firebase.db, "stock"), { ...input, name: input.name.trim(), updatedBy: adminId, updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp() });
}

export async function updateStockItem(id: string, input: StockInput, adminId: string): Promise<void> {
  const firebase = services();
  if (!input.name.trim() || !input.category.trim() || !input.unit.trim()) throw new Error("Complete the stock item details.");
  positive(input.quantity, "Quantity", true); positive(input.reorderLevel, "Reorder level", true); positive(input.unitCostCents, "Unit cost", true);
  await updateDoc(doc(firebase.db, "stock", id), { ...input, name: input.name.trim(), updatedBy: adminId, updatedAt: new Date().toISOString(), serverUpdatedAt: serverTimestamp() });
}

export async function deleteStockItem(id: string): Promise<void> {
  await deleteDoc(doc(services().db, "stock", id));
}

export function watchExpenses(callback: (items: ExpenseRecord[]) => void, onError: (error: Error) => void): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) { onError(new Error("Firebase is not configured.")); return () => undefined; }
  return onSnapshot(query(collection(firebase.db, "expenses"), orderBy("createdAt", "desc")), (snapshot) => {
    callback(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<ExpenseRecord, "id">) })));
  }, onError);
}

export async function createExpense(input: ExpenseInput, adminId: string): Promise<void> {
  const firebase = services();
  if (!input.description.trim() || !input.category.trim()) throw new Error("Enter an expense description and category.");
  positive(input.amountCents, "Expense amount");
  await addDoc(collection(firebase.db, "expenses"), { ...input, description: input.description.trim(), createdBy: adminId, serverCreatedAt: serverTimestamp() });
}

export async function deleteExpense(id: string): Promise<void> {
  await deleteDoc(doc(services().db, "expenses", id));
}

export function watchTeam(callback: (items: TeamMember[]) => void, onError: (error: Error) => void): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) { onError(new Error("Firebase is not configured.")); return () => undefined; }
  return onSnapshot(query(collection(firebase.db, "users"), orderBy("email", "asc")), (snapshot) => {
    callback(snapshot.docs.map((item) => {
      const data = item.data();
      return { id: item.id, email: data.email, displayName: data.displayName, role: data.role === "admin" ? "admin" : "staff" };
    }));
  }, onError);
}

export async function setTeamMemberRole(userId: string, role: TeamMember["role"]): Promise<void> {
  if (!userId) throw new Error("A valid team member is required.");
  await updateDoc(doc(services().db, "users", userId), { role, updatedAt: new Date().toISOString() });
}
