import { UserButton } from "@clerk/nextjs";
import { NavLink } from "@/components/nav-link";

export default function PortalAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-slate-100">
      {/* Sidebar — renter navigation (no organization switcher) */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col p-4 shrink-0">
        <div className="mb-8">
          <span className="text-xl font-bold">LeaseKo</span>
          <span className="ml-2 rounded bg-slate-700 px-1.5 py-0.5 text-xs text-slate-300">
            Tenant
          </span>
        </div>
        <nav className="flex flex-col gap-1 text-sm text-slate-400">
          <NavLink href="/portal">Dashboard</NavLink>
          <NavLink href="/portal/lease">Lease</NavLink>
          <NavLink href="/portal/invoices">Invoices</NavLink>
          <NavLink href="/portal/payments">Payments</NavLink>
          <NavLink href="/portal/maintenance">Maintenance</NavLink>
          <NavLink href="/portal/documents">Documents</NavLink>
        </nav>
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center px-6 shrink-0">
          <div className="ml-auto flex items-center gap-4 text-sm text-slate-500">
            <UserButton afterSignOutUrl="/portal/login" />
          </div>
        </header>
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>
    </div>
  );
}
