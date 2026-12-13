import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { getFirebaseServices } from "./index";

export type UserRole = "admin" | "staff";

export interface AuthSession {
  user: User;
  role: UserRole | null;
}

export async function signIn(email: string, password: string): Promise<AuthSession> {
  const firebase = getFirebaseServices();
  if (!firebase) throw new Error("Firebase is not configured.");

  const credential = await signInWithEmailAndPassword(firebase.auth, email, password);
  const profile = await getDoc(doc(firebase.db, "users", credential.user.uid));
  const role = profile.data()?.role;

  if (!profile.exists() || (role !== "admin" && role !== "staff")) {
    await signOut(firebase.auth);
    throw new Error("Your account has no authorised Malalang role. Contact the administrator.");
  }

  return { user: credential.user, role };
}

export async function signOutUser(): Promise<void> {
  const firebase = getFirebaseServices();
  if (!firebase) return;
  await signOut(firebase.auth);
}

export function watchAuth(
  callback: (session: AuthSession | null, loading: boolean) => void,
): () => void {
  const firebase = getFirebaseServices();
  if (!firebase) {
    callback(null, false);
    return () => undefined;
  }

  let generation = 0;
  return onAuthStateChanged(firebase.auth, async (user) => {
    const currentGeneration = ++generation;
    if (!user) {
      callback(null, false);
      return;
    }

    try {
      const profile = await getDoc(doc(firebase.db, "users", user.uid));
      if (currentGeneration !== generation) return;
      const role = profile.data()?.role;
      if (profile.exists() && (role === "admin" || role === "staff")) {
        callback({ user, role }, false);
      } else {
        await signOut(firebase.auth);
        callback(null, false);
      }
    } catch {
      if (currentGeneration === generation) callback(null, false);
    }
  }, () => callback(null, false));
}
