export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">DASHBOARD</p>
        <h1 className="mt-2 text-3xl">Good morning.</h1>
        <p className="mt-2 text-sm text-stone">
          Phase 5 adds KPIs, pickups, utilisation, compliance alerts, and the live feed.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["Today's revenue", "Active bookings", "Today's pickups", "Pending inquiries"].map(
          (label) => (
            <div key={label} className="rounded-sm border border-fog bg-white p-4">
              <p className="text-xs font-medium text-stone">{label}</p>
              <p className="price-mono mt-2 text-2xl text-ink">—</p>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
