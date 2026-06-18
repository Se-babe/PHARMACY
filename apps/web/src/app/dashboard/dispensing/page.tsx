'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function DispensingPage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [recent, setRecent] = useState<Array<{ product: { name: string }; quantityDispensed: number; pharmacist: { fullName: string }; dispensedAt: string }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/dispensing/dashboard', {}, token),
      api<Array<{ product: { name: string }; quantityDispensed: number; pharmacist: { fullName: string }; dispensedAt: string }>>('/dispensing/recent', {}, token),
    ]).then(([s, r]) => {
      setStats(s);
      setRecent(r);
    });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Dispensing & POS" description="Drug interactions, dosage validation, counselling, insurance claims" />

      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <StatCard label="Dispensed Today" value={stats.dispensedToday} accent="blue" />
          <StatCard label="Sales Today" value={stats.salesToday} accent="emerald" />
          <StatCard label="Pending Rx" value={stats.pendingPrescriptions} accent="amber" />
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 mb-8">
        <h2 className="font-semibold mb-3">POS Payment Methods</h2>
        <div className="flex flex-wrap gap-2">
          {['Cash', 'Card', 'MTN MoMo', 'Airtel Money', 'Insurance', 'Credit Account'].map((m) => (
            <span key={m} className="px-3 py-1.5 rounded-full bg-slate-100 text-sm text-slate-700">{m}</span>
          ))}
        </div>
      </div>

      <h2 className="font-semibold mb-3">Recent Dispenses</h2>
      <DataTable
        columns={['Product', 'Qty', 'Pharmacist', 'Time']}
        rows={recent.map((d) => [
          d.product.name,
          d.quantityDispensed,
          d.pharmacist.fullName,
          new Date(d.dispensedAt).toLocaleString(),
        ])}
      />
    </DashboardShell>
  );
}
