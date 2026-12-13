import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from "firebase/firestore";
import type { Product } from "@fast-food/contracts";
import { getFirebaseServices } from "./index";

export type CatalogProduct = Product & {
  description: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ProductInput = Omit<CatalogProduct, "createdAt" | "updatedAt">;

const starterProducts: ProductInput[] = [
  { id: "small", name: "Small chips", description: "A small serving of freshly prepared chips.", portionGrams: 150, sellingPriceCents: 1500, unitCostCents: 510, isActive: true },
  { id: "medium", name: "Medium chips", description: "A medium serving of freshly prepared chips.", portionGrams: 220, sellingPriceCents: 2000, unitCostCents: 672, isActive: true },
  { id: "large", name: "Large chips", description: "A large serving of freshly prepared chips.", portionGrams: 300, sellingPriceCents: 2500, unitCostCents: 856, isActive: true },
];

export function watchProducts(
  callback: (products: CatalogProduct[]) => void,
  onError: (error: Error) => void,
  includeInactive = false,
): Unsubscribe {
  const firebase = getFirebaseServices();
  if (!firebase) {
    onError(new Error("Firebase is not configured."));
    return () => undefined;
  }

  return onSnapshot(
    query(collection(firebase.db, "products"), orderBy("name", "asc")),
    (snapshot) => {
      const products = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as Omit<CatalogProduct, "id">),
      }));
      callback(includeInactive ? products : products.filter((product) => product.isActive));
    },
    (error) => onError(error),
  );
}

export async function saveProduct(product: ProductInput, adminId: string): Promise<void> {
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  validateProduct(product);

  const ref = doc(firebase.db, "products", product.id);
  await setDoc(ref, {
    ...product,
    updatedBy: adminId,
    updatedAt: new Date().toISOString(),
    serverUpdatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function seedStarterProducts(adminId: string): Promise<void> {
  await Promise.all(starterProducts.map((product) => saveProduct(product, adminId)));
}

function validateProduct(product: ProductInput): void {
  if (!/^[a-z0-9-]{2,48}$/.test(product.id)) throw new Error("Use a product ID with lowercase letters, numbers and hyphens.");
  if (!product.name.trim()) throw new Error("Enter a product name.");
  if (!Number.isInteger(product.portionGrams) || product.portionGrams < 1) throw new Error("Portion size must be a positive number of grams.");
  if (!Number.isInteger(product.sellingPriceCents) || product.sellingPriceCents < 0) throw new Error("Selling price must be zero or more.");
  if (!Number.isInteger(product.unitCostCents) || product.unitCostCents < 0) throw new Error("Unit cost must be zero or more.");
}

export async function createSale(
  input: { productId: string; quantity: number },
  userId: string,
): Promise<void> {
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 500) {
    throw new Error("Quantity must be between 1 and 500.");
  }

  const { getDoc, addDoc } = await import("firebase/firestore");
  const productSnapshot = await getDoc(doc(firebase.db, "products", input.productId));
  if (!productSnapshot.exists()) throw new Error("This menu item is no longer available.");
  const product = productSnapshot.data() as CatalogProduct;
  if (!product.isActive) throw new Error("This menu item is currently unavailable.");

  const total = (product.sellingPriceCents * input.quantity) / 100;
  const profit = ((product.sellingPriceCents - product.unitCostCents) * input.quantity) / 100;
  await addDoc(collection(firebase.db, "sales"), {
    productId: input.productId,
    quantity: input.quantity,
    total,
    profit,
    createdBy: userId,
    createdAt: new Date().toISOString(),
    serverCreatedAt: serverTimestamp(),
  });
}
