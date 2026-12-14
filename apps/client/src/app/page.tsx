"use client";

import { createSale, signIn, signOutUser, watchAuth, watchProducts, watchSales, type AuthSession, type CatalogProduct, type SaleRecord } from "@fast-food/firebase";
import { useEffect, useMemo, useState } from "react";
import { FirebaseStatus } from "./firebase-status";

const money = (value: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(value);

export default function DashboardPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [salesError, setSalesError] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => watchAuth((nextSession, loading) => {
    setSession(nextSession);
    setAuthLoading(loading);
  }), []);

  useEffect(() => {
    if (!session) {
      setProducts([]);
      setSales([]);
      setProductsLoading(false);
      return;
    }
    setProductsLoading(true);
    const stopProducts = watchProducts((items) => {
      setProducts(items);
      setProductsLoading(false);
      setProductId((current) => items.some((item) => item.id === current) ? current : (items[0]?.id ?? ""));
    }, (error) => {
      setProductsError(error.message);
      setProductsLoading(false);
    });
    const stopSales = watchSales(session.user.uid, session.role ?? "staff", setSales, (error) => setSalesError(error.message));
    return () => { stopProducts(); stopSales(); };
  }, [session]);

  const selectedProduct = products.find((product) => product.id === productId);
  const today = new Date().toDateString();
  const todaySales = useMemo(() => sales.filter((sale) => new Date(sale.createdAt).toDateString() === today), [sales, today]);
  const revenue = todaySales.reduce((sum, sale) => sum + sale.total, 0);
  const profit = todaySales.reduce((sum, sale) => sum + sale.profit, 0);
  const units = todaySales.reduce((sum, sale) => sum + sale.quantity, 0);

  async function recordSale(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !selectedProduct || !Number.isInteger(quantity) || quantity < 1) return;
    setSaving(true);
    setNotice("");
    try {
      const result = await createSale({ productId: selectedProduct.id, quantity }, session.user.uid);
      setNotice(`Recorded ${quantity} × ${selectedProduct.name}.${result.stockItemsDeducted > 0 ? ` Deducted stock for ${result.stockItemsDeducted} item(s).` : " No recipe stock items were linked to this product."}`);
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
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p><h1 className="mt-3 text-2xl font-black">Team sign in</h1><p className="mt-2 text-sm text-slate-500">Sign in with the account created by your administrator.</p></div>
        <label className="block text-sm font-semibold">Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-orange-500" /></label>
        <label className="block text-sm font-semibold">Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal outline-none focus:border-orange-500" /></label>
        {authError && <p role="alert" className="text-sm text-red-600">{authError}</p>}
        <button type="submit" className="w-full rounded-xl bg-orange-600 px-4 py-3 font-bold text-white hover:bg-orange-700">Sign in</button>
      </form>
    </main>
  );

  return <main className="min-h-screen bg-[#f7f8fa] text-slate-900"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <header className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-7 sm:flex-row sm:items-center"><div><p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Business overview</h1><p className="mt-2 text-sm text-slate-500">Live menu and sales data from Firebase.</p><p className="mt-1 text-xs text-slate-400">{session.user.email} · {session.role}</p></div><div className="flex flex-wrap items-center gap-3"><button onClick={() => void signOutUser()} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold">Sign out</button><FirebaseStatus /><div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm"><p className="text-xs text-slate-500">Today</p><p className="mt-1 font-semibold">{new Intl.DateTimeFormat("en-ZA", { dateStyle: "full" }).format(new Date())}</p></div></div></header>

    <section className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{ label: "Today's revenue", value: money(revenue), note: "Sales recorded today" }, { label: "Estimated gross profit", value: money(profit), note: "Before fixed expenses" }, { label: "Portions sold", value: String(units), note: "Across all sizes" }, { label: "Transactions", value: String(todaySales.length), note: "Sales entries today" }].map((item) => <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-slate-500">{item.label}</p><p className="mt-3 text-3xl font-black tracking-tight">{item.value}</p><p className="mt-2 text-xs text-slate-400">{item.note}</p></article>)}</section>

    <div className="mt-7 grid gap-6 lg:grid-cols-[1fr_1fr]">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><div><p className="text-xs font-bold uppercase tracking-widest text-orange-600">Live menu</p><h2 className="mt-2 text-xl font-bold">Chips & sides</h2><p className="mt-1 text-sm text-slate-500">Prices update automatically when the admin changes the catalogue.</p></div>
        {productsError && <p role="alert" className="mt-4 text-sm text-red-600">{productsError}</p>}
        {productsLoading ? <p className="py-10 text-sm text-slate-500">Loading menu from Firebase…</p> : products.length === 0 ? <div className="mt-5 rounded-xl bg-orange-50 p-5 text-sm leading-6 text-orange-900">The menu is empty or no products are active. Ask an administrator to add products and make them available.</div> : <div className="mt-5 grid gap-3 sm:grid-cols-2">{products.map((product) => <article key={product.id} className={productId === product.id ? "rounded-2xl border-2 border-orange-500 bg-orange-50/50 p-4" : "rounded-2xl border border-slate-200 p-4"}><button type="button" onClick={() => setProductId(product.id)} className="w-full text-left"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{product.name}</h3><p className="mt-1 text-xs text-slate-500">{product.portionGrams} g portion</p></div><p className="text-lg font-black">{money(product.sellingPriceCents / 100)}</p></div><p className="mt-3 text-xs leading-5 text-slate-500">{product.description}</p><p className="mt-3 text-xs font-semibold text-emerald-700">Estimated margin {money((product.sellingPriceCents - product.unitCostCents) / 100)}</p></button></article>)}</div>}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-widest text-orange-600">Quick action</p><h2 className="mt-2 text-xl font-bold">Record a sale</h2><p className="mt-1 text-sm text-slate-500">The sale price and cost are read from the active Firebase product record.</p>{selectedProduct && (!selectedProduct.recipeItems || selectedProduct.recipeItems.length === 0) && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">This product has no recipe linked. The sale will be recorded, but no ingredient or packaging stock will be deducted. Add its recipe in the admin Products page.</p>}
        <form onSubmit={recordSale} className="mt-6 space-y-4"><label className="block text-sm font-semibold">Menu item<select required disabled={products.length === 0} value={productId} onChange={(event) => setProductId(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 font-normal">{products.map((product) => <option key={product.id} value={product.id}>{product.name} — {money(product.sellingPriceCents / 100)}</option>)}</select></label><label className="block text-sm font-semibold">Quantity<input type="number" min="1" max="500" step="1" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" /></label><div className="rounded-xl bg-orange-50 p-4"><p className="text-xs font-semibold uppercase tracking-wider text-orange-700">Sale total</p><p className="mt-1 text-2xl font-black text-orange-700">{money(((selectedProduct?.sellingPriceCents ?? 0) / 100) * quantity)}</p></div><button type="submit" disabled={saving || !selectedProduct} className="w-full rounded-xl bg-orange-600 px-4 py-3 font-bold text-white transition hover:bg-orange-700 disabled:opacity-50">{saving ? "Saving…" : "Save sale"}</button>{notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}</form>
      </section>
    </div>

    <section className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-100 px-6 py-5"><div><h2 className="text-lg font-bold">Recent sales</h2><p className="mt-1 text-sm text-slate-500">Your latest recorded transactions.</p></div><span className="text-sm font-semibold text-slate-500">{sales.length} total</span></div>{salesError && <p role="alert" className="px-6 py-3 text-sm text-red-600">{salesError}</p>}{sales.length === 0 ? <div className="px-6 py-12 text-center"><p className="font-semibold">No sales recorded yet</p><p className="mt-1 text-sm text-slate-500">Choose an item from the menu and record your first sale.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-6 py-3 font-semibold">Product</th><th className="px-6 py-3 font-semibold">Quantity</th><th className="px-6 py-3 font-semibold">Time</th><th className="px-6 py-3 text-right font-semibold">Revenue</th><th className="px-6 py-3 text-right font-semibold">Gross profit</th></tr></thead><tbody className="divide-y divide-slate-100">{sales.slice(0, 12).map((sale) => <tr key={sale.id}><td className="px-6 py-4 font-semibold">{products.find((item) => item.id === sale.productId)?.name ?? sale.productName ?? sale.productId}</td><td className="px-6 py-4">{sale.quantity}</td><td className="px-6 py-4 text-slate-500">{new Intl.DateTimeFormat("en-ZA", { dateStyle: "short", timeStyle: "short" }).format(new Date(sale.createdAt))}</td><td className="px-6 py-4 text-right font-semibold">{money(sale.total)}</td><td className="px-6 py-4 text-right font-semibold text-emerald-700">{money(sale.profit)}</td></tr>)}</tbody></table></div>}</section>
    <footer className="mt-8 flex flex-col gap-1 border-t border-slate-200 pt-5 text-xs text-slate-400 sm:flex-row sm:justify-between"><span>Malalang Fast Food · Business Manager</span><span>Menu, pricing and sales sync through Firebase</span></footer>
  </div></main>;
}
