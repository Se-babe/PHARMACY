'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DashboardShell, StatCard, PageHeader, LoadingState, useAuthToken } from '@/components/ui';
import { modules } from '@/lib/modules';
import { api } from '@/lib/api';

type DashboardData = {
  modules: Record<string, Record<string, number>>;
};

export default function DashboardPage() {
  const token = useAuthToken();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    api<DashboardData>('/dashboard', {}, token)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader
        title="System Overview"
        description="Real-time status across all 8 integrated modules"
      />

      {error && <div className="mb-4 p-4 bg-red-50 text-red-700 rounded-xl">{error}</div>}

      {!data ? (
        <LoadingState />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard label="Products" value={data.modules.inventory?.productCount ?? 0} accent="teal" />
            <StatCard label="Dispensed Today" value={data.modules.dispensing?.dispensedToday ?? 0} accent="blue" />
            <StatCard label="Patients" value={data.modules.patients?.total ?? 0} accent="teal" />
            <StatCard
              label="Today's Revenue"
              value={`UGX ${(data.modules.finance?.todayRevenue ?? 0).toLocaleString()}`}
              accent="emerald"
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard label="Low Stock Items" value={data.modules.inventory?.lowStock ?? 0} accent="amber" sub="Auto-reorder triggered" />
            <StatCard label="Expiring (30d)" value={data.modules.inventory?.expiringSoon ?? 0} accent="red" />
            <StatCard label="Pending Claims" value={data.modules.finance?.pendingClaims ?? 0} accent="amber" />
            <StatCard label="Active Recalls" value={data.modules.compliance?.activeRecalls ?? 0} accent="red" />
          </div>

          <h2 className="text-lg font-semibold mb-4">Core Modules</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {modules.map((mod) => (
              <Link
                key={mod.id}
                href={mod.href}
                className="group rounded-xl border border-slate-200 bg-white p-5 hover:border-teal-300 hover:shadow-md transition-all"
              >
                <div className={`w-10 h-10 rounded-lg ${mod.color} mb-3 opacity-90 group-hover:opacity-100`} />
                <h3 className="font-semibold text-slate-900 mb-1">{mod.name}</h3>
                <p className="text-xs text-slate-500 line-clamp-2">{mod.description}</p>
                <p className="text-xs text-teal-600 mt-2 font-medium">{mod.features} features →</p>
              </Link>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="font-semibold mb-3">Module Interactions</h2>
            <div className="text-sm text-slate-600 space-y-2">
              <p>→ <strong>Dispense</strong> deducts stock, updates patient history, logs compliance, posts to finance</p>
              <p>→ <strong>Low stock</strong> auto-drafts PO in procurement, creates payable in finance</p>
              <p>→ <strong>GRN receipt</strong> updates inventory, triggers three-way invoice match</p>
              <p>→ <strong>Near expiry</strong> flagged in compliance, shown in analytics, discount strategy in finance</p>
            </div>
          </div>
        </>
      )}
    </DashboardShell>
  );
}
