"use client";

import { calculateRecipeCost } from "@fast-food/business";
import { saveProduct, seedStarterProducts, watchAuth, watchCostItems, watchProducts, type AuthSession, type CatalogProduct, type CostItem } from "@fast-food/firebase";
import Link from "next/link";
import { useEffect, useState } from "react";

const money = (cents: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(cents / 100);
const slug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function useAdminCatalog() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => watchAuth((next, pending) => { setSession(next); setAuthLoading(pending); }), []);
  useEffect(() => {
    if (!session || session.role !== "admin") { setProducts([]); setLoading(false); return; }
    setLoading(true);
    return watchProducts((items) => { setProducts(items); setLoading(false); }, (reason) => { setError(reason.message); setLoading(false); }, true);
  }, [session]);

  return { session, authLoading, products, loading, error, setError };
}

function CatalogShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/" className="text-sm font-semibold text-orange-700">← Administration</Link>
    <header className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-orange-600">Malalang Fast Food · Catalogue</p><h1 className="mt-2 text-3xl font-black">{title}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p></div><nav className="flex gap-2 text-sm font-semibold"><Link className="rounded-xl border bg-white px-4 py-2" href="/products">Products</Link><Link className="rounded-xl border bg-white px-4 py-2" href="/pricing">Prices</Link></nav></header>
    {children}
  </div></main>;
}

function AccessState({ authLoading, session, error }: { authLoading: boolean; session: AuthSession | null; error: string }) {
  if (authLoading) return <p className="mt-8 rounded-xl bg-white p-6 text-sm text-slate-500">Checking administrator access…</p>;
  if (!session || session.role !== "admin") return <p className="mt-8 rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700">Administrator sign-in is required to manage products and prices. <Link className="font-bold underline" href="/">Return to admin sign in</Link></p>;
  if (error) return <p role="alert" className="mt-8 rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700">{error}</p>;
  return null;
}

export function ProductsScreen() {
  const { session, authLoading, products, loading, error, setError } = useAdminCatalog();
  const [seeding, setSeeding] = useState(false);
  async function addStarterMenu() {
    if (!session) return;
    setSeeding(true); setError("");
    try { await seedStarterProducts(session.user.uid); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not add starter products."); }
    finally { setSeeding(false); }
  }
  return <CatalogShell title="Products" subtitle="Create and maintain the menu items available to the team.">
    <AccessState authLoading={authLoading} session={session} error={error} />
    {session?.role === "admin" && !error && <section className="mt-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Product catalogue</h2><p className="text-sm text-slate-500">{products.length} products configured</p></div><Link href="/products/new" className="rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white">＋ Add product</Link></div>
      {loading ? <p className="rounded-2xl bg-white p-8 text-sm text-slate-500">Loading products…</p> : products.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><h3 className="font-bold">Your catalogue is empty</h3><p className="mt-2 text-sm text-slate-500">Add the starter chips menu or create your own products.</p><button disabled={seeding} onClick={() => void addStarterMenu()} className="mt-5 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{seeding ? "Adding…" : "Add starter chips menu"}</button></div> : <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-100 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-4">Product</th><th className="px-5 py-4">Portion</th><th className="px-5 py-4 text-right">Selling price</th><th className="px-5 py-4 text-right">Unit cost</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{products.map((p) => <tr key={p.id}><td className="px-5 py-4"><p className="font-bold">{p.name}</p><p className="mt-1 text-xs text-slate-500">{p.id}</p></td><td className="px-5 py-4">{p.portionGrams} g</td><td className="px-5 py-4 text-right font-bold">{money(p.sellingPriceCents)}</td><td className="px-5 py-4 text-right">{money(p.unitCostCents)}</td><td className="px-5 py-4"><span className={p.isActive ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700" : "rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500"}>{p.isActive ? "Active" : "Hidden"}</span></td><td className="px-5 py-4"><Link className="font-semibold text-orange-700" href={`/products/${p.id}`}>Edit product</Link><span className="px-2 text-slate-300">·</span><Link className="font-semibold text-slate-700" href={`/pricing/${p.id}`}>Edit price</Link></td></tr>)}</tbody></table></div></div>}
    </section>}
  </CatalogShell>;
}

export function PricingScreen() {
  const { session, authLoading, products, loading, error } = useAdminCatalog();
  return <CatalogShell title="Prices & margins" subtitle="Review menu prices, estimated unit costs and gross margins in South African rand.">
    <AccessState authLoading={authLoading} session={session} error={error} />
    {session?.role === "admin" && !error && <section className="mt-7 rounded-2xl border border-slate-200 bg-white"><div className="border-b px-6 py-5"><h2 className="font-bold">Pricing overview</h2><p className="mt-1 text-sm text-slate-500">Changes made here are shared with the client menu and used when recording new sales.</p></div>{loading ? <p className="p-8 text-sm text-slate-500">Loading prices…</p> : products.length === 0 ? <p className="p-8 text-sm text-slate-500">No products yet. <Link className="font-bold text-orange-700 underline" href="/products">Create your catalogue</Link>.</p> : <div className="divide-y divide-slate-100">{products.map((p) => <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-5"><div><p className="font-bold">{p.name}</p><p className="mt-1 text-xs text-slate-500">{p.portionGrams} g · {p.isActive ? "Shown on menu" : "Hidden from menu"}</p></div><div className="flex flex-wrap items-center gap-6"><div className="text-right"><p className="text-xs text-slate-500">Selling price</p><p className="text-lg font-black">{money(p.sellingPriceCents)}</p></div><div className="text-right"><p className="text-xs text-slate-500">Unit cost</p><p className="font-semibold">{money(p.unitCostCents)}</p></div><div className="text-right"><p className="text-xs text-slate-500">Gross margin</p><p className={p.sellingPriceCents >= p.unitCostCents ? "font-bold text-emerald-700" : "font-bold text-red-600"}>{money(p.sellingPriceCents - p.unitCostCents)}</p><p className="mt-1 text-xs text-slate-400">{p.sellingPriceCents > 0 ? (((p.sellingPriceCents - p.unitCostCents) / p.sellingPriceCents) * 100).toFixed(1) : "0.0"}% margin</p></div><Link href={`/pricing/${p.id}`} className="rounded-xl border px-4 py-2 text-sm font-bold">Change price</Link></div></div>)}</div>}</section>}
  </CatalogShell>;
}

export function ProductEditorScreen({ productId }: { productId?: string }) {
  const { session, authLoading, products, loading, error, setError } = useAdminCatalog();
  const existing = products.find((p) => p.id === productId);
  const [id, setId] = useState(productId ?? "");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [portionGrams, setPortionGrams] = useState("150");
  const [price, setPrice] = useState("15");
  const [cost, setCost] = useState("5.10");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [costItems, setCostItems] = useState<CostItem[]>([]);
  const [recipeUsage, setRecipeUsage] = useState<Record<string, string>>({});
  useEffect(() => {
    if (session?.role !== "admin") return;
    return watchCostItems(setCostItems, (reason) => setError(reason.message));
  }, [session]);
  useEffect(() => {
    if (!existing) return;
    setId(existing.id); setName(existing.name); setDescription(existing.description ?? "");
    setPortionGrams(String(existing.portionGrams)); setPrice((existing.sellingPriceCents / 100).toFixed(2));
    setCost((existing.unitCostCents / 100).toFixed(2)); setActive(existing.isActive);
    setRecipeUsage(Object.fromEntries((existing.recipeItems ?? []).map((line) => [line.itemId, String(line.quantity)])));
  }, [existing]);
  useEffect(() => { if (!productId && name) setId(slug(name)); }, [name, productId]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!session) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const recipeItems = Object.entries(recipeUsage).filter(([, quantity]) => Number(quantity) > 0).map(([itemId, quantity]) => ({ itemId, quantity: Number(quantity), unit: costItems.find((item) => item.id === itemId)?.purchaseUnit ?? "" }));
      const recipeCostCents = calculateRecipeCost(recipeItems, costItems);
      await saveProduct({ id, name: name.trim(), description: description.trim(), portionGrams: Number(portionGrams), sellingPriceCents: Math.round(Number(price) * 100), unitCostCents: recipeItems.length ? Math.round(recipeCostCents) : Math.round(Number(cost) * 100), recipeItems, isActive: active }, session.user.uid);
      setNotice("Product saved. The client menu will update automatically.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save product."); }
    finally { setSaving(false); }
  }
  return <CatalogShell title={productId ? "Edit product" : "Add product"} subtitle="Product details are stored in the shared Firebase catalogue.">
    <AccessState authLoading={authLoading} session={session} error={error} />
    {session?.role === "admin" && <form onSubmit={submit} className="mt-7 max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
      {productId && loading ? <p className="text-sm text-slate-500">Loading product…</p> : <>
      <div className="grid gap-5 sm:grid-cols-2"><label className="text-sm font-semibold">Product name<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal" /></label><label className="text-sm font-semibold">Product ID<input required disabled={Boolean(productId)} value={id} onChange={(e) => setId(slug(e.target.value))} className="mt-2 w-full rounded-xl border px-3 py-3 font-mono text-sm font-normal disabled:bg-slate-50" /><span className="mt-1 block text-xs font-normal text-slate-500">Unique lowercase ID, generated from the product name.</span></label></div>
      <label className="block text-sm font-semibold">Description<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal" /></label>
      <div className="grid gap-5 sm:grid-cols-3"><label className="text-sm font-semibold">Portion size (g)<input required type="number" min="1" value={portionGrams} onChange={(e) => setPortionGrams(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal" /></label><label className="text-sm font-semibold">Selling price (R)<input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal" /></label><label className="text-sm font-semibold">Estimated unit cost (R)<input required type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal" /></label></div>
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold">Product ingredients & materials</h3><p className="mt-1 text-xs text-slate-500">Choose items from the shared catalogue and enter the quantity used per serving in that item's purchase unit.</p></div><Link href="/stock" className="text-xs font-bold text-orange-700 underline">Manage items & stock</Link></div>
        {costItems.length===0?<p className="mt-4 text-sm text-slate-500">No shared items yet. Add potatoes, cooking oil, sauces or packaging in Items & stock first.</p>:<div className="mt-4 divide-y divide-slate-200">{costItems.map((item)=><label key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span><span className="font-semibold">{item.name}</span><span className="ml-2 text-xs text-slate-500">{money(Math.round(item.purchasePriceCents/item.purchaseQuantity))}/{item.purchaseUnit}</span></span><span className="flex items-center gap-2"><input aria-label={item.name+" quantity per serving"} type="number" min="0" step="any" value={recipeUsage[item.id]??"0"} onChange={(event)=>setRecipeUsage(current=>({...current,[item.id]:event.target.value}))} className="w-28 rounded-lg border px-3 py-2 text-right" /><span className="w-10 text-xs text-slate-500">{item.purchaseUnit}</span></span></label>)}</div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3"><span className="text-sm font-semibold">Recipe cost per serving</span><strong className="text-lg">{money(Math.round(costItems.reduce((total,item)=>total+(item.purchasePriceCents/item.purchaseQuantity)*Number(recipeUsage[item.id]??0),0)))}</strong></div>
        <p className="mt-2 text-xs text-slate-500">When at least one item is selected, this recipe total becomes the product's unit cost. Update purchase prices in the shared item catalogue to recalculate margins.</p>
      </section>
      <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-orange-600" />Available on the client menu</label>
      <div className="flex flex-wrap items-center gap-3"><button disabled={saving} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save product"}</button><Link href="/products" className="rounded-xl border px-5 py-3 text-sm font-bold">Back to products</Link></div>
      {notice && <p role="status" className="text-sm font-semibold text-emerald-700">{notice}</p>}
      </>}
    </form>}
  </CatalogShell>;
}

export function PriceEditorScreen({ productId }: { productId: string }) {
  const { session, authLoading, products, loading, error, setError } = useAdminCatalog();
  const product = products.find((item) => item.id === productId);
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const hasRecipe = Boolean(product?.recipeItems?.length);
  useEffect(() => { if (product) { setPrice((product.sellingPriceCents / 100).toFixed(2)); setCost((product.unitCostCents / 100).toFixed(2)); } }, [product]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!session || !product) return;
    setSaving(true); setError(""); setNotice("");
    try {
      await saveProduct({ ...product, sellingPriceCents: Math.round(Number(price) * 100), unitCostCents: hasRecipe ? product.unitCostCents : Math.round(Number(cost) * 100) }, session.user.uid);
      setNotice("Pricing updated. New sales will use these prices.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update pricing."); }
    finally { setSaving(false); }
  }
  return <CatalogShell title="Edit pricing" subtitle="Update the selling price and estimated unit cost for this menu item.">
    <AccessState authLoading={authLoading} session={session} error={error} />
    {session?.role === "admin" && <form onSubmit={submit} className="mt-7 max-w-xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6">{loading ? <p className="text-sm text-slate-500">Loading product…</p> : !product ? <p className="text-sm text-slate-500">Product not found. <Link className="font-bold underline" href="/products">Return to products</Link>.</p> : <>
      <div><h2 className="text-lg font-bold">{product.name}</h2><p className="mt-1 text-sm text-slate-500">{product.portionGrams} g portion · {product.id}</p></div>
      <label className="block text-sm font-semibold">Selling price (R)<input required type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal" /></label>
      <label className="block text-sm font-semibold">{hasRecipe ? "Recipe cost (R)" : "Estimated unit cost (R)"}<input required type="number" min="0" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} readOnly={hasRecipe} className="mt-2 w-full rounded-xl border px-3 py-3 font-normal read-only:bg-slate-50" />{hasRecipe && <span className="mt-1 block text-xs font-normal text-slate-500">Calculated from shared item prices. Edit the recipe or item purchase price to change this cost.</span>}</label>
      <div className="rounded-xl bg-slate-50 p-4 text-sm"><p className="text-slate-500">Estimated gross margin per portion</p><p className="mt-1 text-2xl font-black">{money(Math.round((Number(price) - Number(cost)) * 100))}</p></div>
      <div className="flex flex-wrap gap-3"><button disabled={saving} className="rounded-xl bg-orange-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save pricing"}</button><Link href="/pricing" className="rounded-xl border px-5 py-3 text-sm font-bold">Back to prices</Link></div>
      {notice && <p role="status" className="text-sm font-semibold text-emerald-700">{notice}</p>}
    </>}</form>}
  </CatalogShell>;
}
