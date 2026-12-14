import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseServices } from "./index";
import type { UserRole } from "./auth";

export interface SaleRecord {
  id: string;
  productId: string;
  productName?: string;
  quantity: number;
  total: number;
  profit: number;
  createdAt: string;
  createdBy: string;
}

export function watchSales(
  userId: string,
  role: UserRole,
  callback: (sales: SaleRecord[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) {
    onError(new Error("Firebase is not configured."));
    return () => undefined;
  }

  const salesCollection = collection(firebase.db, "sales");
  const salesQuery = role === "admin"
    ? query(salesCollection, orderBy("serverCreatedAt", "desc"))
    : query(salesCollection, where("createdBy", "==", userId), orderBy("serverCreatedAt", "desc"));

  return onSnapshot(salesQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => ({
      id: item.id,
      ...(item.data() as Omit<SaleRecord, "id">),
    })));
  }, onError);
}
