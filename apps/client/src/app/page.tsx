"use client";

import { calculateSale } from "@fast-food/business";
import { createSale, signIn, signOutUser, watchAuth, watchSales, type AuthSession } from "@fast-food/firebase";
import { FirebaseStatus } from "./firebase-status";
import { useEffect, useMemo, useState } from "react";

type Product = { id: "small" | "medium" | "large"; name: string; price: number; cost: number };
type Sale = { id: string; productId: Product["id"]; quantity: number; total: number; profit: number; createdAt: string; createdBy: string };

const products: Product[] = [
  { id: "small", name: "Small chips", price: 15, cost: 5.1 },
  { id: "medium", name: "Medium chips", price: 20, cost: 6.72 },
  { id: "large", name: "Large chips", price: 25, cost: 8.56 },
];
const money = (value: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(value);

export default function DashboardPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [saving, setSaving] = useState(false);
  const [productId, setProductId] = useState<Product["id"]>("small");
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState("");

  useEffect(() => watchAuth((nextSession, loading) => {
    setSession(nextSession);
    setAuthLoading(loading);
  }), []);

  useEffect(() => {
    if (!session) {
      setSales([]);
      return;
    }
    return watchSales(session.user.uid, session.role ?? "staff", setSales, (error) => setNotice(error.message));
  }, [session]);

  const today = new Date().toDateString();
  const todaySales = useMemo(() => sales.filter((sale) => new Date(sale.createdAt).toDateString() === today), [sales, today]);
  const revenue = todaySales.reduce((sum, sale) => sum + sale.total, 0);
  const profit = todaySales.reduce((sum, sale) => sum + sale.profit, 0);
  const units = todaySales.reduce((sum, sale) => sum + sale.quantity, 0);

  async function recordSale(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const product = products.find((item) => item.id === productId);
    if (!product || !Number.isInteger(quantity) || quantity < 1) return;
    const result = calculateSale(quantity, product.price, product.cost);
    if (!session) return;
    setSaving(true);
    try {
      await createSale({ productId, quantity, total: result.revenue, profit: result.grossProfit }, session.user.uid);
      setNotice(`Recorded ${quantity} × ${product.name}.`);
      setQuantity(1);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save this sale.");
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) return <main className="grid min-h-screen place-items-center bg-[#f7f8fa] text-sm text-slate-500">Checking your account…</main>;

  if (!session) return (
    <main className="grid min-h-screen place-items-center bg-[#f7f8fa] px-4 text-slate-900">
      <form onSubmit={async (event) => { event.preventDefault(); setAuthError(""); try { await signIn(email, password); } catch (error) { setAuthError(error instanceof Error ? error.message : "Sign-in failed."); } }} className="w-full max-w-md space-y-5 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p><h1 className="mt-3 text-2xl font-black">Staff sign in</h1><p className="mt-2 text-sm text-slate-500">Sign in with the account created by your administrator.</p></div>
        <label className="block text-sm font-semibold">Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-orange-500" /></label>
        <label className="block text-sm font-semibold">Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-orange-500" /></label>
        {authError && <p role="alert" className="text-sm text-red-600">{authError}</p>}
        <button type="submit" className="w-full rounded-xl bg-orange-600 px-4 py-3 font-bold text-white hover:bg-orange-700">Sign in</button>
      </form>
    </main>
  );

  return (
    <main className="min-h-screen bg-[#f7f8fa] text-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-7 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Business overview</h1>
            <p className="mt-2 text-sm text-slate-500">Your chips business, at a glance.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3"><span className="text-xs text-slate-500">{session.user.email} · {session.role}</span><button onClick={() => void signOutUser()} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">Sign out</button><FirebaseStatus /><div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
            <p className="text-xs text-slate-500">Today</p>
            <p className="mt-1 font-semibold">{new Intl.DateTimeFormat("en-ZA", { dateStyle: "full" }).format(new Date())}</p>
          </div></div>
        </header>

        <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Today's revenue", value: money(revenue), note: "Sales recorded today" },
            { label: "Estimated gross profit", value: money(profit), note: "Before fixed expenses" },
            { label: "Portions sold", value: String(units), note: "Across all sizes" },
            { label: "Transactions", value: String(todaySales.length), note: "Sales entries today" },
          ].map((item) => (
            <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">{item.label}</p>
              <p className="mt-3 text-3xl font-black tracking-tight">{item.value}</p>
              <p className="mt-2 text-xs text-slate-400">{item.note}</p>
            </article>
          ))}
        </section>

        <div className="mt-7 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-orange-600">Quick action</p>
              <h2 className="mt-2 text-xl font-bold">Record a sale</h2>
              <p className="mt-1 text-sm text-slate-500">Add a sale to today's business totals.</p>
            </div>
            <form onSubmit={recordSale} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold">
                Portion size
                <select value={productId} onChange={(event) => setProductId(event.target.value as Product["id"])} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100">
                  {products.map((product) => <option key={product.id} value={product.id}>{product.name} — {money(product.price)}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Quantity
                <input type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100" />
              </label>
              <div className="rounded-xl bg-orange-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-orange-700">Sale total</p>
                <p className="mt-1 text-2xl font-black text-orange-700">{money((products.find((item) => item.id === productId)?.price ?? 0) * quantity)}</p>
              </div>
              <button type="submit" disabled={saving} className="w-full rounded-xl bg-orange-600 px-4 py-3 font-bold text-white transition hover:bg-orange-700 disabled:opacity-60 focus:outline-none focus:ring-4 focus:ring-orange-200">{saving ? "Saving…" : "Save sale"}</button>
              {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-orange-600">Your menu</p>
                <h2 className="mt-2 text-xl font-bold">Chips portions</h2>
                <p className="mt-1 text-sm text-slate-500">Current starter prices and estimated unit costs.</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">3 products</span>
            </div>
            <div className="mt-5 divide-y divide-slate-100">
              {products.map((product) => (
                <div key={product.id} className="flex items-center justify-between py-4">
                  <div>
                    <p className="font-semibold">{product.name}</p>
                    <p className="mt-1 text-xs text-slate-500">Estimated cost {money(product.cost)} per portion</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-black">{money(product.price)}</p>
                    <p className="text-xs font-medium text-emerald-700">Gross margin {money(product.price - product.cost)}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">Prices and costs are starter estimates. Update them when your actual ingredient, oil and packaging costs are confirmed.</p>
          </section>
        </div>

        <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
            <div>
              <h2 className="text-lg font-bold">Recent sales</h2>
              <p className="mt-1 text-sm text-slate-500">Your latest recorded transactions.</p>
            </div>
            <span className="text-sm font-semibold text-slate-500">{sales.length} total</span>
          </div>
          {sales.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-semibold">No sales recorded yet</p>
              <p className="mt-1 text-sm text-slate-500">Use the form above to record your first sale.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-3 font-semibold">Product</th><th className="px-6 py-3 font-semibold">Quantity</th><th className="px-6 py-3 font-semibold">Time</th><th className="px-6 py-3 text-right font-semibold">Revenue</th><th className="px-6 py-3 text-right font-semibold">Gross profit</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.slice(0, 12).map((sale) => <tr key={sale.id}><td className="px-6 py-4 font-semibold">{products.find((item) => item.id === sale.productId)?.name}</td><td className="px-6 py-4">{sale.quantity}</td><td className="px-6 py-4 text-slate-500">{new Intl.DateTimeFormat("en-ZA", { dateStyle: "short", timeStyle: "short" }).format(new Date(sale.createdAt))}</td><td className="px-6 py-4 text-right font-semibold">{money(sale.total)}</td><td className="px-6 py-4 text-right font-semibold text-emerald-700">{money(sale.profit)}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <footer className="mt-8 flex flex-col gap-1 border-t border-slate-200 pt-5 text-xs text-slate-400 sm:flex-row sm:justify-between">
          <span>Malalang Fast Food · Business Manager</span>
          <span>Sales sync securely through your signed-in Firebase account</span>
        </footer>
      </div>
    </main>
  );
}
