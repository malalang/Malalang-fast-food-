"use client";

import {
  createExpense, createStockItem, deleteExpense, deleteStockItem, setTeamMemberRole,
  updateStockItem, watchAuth, watchExpenses, watchSales, watchStock, watchTeam,
  type AuthSession, type ExpenseRecord, type SaleRecord, type StockInput, type StockItem, type TeamMember,
} from "@fast-food/firebase";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const money = (cents: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(cents / 100);
const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-orange-500";
const buttonClass = "rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50";

function useAdminSession() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => watchAuth((next, pending) => { setSession(next); setLoading(pending); }), []);
  return { session, loading };
}

function Page({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-8"><div className="mx-auto max-w-6xl">
    <Link href="/" className="text-sm font-semibold text-orange-700">← Administration</Link>
    <header className="mt-5"><p className="text-xs font-bold uppercase tracking-[.2em] text-orange-600">Malalang Fast Food · Admin</p><h1 className="mt-2 text-3xl font-black">{title}</h1><p className="mt-2 text-sm text-slate-500">{description}</p></header>
    {children}
  </div></main>;
}

function Access({ session, loading }: { session: AuthSession | null; loading: boolean }) {
  if (loading) return <p className="mt-8 rounded-xl bg-white p-6 text-sm text-slate-500">Checking administrator access…</p>;
  if (!session || session.role !== "admin") return <p className="mt-8 rounded-xl border border-red-200 bg-white p-6 text-sm text-red-700">Administrator access is required. <Link href="/" className="font-bold underline">Return to sign in</Link>.</p>;
  return null;
}

function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-black">{value}</p>{note && <p className="mt-1 text-xs text-slate-400">{note}</p>}</article>;
}

const emptyStock: StockInput = { name: "", category: "Ingredients", quantity: 0, unit: "kg", reorderLevel: 2, unitCostCents: 0 };

export function StockScreen() {
  const { session, loading: authLoading } = useAdminSession();
  const [items, setItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<StockInput>(emptyStock);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (session?.role !== "admin") { setLoading(false); return; }
    return watchStock((nextItems) => { setItems(nextItems); setLoading(false); }, (e) => { setError(e.message); setLoading(false); });
  }, [session]);
  const low = items.filter((item) => item.quantity <= item.reorderLevel);
  async function save(event: React.FormEvent) {
    event.preventDefault(); if (!session) return; setSaving(true); setError("");
    try {
      if (editing) await updateStockItem(editing, form, session.user.uid);
      else await createStockItem(form, session.user.uid);
      setForm(emptyStock); setEditing(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save stock item."); }
    finally { setSaving(false); }
  }
  function edit(item: StockItem) { setEditing(item.id); setForm({ name: item.name, category: item.category, quantity: item.quantity, unit: item.unit, reorderLevel: item.reorderLevel, unitCostCents: item.unitCostCents }); }
  return <Page title="Stock & inventory" description="Track ingredients, packaging and stock levels. Low-stock items are flagged automatically.">
    <Access session={session} loading={authLoading}/>
    {session?.role === "admin" && <>
      <section className="mt-7 grid gap-4 sm:grid-cols-3"><Metric label="Stock items" value={String(items.length)}/><Metric label="Need restocking" value={String(low.length)} note="At or below reorder level"/><Metric label="Estimated stock value" value={money(items.reduce((sum, i) => sum + Math.round(i.quantity * i.unitCostCents), 0))}/></section>
      <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b px-5 py-4"><h2 className="font-bold">Inventory list</h2><p className="mt-1 text-xs text-slate-500">Quantities and unit costs are stored in Firestore.</p></div>{error && <p role="alert" className="px-5 py-3 text-sm text-red-600">{error}</p>}{loading ? <p className="p-8 text-sm text-slate-500">Loading stock…</p> : items.length === 0 ? <p className="p-8 text-sm text-slate-500">No stock items yet. Add your first ingredient or packaging item.</p> : <div className="divide-y">{items.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{item.name}</p>{item.quantity <= item.reorderLevel && <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">LOW STOCK</span>}</div><p className="mt-1 text-xs text-slate-500">{item.category} · Reorder at {item.reorderLevel} {item.unit} · {money(item.unitCostCents)}/{item.unit}</p></div><div className="flex items-center gap-3"><p className="text-right font-black">{item.quantity} <span className="text-xs font-medium text-slate-500">{item.unit}</span></p><button onClick={() => edit(item)} className="rounded-lg border px-3 py-2 text-xs font-bold">Edit</button><button onClick={async () => { if (confirm(`Delete ${item.name} from inventory?`)) try { await deleteStockItem(item.id); } catch(e) { setError(e instanceof Error ? e.message : "Delete failed."); } }} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600">Delete</button></div></div>)}</div>}</div>
        <form onSubmit={save} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between"><h2 className="font-bold">{editing ? "Update stock item" : "Add stock item"}</h2>{editing && <button type="button" onClick={() => {setEditing(null);setForm(emptyStock)}} className="text-xs font-semibold text-slate-500">Cancel</button>}</div>
          <label className="block text-sm font-semibold">Item name<input required className={inputClass} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Potatoes"/></label>
          <label className="block text-sm font-semibold">Category<select className={inputClass} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>Ingredients</option><option>Oils & sauces</option><option>Packaging</option><option>Drinks</option><option>Other</option></select></label>
          <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Quantity<input required type="number" min="0" step="0.01" className={inputClass} value={form.quantity} onChange={e=>setForm({...form,quantity:Number(e.target.value)})}/></label><label className="text-sm font-semibold">Unit<input required className={inputClass} value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})} placeholder="kg, L, pack"/></label></div>
          <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Reorder level<input type="number" min="0" step="0.01" className={inputClass} value={form.reorderLevel} onChange={e=>setForm({...form,reorderLevel:Number(e.target.value)})}/></label><label className="text-sm font-semibold">Unit cost (R)<input type="number" min="0" step="0.01" className={inputClass} value={(form.unitCostCents/100).toFixed(2)} onChange={e=>setForm({...form,unitCostCents:Math.round(Number(e.target.value)*100)})}/></label></div>
          <button disabled={saving} className={buttonClass+" w-full"}>{saving ? "Saving…" : editing ? "Save changes" : "Add inventory item"}</button>
        </form>
      </section>
    </>}
  </Page>;
}

export function ExpensesScreen() {
  const { session, loading: authLoading } = useAdminSession();
  const [items, setItems] = useState<ExpenseRecord[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Stock purchase");
  const [amount, setAmount] = useState("0");
  const [date, setDate] = useState(new Date().toISOString().slice(0,10));
  useEffect(() => { if (session?.role !== "admin") return; return watchExpenses(setItems, e=>setError(e.message)); }, [session]);
  const total = items.reduce((sum, item)=>sum+item.amountCents,0);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!session) return; setSaving(true); setError("");
    try { const [y,m,d]=date.split("-").map(Number); await createExpense({description,category,amountCents:Math.round(Number(amount)*100),createdAt:new Date(y,m-1,d).toISOString()},session.user.uid); setDescription("");setAmount("0"); }
    catch(e){setError(e instanceof Error?e.message:"Could not save expense.");} finally{setSaving(false);}
  }
  return <Page title="Expenses" description="Record supplier purchases and operating costs to understand your net business performance."><Access session={session} loading={authLoading}/>{session?.role==="admin"&&<>
    <section className="mt-7 grid gap-4 sm:grid-cols-3"><Metric label="Recorded expenses" value={String(items.length)}/><Metric label="Total expenses" value={money(total)}/><Metric label="Latest expense" value={items[0]?money(items[0].amountCents):"—"} note={items[0]?.description??"No expenses yet"}/></section>
    <section className="mt-6 grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      <form onSubmit={submit} className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">Record an expense</h2><label className="block text-sm font-semibold">Description<input required className={inputClass} value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. 10 kg potatoes"/></label><label className="block text-sm font-semibold">Category<select className={inputClass} value={category} onChange={e=>setCategory(e.target.value)}><option>Stock purchase</option><option>Utilities</option><option>Transport</option><option>Rent</option><option>Equipment</option><option>Packaging</option><option>Repairs</option><option>Other</option></select></label><label className="block text-sm font-semibold">Amount (R)<input required type="number" min="0.01" step="0.01" className={inputClass} value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="block text-sm font-semibold">Expense date<input required type="date" className={inputClass} value={date} onChange={e=>setDate(e.target.value)}/></label><button disabled={saving} className={buttonClass+" w-full"}>{saving?"Saving…":"Save expense"}</button>{error&&<p role="alert" className="text-sm text-red-600">{error}</p>}</form>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b px-5 py-4"><h2 className="font-bold">Expense history</h2><p className="mt-1 text-xs text-slate-500">All expenses recorded by administrators.</p></div>{items.length===0?<p className="p-8 text-sm text-slate-500">No expenses recorded yet.</p>:<div className="divide-y">{items.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-semibold">{item.description}</p><p className="mt-1 text-xs text-slate-500">{item.category} · {new Intl.DateTimeFormat("en-ZA",{dateStyle:"medium"}).format(new Date(item.createdAt))}</p></div><div className="flex items-center gap-3"><strong>{money(item.amountCents)}</strong><button onClick={async()=>{if(confirm("Delete this expense record?"))try{await deleteExpense(item.id)}catch(e){setError(e instanceof Error?e.message:"Delete failed.")}}} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600">Delete</button></div></div>)}</div>}</div>
    </section>
  </>}</Page>;
}

export function ReportsScreen() {
  const { session, loading: authLoading } = useAdminSession();
  const [sales,setSales]=useState<SaleRecord[]>([]);
  const [expenses,setExpenses]=useState<ExpenseRecord[]>([]);
  const [error,setError]=useState("");
  const [period,setPeriod]=useState<"7"|"30"|"all">("7");
  useEffect(()=>{if(session?.role!=="admin")return;const stopSales=watchSales(session.user.uid,"admin",setSales,e=>setError(e.message));const stopExpenses=watchExpenses(setExpenses,e=>setError(e.message));return()=>{stopSales();stopExpenses()};},[session]);
  const cutoff=period==="all"?0:Date.now()-Number(period)*86400000;
  const filteredSales=sales.filter(s=>new Date(s.createdAt).getTime()>=cutoff);
  const filteredExpenses=expenses.filter(e=>new Date(e.createdAt).getTime()>=cutoff);
  const revenue=filteredSales.reduce((s,x)=>s+x.total,0);
  const gross=filteredSales.reduce((s,x)=>s+x.profit,0);
  const expenseTotal=filteredExpenses.reduce((s,x)=>s+x.amountCents/100,0);
  const net=gross-expenseTotal;
  const byDay=useMemo(()=>{const map=new Map<string,{revenue:number;profit:number;count:number}>();for(const sale of filteredSales){const key=new Date(sale.createdAt).toLocaleDateString("en-ZA");const current=map.get(key)??{revenue:0,profit:0,count:0};current.revenue+=sale.total;current.profit+=sale.profit;current.count+=1;map.set(key,current)}return [...map.entries()].reverse()},[filteredSales]);
  return <Page title="Reports & analytics" description="Review sales performance, gross profit and expenses for a selected reporting period."><Access session={session} loading={authLoading}/>{session?.role==="admin"&&<>
    <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Performance summary</h2><p className="text-xs text-slate-500">Calculated from live Firestore sales and expense records.</p></div><select value={period} onChange={e=>setPeriod(e.target.value as typeof period)} className="rounded-xl border bg-white px-3 py-2 text-sm"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All time</option></select></div>
    <section className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Revenue" value={money(Math.round(revenue*100))}/><Metric label="Estimated gross profit" value={money(Math.round(gross*100))}/><Metric label="Expenses" value={money(Math.round(expenseTotal*100))}/><Metric label="Estimated net" value={money(Math.round(net*100))} note="Gross profit less recorded expenses"/></section>
    {error&&<p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b px-5 py-4"><h2 className="font-bold">Daily sales breakdown</h2><p className="mt-1 text-xs text-slate-500">{filteredSales.length} sale transactions in selected period</p></div>{byDay.length===0?<p className="p-8 text-sm text-slate-500">No sales in this reporting period.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3 text-right">Transactions</th><th className="px-5 py-3 text-right">Revenue</th><th className="px-5 py-3 text-right">Gross profit</th></tr></thead><tbody className="divide-y">{byDay.map(([day,value])=><tr key={day}><td className="px-5 py-3 font-semibold">{day}</td><td className="px-5 py-3 text-right">{value.count}</td><td className="px-5 py-3 text-right">{money(Math.round(value.revenue*100))}</td><td className="px-5 py-3 text-right font-semibold text-emerald-700">{money(Math.round(value.profit*100))}</td></tr>)}</tbody></table></div>}</section>
    <p className="mt-4 text-xs leading-5 text-slate-500">Net is an estimate: recorded expenses are deducted from estimated gross profit. Unrecorded wages, rent, transport, tax and other costs are not included. Sales and expenses are grouped by their recorded dates.</p>
  </>}</Page>;
}

export function TeamScreen() {
  const { session, loading: authLoading } = useAdminSession();
  const [members,setMembers]=useState<TeamMember[]>([]);
  const [error,setError]=useState("");
  const [saving,setSaving]=useState("");
  useEffect(()=>{if(session?.role!=="admin")return;return watchTeam(setMembers,e=>setError(e.message));},[session]);
  async function changeRole(member:TeamMember,role:TeamMember["role"]){if(member.id===session?.user.uid&&role!=="admin"){setError("You cannot remove your own administrator access.");return}setSaving(member.id);setError("");try{await setTeamMemberRole(member.id,role)}catch(e){setError(e instanceof Error?e.message:"Could not update role.")}finally{setSaving("")}}
  return <Page title="Team & permissions" description="Review authorised accounts and control administrator or staff roles."><Access session={session} loading={authLoading}/>{session?.role==="admin"&&<>
    <section className="mt-7 grid gap-4 sm:grid-cols-3"><Metric label="Team accounts" value={String(members.length)}/><Metric label="Administrators" value={String(members.filter(m=>m.role==="admin").length)}/><Metric label="Staff accounts" value={String(members.filter(m=>m.role==="staff").length)}/></section>
    {error&&<p role="alert" className="mt-5 rounded-xl border border-red-200 bg-white p-4 text-sm text-red-700">{error}</p>}
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b px-5 py-4"><h2 className="font-bold">Authorised users</h2><p className="mt-1 text-xs text-slate-500">Role changes apply to the Firestore user profile. Authentication accounts must be created separately.</p></div>{members.length===0?<p className="p-8 text-sm text-slate-500">No user profiles found.</p>:<div className="divide-y">{members.map(member=><div key={member.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><div className="min-w-0"><p className="truncate font-semibold">{member.displayName||member.email||"Team member"}</p><p className="mt-1 truncate text-xs text-slate-500">{member.email||`UID: ${member.id}`}</p></div><div className="flex items-center gap-3"><span className={member.role==="admin"?"rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-orange-800":"rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700"}>{member.role}</span><select aria-label={`Role for ${member.email||member.id}`} disabled={saving===member.id||member.id===session.user.uid} value={member.role} onChange={e=>void changeRole(member,e.target.value as TeamMember["role"])} className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold disabled:opacity-50"><option value="staff">Staff</option><option value="admin">Admin</option></select></div></div>)}</div>}</section>
    <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5"><h3 className="font-bold text-blue-950">Adding a new team member</h3><p className="mt-2 text-sm leading-6 text-blue-900">For security, this browser app does not create Firebase Authentication accounts. First create the account in Firebase Console → Authentication → Users, then create a Firestore users document using the exact Authentication UID and assign the staff role. The account will appear here after its profile is created.</p><a className="mt-3 inline-block text-sm font-bold text-blue-800 underline" href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Open Firebase Console ↗</a></div>
  </>}</Page>;
}
