"use client";

import { getFirebaseAnalytics, getFirebaseServices } from "@fast-food/firebase";
import { useEffect, useState } from "react";

export function FirebaseStatus() {
  const [status, setStatus] = useState("Connecting to Firebase…");

  useEffect(() => {
    let active = true;

    async function connect() {
      const firebase = getFirebaseServices();
      if (!firebase) {
        if (active) setStatus("Firebase configuration missing");
        return;
      }

      await getFirebaseAnalytics();
      if (active) setStatus("Firebase initialised");
    }

    void connect();
    return () => {
      active = false;
    };
  }, []);

  const ready = status === "Firebase initialised";

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">
      <span className={`h-2 w-2 rounded-full ${ready ? "bg-emerald-500" : "bg-amber-500"}`} />
      {status}
    </span>
  );
}
