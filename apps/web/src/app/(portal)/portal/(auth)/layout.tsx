export default function PortalAuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-50 p-6">
      <div className="text-xl font-bold text-slate-900">
        LeaseKo <span className="text-slate-400">Tenant Portal</span>
      </div>
      {children}
    </div>
  );
}
