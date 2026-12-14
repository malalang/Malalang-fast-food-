"use client";

import { signOutUser, watchAuth, type AuthSession } from "@fast-food/firebase";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type NavigationItem = {
  label: string;
  href?: string;
  icon: string;
  description?: string;
  children?: { label: string; href: string }[];
};

const groups: { title: string; items: NavigationItem[] }[] = [
  {
    title: "WORKSPACE",
    items: [
      { label: "Overview", href: "/", icon: "▦", description: "Live sales overview" },
      {
        label: "Products",
        href: "/products",
        icon: "◈",
        description: "Menu catalogue",
        children: [
          { label: "All products", href: "/products" },
          { label: "Add product", href: "/products/new" },
        ],
      },
      { label: "Prices & margins", href: "/pricing", icon: "R", description: "Selling prices and costs" },
      { label: "Financial calculator", href: "/calculator", icon: "▧", description: "Ingredient costs and profit projections" },
    ],
  },
  {
    title: "OPERATIONS",
    items: [
      { label: "Stock & inventory", href: "/stock", icon: "▤", description: "Ingredient and packaging stock" },
      { label: "Expenses", href: "/expenses", icon: "↗", description: "Purchases and operating costs" },
    ],
  },
  {
    title: "INSIGHTS",
    items: [
      { label: "Reports & analytics", href: "/reports", icon: "▥", description: "Business performance reports" },
    ],
  },
  {
    title: "ADMINISTRATION",
    items: [
      { label: "Team & permissions", href: "/team", icon: "♙", description: "Staff accounts and access roles" },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({
  pathname,
  session,
  onNavigate,
}: {
  pathname: string;
  session: AuthSession;
  onNavigate?: () => void;
}) {
  return <>
    <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500 text-lg font-black text-white">M</div>
      <div className="min-w-0"><p className="truncate text-sm font-black tracking-wide text-white">MALALANG</p><p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Fast Food · Admin</p></div>
    </div>
    <div className="border-b border-white/10 px-5 py-4">
      <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace access</span><span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[10px] font-bold text-emerald-300">ADMIN</span></div>
      <p className="mt-2 truncate text-xs text-slate-300">{session.user.email ?? "Administrator account"}</p>
    </div>
    <nav aria-label="Administrator navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {groups.map((group) => <section key={group.title}>
        <h2 className="px-3 text-[10px] font-bold tracking-[0.18em] text-slate-500">{group.title}</h2>
        <div className="mt-2 space-y-1">
          {group.items.map((item) => {
            const active = item.href ? isActive(pathname, item.href) : false;
            return <div key={item.label}>
              {item.href ? <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={active ? "flex items-center gap-3 rounded-xl bg-orange-500 px-3 py-2.5 text-sm font-bold text-white shadow-lg shadow-orange-950/20" : "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-white/5 hover:text-white"}>
                <span aria-hidden="true" className="grid h-6 w-6 place-items-center text-base">{item.icon}</span><span className="min-w-0 flex-1">{item.label}</span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </Link> : <div aria-disabled="true" title="This module is not available yet" className="flex cursor-not-allowed items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500">
                <span aria-hidden="true" className="grid h-6 w-6 place-items-center text-base">{item.icon}</span><span className="min-w-0 flex-1">{item.label}</span><span className="rounded-md bg-white/5 px-1.5 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-500">Soon</span>
              </div>}
              {item.children && <div className="ml-9 mt-1 space-y-1 border-l border-white/10 pl-3">{item.children.map((child) => {
                const childActive = pathname === child.href;
                return <Link key={child.href} href={child.href} onClick={onNavigate} aria-current={childActive ? "page" : undefined} className={childActive ? "block rounded-lg px-2.5 py-2 text-xs font-bold text-orange-300" : "block rounded-lg px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:text-white"}>{child.label}</Link>;
              })}</div>}
            </div>;
          })}
        </div>
      </section>)}
    </nav>
    <div className="border-t border-white/10 p-3">
      <div className="rounded-xl bg-white/5 p-3"><p className="text-xs font-semibold text-slate-300">Need help?</p><p className="mt-1 text-[11px] leading-5 text-slate-500">Use the navigation to manage products, ingredient costs, stock, expenses, reports and team access.</p></div>
      <button type="button" onClick={() => void signOutUser()} className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-slate-300 transition hover:bg-red-400/10 hover:text-red-300"><span aria-hidden="true">↪</span> Sign out</button>
    </div>
  </>;
}

export function AdminFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => watchAuth((next, loading) => {
    setSession(next);
    setAuthLoading(loading);
  }), []);

  useEffect(() => setMobileOpen(false), [pathname]);

  if (authLoading || !session || session.role !== "admin") return <>{children}</>;

  return <div className="min-h-screen bg-slate-50 md:flex">
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#111827] md:flex">
      <SidebarContent pathname={pathname} session={session} />
    </aside>
    <div className="min-w-0 flex-1">
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-orange-500 font-black text-white">M</span><span className="text-sm font-black">Malalang Admin</span></div>
        <button type="button" aria-expanded={mobileOpen} aria-controls="admin-mobile-navigation" onClick={() => setMobileOpen((open) => !open)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold">{mobileOpen ? "Close" : "Menu"}</button>
      </div>
      {mobileOpen && <div id="admin-mobile-navigation" className="fixed inset-0 top-[57px] z-40 bg-[#111827] md:hidden"><div className="flex h-full flex-col"><SidebarContent pathname={pathname} session={session} onNavigate={() => setMobileOpen(false)} /></div></div>}
      {children}
    </div>
  </div>;
}
