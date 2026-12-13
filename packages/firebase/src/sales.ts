import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseServices } from "./index";

export interface SaleRecord {
  id: string;
  productId: "small" | "medium" | "large";
  quantity: number;
  total: number;
  profit: number;
  createdAt: string;
  createdBy: string;
}

export type NewSale = Omit<SaleRecord, "id" | "createdAt" | "createdBy">;

export async function createSale(input: NewSale, userId: string): Promise<void> {
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 500) {
    throw new Error("Quantity must be between 1 and 500.");
  }

  await addDoc(collection(firebase.db, "sales"), {
    ...input,
    createdBy: userId,
    createdAt: new Date().toISOString(),
    serverCreatedAt: serverTimestamp(),
  });
}

export function watchSales(
  userId: string,
  callback: (sales: SaleRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) {
    onError(new Error("Firebase is not configured."));
    return () => undefined;
  }

  const salesQuery = query(
    collection(firebase.db, "sales"),
    where("createdBy", "==", userId),
    orderBy("serverCreatedAt", "desc"),
  );

  return onSnapshot(salesQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({
      id: item.id,
      ...(item.data() as Omit<SaleRecord, "id">),
    })));
  }, (error) => onError(error));
}
