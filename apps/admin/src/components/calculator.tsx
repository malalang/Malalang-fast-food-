"use client";

import { calculateRecipeCost } from "@fast-food/business";
import { deleteCostItem, saveCostItem, saveProduct, watchAuth, watchCostItems, watchProducts, type AuthSession, type CatalogProduct, type CostItem, type CostItemInput } from "@fast-food/firebase";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const money = (cents: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(cents / 100);
const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-orange-500";
const button = "rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50";
const slug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const starterCosts: CostItemInput[] = [
  { id:"potatoes", name:"Potatoes", category:"Ingredients", purchaseQuantity:10, purchaseUnit:"kg", purchasePriceCents:10000, smallUsage:.15, mediumUsage:.22, largeUsage:.30 },
  { id:"cooking-oil", name:"Cooking oil", category:"Oils & sauces", purchaseQuantity:5, purchaseUnit:"L", purchasePriceCents:15000, smallUsage:.015, mediumUsage:.022, largeUsage:.03 },
  { id:"tomato-sauce", name:"Tomato sauce", category:"Oils & sauces", purchaseQuantity:5, purchaseUnit:"L", purchasePriceCents:3500, smallUsage:.01, mediumUsage:.01, largeUsage:.01 },
  { id:"bbq-sauce", name:"BBQ sauce", category:"Oils & sauces", purchaseQuantity:5, purchaseUnit:"L", purchasePriceCents:3800, smallUsage:.01, mediumUsage:.01, largeUsage:.01 },
  { id:"chilli-sauce", name:"Chilli sauce", category:"Oils & sauces", purchaseQuantity:5, purchaseUnit:"L", purchasePriceCents:3000, smallUsage:.01, mediumUsage:.01, largeUsage:.01 },
  { id:"small-box", name:"Small box", category:"Packaging", purchaseQuantity:10, purchaseUnit:"each", purchasePriceCents:1700, smallUsage:1, mediumUsage:0, largeUsage:0 },
  { id:"medium-box", name:"Medium box", category:"Packaging", purchaseQuantity:1, purchaseUnit:"each", purchasePriceCents:230, smallUsage:0, mediumUsage:1, largeUsage:0 },
  { id:"large-box", name:"Large box", category:"Packaging", purchaseQuantity:1, purchaseUnit:"each", purchasePriceCents:300, smallUsage:0, mediumUsage:0, largeUsage:1 },
];
type Draft = { id:string; name:string; category:string; purchaseQuantity:string; purchaseUnit:string; purchasePrice:string; smallUsage:string; mediumUsage:string; largeUsage:string };
const emptyDraft: Draft = { id:"", name:"", category:"Ingredients", purchaseQuantity:"1", purchaseUnit:"kg", purchasePrice:"0", smallUsage:"0", mediumUsage:"0", largeUsage:"0" };
function toDraft(item?: CostItem): Draft {
  return item ? { id:item.id,name:item.name,category:item.category,purchaseQuantity:String(item.purchaseQuantity),purchaseUnit:item.purchaseUnit,purchasePrice:(item.purchasePriceCents/100).toFixed(2),smallUsage:String(item.smallUsage),mediumUsage:String(item.mediumUsage),largeUsage:String(item.largeUsage) } : emptyDraft;
}
function useSession() {
  const [session,setSession]=useState<AuthSession|null>(null);
  const [authLoading,setAuthLoading]=useState(true);
  useEffect(()=>watchAuth((next,pending)=>{setSession(next);setAuthLoading(pending)}),[]);
  return {session,authLoading};
}
export function CalculatorScreen() {
  const {session,authLoading}=useSession();
  const [items,setItems]=useState<CostItem[]>([]);
  const [products,setProducts]=useState<CatalogProduct[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [draft,setDraft]=useState<Draft>(emptyDraft);
  const [editing,setEditing]=useState<string|null>(null);
  const [saving,setSaving]=useState(false);
  const [counts,setCounts]=useState({small:10,medium:10,large:10});
  const [prices,setPrices]=useState({small:15,medium:20,large:25});
  const [reserve,setReserve]=useState(75);
  useEffect(()=>{
    if(session?.role!=="admin"){setLoading(false);return}
    let ready=0;
    const done=()=>{ready+=1;if(ready===2)setLoading(false)};
    const stopCosts=watchCostItems(next=>{setItems(next);done()},e=>{setError(e.message);done()});
    const stopProducts=watchProducts(next=>{setProducts(next);done()},e=>{setError(e.message);done()},true);
    return ()=>{stopCosts();stopProducts()};
  },[session]);
  const costs=useMemo(()=>{
    const calculate=(productId:string,legacyKey:"smallUsage"|"mediumUsage"|"largeUsage")=>{
      const product=products.find(item=>item.id===productId);
      if(product?.recipeItems?.length){
        return calculateRecipeCost(product.recipeItems,items);
      }
      return items.reduce((sum,item)=>sum+item.purchasePriceCents/Math.max(item.purchaseQuantity,0.000001)*item[legacyKey],0);
    };
    return {small:calculate("small","smallUsage"),medium:calculate("medium","mediumUsage"),large:calculate("large","largeUsage")};
  },[items,products]);
  const rows=[{key:"small" as const,name:"Small chips",portion:"150 g"},{key:"medium" as const,name:"Medium chips",portion:"220 g"},{key:"large" as const,name:"Large chips",portion:"300 g"}];
  useEffect(()=>{setPrices(current=>({...current,small:(products.find(p=>p.id==="small")?.sellingPriceCents??Math.round(current.small*100))/100,medium:(products.find(p=>p.id==="medium")?.sellingPriceCents??Math.round(current.medium*100))/100,large:(products.find(p=>p.id==="large")?.sellingPriceCents??Math.round(current.large*100))/100}))},[products]);
  const revenue=rows.reduce((sum,row)=>sum+prices[row.key]*100*counts[row.key],0);
  const totalCost=rows.reduce((sum,row)=>sum+costs[row.key]*counts[row.key],0);
  const gross=revenue-totalCost;
  const batchCount=rows.reduce((sum,row)=>sum+counts[row.key],0);
  const potatoKg=rows.reduce((sum,row)=>sum+({small:.15,medium:.22,large:.30}[row.key])*counts[row.key],0);
  const stockPurchaseBudget=items.reduce((sum,item)=>sum+item.purchasePriceCents,0);
  const startupCash=stockPurchaseBudget+reserve*100;
  async function saveItem(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(!session)return;setSaving(true);setError("");setNotice("");
    try{
      const current=items.find(existing=>existing.id===(editing??slug(draft.name)));\n      const item:CostItemInput={id:editing??slug(draft.name),name:draft.name.trim(),category:draft.category,purchaseQuantity:Number(draft.purchaseQuantity),purchaseUnit:draft.purchaseUnit,purchasePriceCents:Math.round(Number(draft.purchasePrice)*100),onHandQuantity:current?.onHandQuantity??0,reorderLevel:current?.reorderLevel??0,smallUsage:Number(draft.smallUsage),mediumUsage:Number(draft.mediumUsage),largeUsage:Number(draft.largeUsage)};
      await saveCostItem(item,session.user.uid);setDraft(emptyDraft);setEditing(null);setNotice("Cost item saved. Your estimates have been recalculated.");
    }catch(e){setError(e instanceof Error?e.message:"Could not save cost item.")}finally{setSaving(false)}
  }
  async function seed(){
    if(!session)return;setSaving(true);setError("");
    try{await Promise.all(starterCosts.filter(seed=>!items.some(item=>item.id===seed.id)).map(item=>saveCostItem(item,session.user.uid)));setNotice("Starter ingredient and packaging costs added. Adjust them to match your supplier prices.");}
    catch(e){setError(e instanceof Error?e.message:"Could not add starter costs.")}finally{setSaving(false)}
  }
  async function applyCosts(){
    if(!session)return;setSaving(true);setError("");
    try{
      for(const row of rows){const product=products.find(p=>p.id===row.key);if(product)await saveProduct({...product,unitCostCents:Math.round(costs[row.key])},session.user.uid)}
      setNotice("Calculated unit costs applied to matching menu products. Selling prices were not changed.");
    }catch(e){setError(e instanceof Error?e.message:"Could not update menu costs.")}finally{setSaving(false)}
  }
  if(authLoading)return <main className="p-8 text-sm text-slate-500">Checking administrator access…</main>;
  if(!session||session.role!=="admin")return <main className="p-8 text-sm text-red-700">Administrator access is required. <Link href="/" className="underline">Return to sign in</Link>.</main>;
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/" className="text-sm font-semibold text-orange-700">← Administration</Link>
    <header className="mt-5"><p className="text-xs font-bold uppercase tracking-[.2em] text-orange-600">Malalang Fast Food · Finance</p><h1 className="mt-2 text-3xl font-black">Chips financial calculator</h1><p className="mt-2 text-sm text-slate-500">Edit ingredient purchase prices and usage per serving to calculate your real menu costs and projected profit.</p></header>
    {error&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">{error}</p>}
    {notice&&<p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-white p-4 text-sm text-emerald-700">{notice}</p>}
    <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Ingredient, consumable & packaging costs</h2><p className="mt-1 text-sm text-slate-500">Purchase price is divided by pack quantity. Usage is entered in the same unit as the purchase unit.</p></div><button type="button" onClick={()=>void seed()} disabled={saving||loading} className={button}>＋ Add starter cost items</button></div>
      {loading?<p className="py-8 text-sm text-slate-500">Loading costs…</p>:items.length===0?<p className="py-8 text-sm text-slate-500">No cost items yet. Add the starter list or create your first item.</p>:<div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Item</th><th className="p-3">Purchase pack</th><th className="p-3 text-right">Price</th><th className="p-3 text-right">Unit cost</th><th className="p-3">Usage / serving (S · M · L)</th><th className="p-3">Actions</th></tr></thead><tbody className="divide-y">{items.map(item=><tr key={item.id}><td className="p-3"><p className="font-bold">{item.name}</p><p className="text-xs text-slate-500">{item.category}</p></td><td className="p-3">{item.purchaseQuantity} {item.purchaseUnit}</td><td className="p-3 text-right">{money(item.purchasePriceCents)}</td><td className="p-3 text-right">{money(Math.round(item.purchasePriceCents/item.purchaseQuantity))}/{item.purchaseUnit}</td><td className="p-3 text-xs">{item.smallUsage} · {item.mediumUsage} · {item.largeUsage} {item.purchaseUnit}</td><td className="p-3"><button type="button" onClick={()=>{setEditing(item.id);setDraft(toDraft(item))}} className="font-bold text-orange-700">Edit</button><button type="button" onClick={()=>{if(confirm("Delete this cost item?"))void deleteCostItem(item.id).catch(reason=>setError(reason instanceof Error?reason.message:"Could not delete cost item."))}} className="ml-3 font-bold text-red-600">Delete</button></td></tr>)}</tbody></table></div>}
      <form onSubmit={saveItem} className="mt-6 rounded-xl bg-slate-50 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{editing?"Edit cost item":"Add a cost item"}</h3>{editing&&<button type="button" onClick={()=>{setEditing(null);setDraft(emptyDraft)}} className="text-xs font-bold text-slate-500">Cancel</button>}</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm font-semibold">Item name<input required className={field} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value,id:editing?draft.id:slug(e.target.value)})} placeholder="Cooking oil"/></label><label className="text-sm font-semibold">Category<select className={field} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}><option>Ingredients</option><option>Oils & sauces</option><option>Packaging</option><option>Seasoning</option><option>Other</option></select></label><label className="text-sm font-semibold">Pack quantity<input required type="number" min="0.001" step="any" className={field} value={draft.purchaseQuantity} onChange={e=>setDraft({...draft,purchaseQuantity:e.target.value})}/></label><label className="text-sm font-semibold">Purchase unit<input required className={field} value={draft.purchaseUnit} onChange={e=>setDraft({...draft,purchaseUnit:e.target.value})} placeholder="L, kg, each"/></label><label className="text-sm font-semibold">Pack price (R)<input required type="number" min="0" step="0.01" className={field} value={draft.purchasePrice} onChange={e=>setDraft({...draft,purchasePrice:e.target.value})}/></label>{(["smallUsage","mediumUsage","largeUsage"] as const).map((key,i)=><label key={key} className="text-sm font-semibold">{["Small","Medium","Large"][i]} usage ({draft.purchaseUnit || "unit"})<input required type="number" min="0" step="any" className={field} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}</div>
        <button disabled={saving} className={button+" mt-4"}>{saving?"Saving…":editing?"Save cost item":"Add cost item"}</button>
      </form>
    </section>
    <section className="mt-6 grid gap-4 sm:grid-cols-3">{rows.map(row=><article key={row.key} className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm font-semibold text-slate-500">{row.name} · {row.portion}</p><p className="mt-2 text-2xl font-black">{money(Math.round(costs[row.key]))}</p><p className="mt-1 text-xs text-slate-500">Calculated cost per serving</p><label className="mt-4 block text-sm font-semibold">Selling price (R)<input type="number" min="0" step="0.01" className={field} value={prices[row.key]} onChange={e=>setPrices({...prices,[row.key]:Number(e.target.value)})}/></label><label className="mt-3 block text-sm font-semibold">Quantity to sell<input type="number" min="0" step="1" className={field} value={counts[row.key]} onChange={e=>setCounts({...counts,[row.key]:Math.max(0,Number(e.target.value))})}/></label><p className="mt-3 text-sm">Gross profit per serving <strong className={prices[row.key]*100>=costs[row.key]?"text-emerald-700":"text-red-600"}>{money(Math.round(prices[row.key]*100-costs[row.key]))}</strong></p></article>)}</section>
    <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><article className="rounded-2xl bg-slate-900 p-5 text-white"><p className="text-sm text-slate-300">Projected revenue</p><p className="mt-2 text-2xl font-black">{money(revenue)}</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Estimated product costs</p><p className="mt-2 text-2xl font-black">{money(Math.round(totalCost))}</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Estimated gross profit</p><p className="mt-2 text-2xl font-black text-emerald-700">{money(Math.round(gross))}</p><p className="mt-1 text-xs text-slate-400">Before rent, labour, transport and other overheads</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Potatoes required</p><p className="mt-2 text-2xl font-black">{potatoKg.toFixed(2)} kg</p><p className="mt-1 text-xs text-slate-400">Based on portion quantities entered</p></article></section>
    <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Stock purchase budget</p><p className="mt-2 text-2xl font-black">{money(stockPurchaseBudget)}</p><p className="mt-1 text-xs text-slate-400">One purchase pack of each listed item</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Estimated startup cash</p><p className="mt-2 text-2xl font-black">{money(startupCash)}</p><p className="mt-1 text-xs text-slate-400">Stock budget plus working reserve</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Weekly projection (6 days)</p><p className="mt-2 text-2xl font-black">{money(gross*6)}</p><p className="mt-1 text-xs text-slate-400">Estimated gross profit</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Monthly projection (26 days)</p><p className="mt-2 text-2xl font-black">{money(gross*26)}</p><p className="mt-1 text-xs text-slate-400">Estimated gross profit</p></article></section>
    <section className="mt-6 grid gap-4 rounded-2xl border bg-white p-5 sm:grid-cols-3"><label className="text-sm font-semibold">Working cash reserve (R)<input type="number" min="0" step="0.01" className={field} value={reserve} onChange={e=>setReserve(Number(e.target.value))}/></label><div><p className="text-sm text-slate-500">Estimated gross margin</p><p className="mt-2 text-2xl font-black">{revenue>0?(gross/revenue*100).toFixed(1):"0.0"}%</p></div><div><p className="text-sm text-slate-500">Break-even sales (approx.)</p><p className="mt-2 text-2xl font-black">{gross>0?Math.ceil((reserve*100)/(gross/Math.max(batchCount,1))):"—"} portions</p><p className="mt-1 text-xs text-slate-400">To recover the working cash reserve at this sales mix</p></div></section>
    <div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" disabled={saving||!items.length} onClick={()=>void applyCosts()} className={button}>Apply calculated costs to menu products</button><Link href="/products" className="rounded-xl border bg-white px-4 py-2.5 text-sm font-bold">Manage menu products</Link></div>
    <p className="mt-4 text-xs leading-5 text-slate-500">Estimates depend on the quantities and usage you enter. For example, cooking oil purchased as 5 L for R150 costs R30 per litre; if you allocate 10 ml (0.01 L) to a serving, that adds R0.30 to its estimated cost. Gross profit excludes fixed overheads unless you record them separately.</p>
  </div></main>;
}
