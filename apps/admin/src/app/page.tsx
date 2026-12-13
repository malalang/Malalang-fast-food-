import { FirebaseStatus } from "./firebase-status";

const sections = [
  { title: "Products & pricing", description: "Manage portion sizes, selling prices and estimated costs.", status: "Planned" },
  { title: "Stock management", description: "Track potatoes, sauces, oil and packaging quantities.", status: "Planned" },
  { title: "Expenses", description: "Review operating expenses and supplier purchases.", status: "Planned" },
  { title: "Reports & analytics", description: "Review daily, weekly and monthly business performance.", status: "Planned" },
  { title: "Users & permissions", description: "Control access for staff and business administrators.", status: "Planned" },
  { title: "Activity history", description: "Keep an audit trail of important business changes.", status: "Planned" },
];

export default function AdminPage() {
  return (
    <main className="min-h-screen px-5 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-600">Malalang Fast Food</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black tracking-tight">Administration</h1>
            <p className="mt-2 text-sm text-slate-500">Manage the business workspace and its configuration.</p>
          </div>
          <FirebaseStatus />
          <a href="http://localhost:3000" className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700">Open business dashboard ↗</a>
        </div>
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map((section) => (
            <article key={section.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold">{section.title}</h2>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">{section.status}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-500">{section.description}</p>
            </article>
          ))}
        </section>
        <p className="mt-8 rounded-xl border border-orange-100 bg-orange-50 p-4 text-sm leading-6 text-orange-900">
          This is an initial admin shell. Authentication, role permissions and shared database access must be implemented before using it to manage live business data.
        </p>
      </div>
    </main>
  );
}
