"use client";

import { adjustStock, migrateLegacyStockToCostItems, saveCostItem, watchAuth, watchCostItems, watchStockMovements, type AuthSession, type CostItem, type CostItemInput, type StockMovement } from "@fast-food/firebase";
import Link from "next/link";
import { useEffect, useState } from "react";

const money=(cents:number)=>new Intl.NumberFormat("en-ZA",{style:"currency",currency:"ZAR"}).format(cents/100);
const input="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-500";
const slug=(value:string)=>value.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
type Draft={name:string;category:string;purchaseQuantity:string;purchaseUnit:string;purchasePrice:string;onHandQuantity:string;reorderLevel:string};
const empty:Draft={name:"",category:"Ingredients",purchaseQuantity:"1",purchaseUnit:"kg",purchasePrice:"0",onHandQuantity:"0",reorderLevel:"0"};

export function ItemsScreen(){
  const [session,setSession]=useState<AuthSession|null>(null);
  const [authLoading,setAuthLoading]=useState(true);
  const [items,setItems]=useState<CostItem[]>([]);
  const [movements,setMovements]=useState<StockMovement[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [draft,setDraft]=useState<Draft>(empty);
  const [editing,setEditing]=useState<string|null>(null);
  const [saving,setSaving]=useState(false);
  const [adjustments,setAdjustments]=useState<Record<string,string>>({});
  useEffect(()=>watchAuth((next,pending)=>{setSession(next);setAuthLoading(pending)}),[]);
  useEffect(()=>{
    if(session?.role!=="admin"){setLoading(false);return}
    const stopItems=watchCostItems(next=>{setItems(next);setLoading(false)},reason=>{setError(reason.message);setLoading(false)});
    const stopMovements=watchStockMovements(setMovements,reason=>setError(reason.message));
    return ()=>{stopItems();stopMovements()};
  },[session]);
  const low=items.filter(item=>(item.onHandQuantity??0)<=(item.reorderLevel??0));
  const stockValue=items.reduce((sum,item)=>sum+(item.onHandQuantity??0)*(item.purchasePriceCents/item.purchaseQuantity),0);
  function edit(item:CostItem){
    setEditing(item.id);
    setDraft({name:item.name,category:item.category,purchaseQuantity:String(item.purchaseQuantity),purchaseUnit:item.purchaseUnit,purchasePrice:(item.purchasePriceCents/100).toFixed(2),onHandQuantity:String(item.onHandQuantity??0),reorderLevel:String(item.reorderLevel??0)});
  }
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(!session)return;setSaving(true);setError("");
    try{
      const item:CostItemInput={id:editing??slug(draft.name),name:draft.name,category:draft.category,purchaseQuantity:Number(draft.purchaseQuantity),purchaseUnit:draft.purchaseUnit,purchasePriceCents:Math.round(Number(draft.purchasePrice)*100),onHandQuantity:Number(draft.onHandQuantity),reorderLevel:Number(draft.reorderLevel),smallUsage:0,mediumUsage:0,largeUsage:0};
      const previous=items.find(x=>x.id===editing);
      if(previous){item.smallUsage=previous.smallUsage;item.mediumUsage=previous.mediumUsage;item.largeUsage=previous.largeUsage}
      await saveCostItem(item,session.user.uid);setDraft(empty);setEditing(null);
    }catch(reason){setError(reason instanceof Error?reason.message:"Could not save item")}finally{setSaving(false)}
  }
  async function migrate(){if(!session)return;setSaving(true);setError("");setNotice("");try{const count=await migrateLegacyStockToCostItems(session.user.uid);setNotice(count?`Imported ${count} existing stock item(s) into the shared catalogue.`:"No new legacy stock records needed importing.");}catch(reason){setError(reason instanceof Error?reason.message:"Could not migrate stock records")}finally{setSaving(false)}}
  async function adjust(item:CostItem){
    if(!session)return;
    const amount=Number(adjustments[item.id]??0);setError("");
    try{await adjustStock(item.id,amount,session.user.uid);setAdjustments(current=>({...current,[item.id]:""}))}
    catch(reason){setError(reason instanceof Error?reason.message:"Could not adjust stock")}
  }
  if(authLoading)return <main className="p-8 text-sm text-slate-500">Checking administrator access…</main>;
  if(!session||session.role!=="admin")return <main className="p-8 text-sm text-red-700">Administrator access is required. <Link href="/" className="underline">Return to sign in</Link>.</main>;
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/" className="text-sm font-semibold text-orange-700">← Administration</Link>
    <header className="mt-5"><p className="text-xs font-bold uppercase tracking-[.2em] text-orange-600">Malalang Fast Food · Shared catalogue</p><h1 className="mt-2 text-3xl font-black">Items & stock</h1><p className="mt-2 text-sm text-slate-500">Create each ingredient, consumable or packaging item once. Its purchase price is shared by recipes, margins, the calculator and inventory.</p></header>
    {error&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">{error}</p>}
    {notice&&<p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-white p-4 text-sm text-emerald-700">{notice}</p>}
    <div className="mt-5 flex justify-end"><button type="button" disabled={saving} onClick={()=>void migrate()} className="rounded-xl border bg-white px-4 py-2 text-xs font-bold disabled:opacity-50">Import existing stock records</button></div>
    <section className="mt-7 grid gap-4 sm:grid-cols-3"><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Catalogue items</p><p className="mt-2 text-2xl font-black">{items.length}</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Low stock</p><p className="mt-2 text-2xl font-black">{low.length}</p></article><article className="rounded-2xl border bg-white p-5"><p className="text-sm text-slate-500">Stock value at latest cost</p><p className="mt-2 text-2xl font-black">{money(Math.round(stockValue))}</p></article></section>
    <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="overflow-hidden rounded-2xl border bg-white"><div className="border-b px-5 py-4"><h2 className="font-bold">Shared item catalogue</h2><p className="mt-1 text-xs text-slate-500">Latest purchase price per {items[0]?.purchaseUnit??"unit"} is used in product costing.</p></div>
        {loading?<p className="p-8 text-sm text-slate-500">Loading items…</p>:items.length===0?<p className="p-8 text-sm text-slate-500">No items yet. Add potatoes, cooking oil, sauces, packaging and other supplies.</p>:<div className="divide-y">{items.map(item=><article key={item.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{item.name}</h3>{(item.onHandQuantity??0)<=(item.reorderLevel??0)&&<span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">REORDER</span>}</div><p className="mt-1 text-xs text-slate-500">{item.category} · {item.purchaseQuantity} {item.purchaseUnit} pack</p></div><div className="text-right"><p className="font-black">{money(item.purchasePriceCents)}</p><p className="text-xs text-slate-500">{money(Math.round(item.purchasePriceCents/item.purchaseQuantity))}/{item.purchaseUnit}</p></div></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-slate-500">Available stock</p><p className="text-lg font-black">{item.onHandQuantity??0} <span className="text-xs font-medium text-slate-500">{item.purchaseUnit}</span></p><p className="text-xs text-slate-400">Reorder at {item.reorderLevel??0} {item.purchaseUnit}</p></div><div className="flex flex-wrap items-center gap-2"><input aria-label={"Stock adjustment for "+item.name} type="number" step="any" className="w-24 rounded-lg border px-2 py-2 text-sm" placeholder="+/- qty" value={adjustments[item.id]??""} onChange={e=>setAdjustments(current=>({...current,[item.id]:e.target.value}))}/><button type="button" onClick={()=>void adjust(item)} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">Adjust</button><button type="button" onClick={()=>edit(item)} className="rounded-lg border px-3 py-2 text-xs font-bold">Edit</button></div></div></article>)}</div>}
      </div>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-2xl border bg-white p-5"><div className="flex items-center justify-between"><h2 className="font-bold">{editing?"Edit item":"Add an item"}</h2>{editing&&<button type="button" onClick={()=>{setEditing(null);setDraft(empty)}} className="text-xs font-bold text-slate-500">Cancel</button>}</div>
        <label className="block text-sm font-semibold">Item name<input required className={input} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder="Cooking oil"/></label>
        <label className="block text-sm font-semibold">Category<select className={input} value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}><option>Ingredients</option><option>Oils & sauces</option><option>Packaging</option><option>Seasoning</option><option>Drinks</option><option>Other</option></select></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Pack quantity<input required type="number" min="0.001" step="any" className={input} value={draft.purchaseQuantity} onChange={e=>setDraft({...draft,purchaseQuantity:e.target.value})}/></label><label className="text-sm font-semibold">Unit<input required className={input} value={draft.purchaseUnit} onChange={e=>setDraft({...draft,purchaseUnit:e.target.value})} placeholder="kg, L, each"/></label></div>
        <label className="block text-sm font-semibold">Purchase price (R)<input required type="number" min="0" step="0.01" className={input} value={draft.purchasePrice} onChange={e=>setDraft({...draft,purchasePrice:e.target.value})}/></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Opening stock<input required type="number" min="0" step="any" readOnly={Boolean(editing)} className={input+" read-only:bg-slate-100"} value={draft.onHandQuantity} onChange={e=>setDraft({...draft,onHandQuantity:e.target.value})}/>{editing&&<span className="mt-1 block text-[11px] font-normal text-slate-500">Use the stock adjustment control to change current quantity.</span>}</label><label className="text-sm font-semibold">Reorder level<input required type="number" min="0" step="any" className={input} value={draft.reorderLevel} onChange={e=>setDraft({...draft,reorderLevel:e.target.value})}/></label></div>
        <button disabled={saving} className="w-full rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?"Saving…":editing?"Save item":"Add item to catalogue"}</button>
        <p className="text-xs leading-5 text-slate-500">Example: Cooking oil · 5 L · R150.00 gives R30.00 per litre. Product recipes will use this cost.</p>
      </form>
    </section>
    <section className="mt-7 overflow-hidden rounded-2xl border bg-white">
      <div className="border-b px-5 py-4"><h2 className="font-bold">Stock movement history</h2><p className="mt-1 text-xs text-slate-500">Recent sales deductions and administrator adjustments.</p></div>
      {movements.length===0?<p className="p-6 text-sm text-slate-500">No stock movements recorded yet. Sales using recipes and manual adjustments will appear here.</p>:<div className="divide-y">{movements.map(movement=><article key={movement.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-semibold">{movement.itemName}</p><p className="mt-1 text-xs text-slate-500">{movement.type==="sale_consumption"?"Sale consumption":"Manual stock adjustment"} · {movement.serverCreatedAt?.toDate().toLocaleString("en-ZA")??"Just recorded"}</p>{movement.saleId&&<p className="mt-1 text-[11px] text-slate-400">Sale {movement.saleId}</p>}</div><div className="text-right"><p className={movement.quantityDelta<0?"font-bold text-red-700":"font-bold text-emerald-700"}>{movement.quantityDelta>0?"+":""}{Number(movement.quantityDelta.toFixed(4))} {movement.unit}</p><p className="text-xs text-slate-500">{movement.quantityBefore} → {movement.quantityAfter} {movement.unit}</p></div></article>)}</div>}
    </section>
  </div></main>;
}
