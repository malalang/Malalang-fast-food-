import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";
import { getFunctions, type Functions } from "firebase/functions";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage;
  functions: Functions;
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

let services: FirebaseServices | null = null;
let analyticsPromise: Promise<Analytics | null> | null = null;

export function getFirebaseServices(): FirebaseServices | null {
  if (typeof window === "undefined") return null;
  const configured = Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
  if (!configured) return null;
  if (services) return services;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  services = { app, auth: getAuth(app), db: getFirestore(app), storage: getStorage(app), functions: getFunctions(app, "africa-south1") };
  return services;
}

export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined") return null;
  const firebase = getFirebaseServices();
  if (!firebase) return null;
  analyticsPromise ??= isSupported().then((supported) => supported ? getAnalytics(firebase.app) : null).catch(() => null);
  return analyticsPromise;
}

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
}

export { signIn, signOutUser, watchAuth, type AuthSession, type UserRole } from "./auth";
export { watchSales, type SaleRecord } from "./sales";
export { createSale, saveProduct, seedStarterProducts, watchProducts, type CatalogProduct, type ProductInput } from "./catalog";

export { createExpense, createStockItem, deleteExpense, deleteStockItem, setTeamMemberRole, updateStockItem, watchExpenses, watchStock, watchTeam, type ExpenseInput, type ExpenseRecord, type StockInput, type StockItem, type TeamMember } from "./admin";

export { adjustStock, deleteCostItem, migrateLegacyStockToCostItems, saveCostItem, watchCostItems, watchStockMovements, type CostItem, type CostItemInput, type StockMovement } from "./costs";
