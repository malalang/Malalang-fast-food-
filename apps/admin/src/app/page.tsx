"use client";

import { signIn, signOutUser, watchAuth, type AuthSession } from "@fast-food/firebase";
import { useEffect, useState } from "react";
import { FirebaseStatus } from "./firebase-status";

const sections = [
  { title: "Products & pricing", description: "Manage portion sizes, selling prices and estimated costs.", status: "Next module" },
  { title: "Stock management", description: "Track potatoes, sauces, oil and packaging quantities.", status: "Next module" },
  { title: "Expenses", description: "Review operating expenses and supplier purchases.", status: "Next module" },
  { title: "Reports & analytics", description: "Review daily, weekly and monthly business performance.", status: "Next module" },
  { title: "Users & permissions", description: "Control access for staff and business administrators.", status: "Role protected" },
  { title: "Activity history", description: "Keep an audit trail of important business changes.", status: "Next module" },
];

export default function AdminPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => watchAuth((nextSession, isLoading) => {
    setSession(nextSession);
    setLoading(isLoading);
  }), []);

  if (loading) return <main className="grid min-h-screen place-items-center text-sm text-slate-500">Checking administrator access…</main>;

  if (!session) return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 text-slate-900">
      <form onSubmit={async (event) => { event.preventDefault(); setError(""); try { const next = await signIn(email, password); if (next.role !== "admin") { await signOutUser(); setError("This account does not have administrator access."); } } catch (reason) { setError(reason instanceof Error ? reason.message : "Sign-in failed."); } }} className="w-full max-w-md space-y-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p><h1 className="mt-3 text-2xl font-black">Admin sign in</h1><p className="mt-2 text-sm text-slate-500">Administrator accounts are provisioned by the business owner.</p></div>
        <label className="block text-sm font-semibold">Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" /></label>
        <label className="block text-sm font-semibold">Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" /></label>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="w-full rounded-xl bg-slate-900 px-4 py-3 font-bold text-white hover:bg-slate-700">Sign in</button>
      </form>
    </main>
  );

  if (session.role !== "admin") return <main className="grid min-h-screen place-items-center p-6 text-center"><div><h1 className="text-2xl font-black">Administrator access required</h1><p className="mt-2 text-sm text-slate-500">Your account is not assigned the admin role.</p><button onClick={() => void signOutUser()} className="mt-5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">Sign out</button></div></main>;

  return (
    <main className="min-h-screen px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div><h1 className="text-3xl font-black tracking-tight">Administration</h1><p className="mt-2 text-sm text-slate-500">Manage the business workspace and its configuration.</p><p className="mt-1 text-xs text-slate-400">Signed in as {session.user.email}</p></div>
          <div className="flex flex-wrap items-center gap-3"><FirebaseStatus /><button onClick={() => void signOutUser()} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold">Sign out</button><a href="http://localhost:3000" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700">Open business dashboard ↗</a></div>
        </div>
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((section) => <article key={section.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><h2 className="font-bold">{section.title}</h2><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{section.status}</span></div><p className="mt-3 text-sm leading-6 text-slate-500">{section.description}</p></article>)}
        </section>
        <p className="mt-8 rounded-xl border border-orange-100 bg-orange-50 p-4 text-sm leading-6 text-orange-900">Authentication and administrator role checks are active. Product, stock, expense and reporting management modules are still to be implemented.</p>
      </div>
    </main>
  );
}
