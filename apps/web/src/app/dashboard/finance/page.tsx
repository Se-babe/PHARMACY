'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function FinancePage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [revenue, setRevenue] = useState<{ total: number; byMethod: Record<string, number> } | null>(null);
  const [claims, setClaims] = useState<Array<{ insurerName: string; amountClaimed: number; status: string }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/finance/dashboard', {}, token),
      api<{ total: number; byMethod: Record<string, number> }>('/finance/daily-revenue', {}, token),
      api<Array<{ insurerName: string; amountClaimed: number; status: string }>>('/finance/insurance-claims', {}, token),
    ]).then(([s, r, c]) => { setStats(s); setRevenue(r); setClaims(c); });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Finance & Billing" description="Mobile money, NHIF claims, till reconciliation, VAT" />
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Today's Revenue" value={`UGX ${stats.todayRevenue?.toLocaleString()}`} accent="emerald" />
          <StatCard label="Transactions" value={stats.transactionsToday} accent="blue" />
          <StatCard label="Pending Claims" value={stats.pendingClaims} accent="amber" />
          <StatCard label="Outstanding Payables" value={stats.outstandingPayables} accent="red" />
        </div>
      )}
      {revenue && (
        <>
          <h2 className="font-semibold mb-3">Revenue by Payment Method</h2>
          <DataTable columns={['Method', 'Amount (UGX)']} rows={Object.entries(revenue.byMethod).map(([m, v]) => [m, v.toLocaleString()])} />
        </>
      )}
      <h2 className="font-semibold mb-3 mt-8">Insurance Claims</h2>
      <DataTable columns={['Insurer', 'Amount', 'Status']} rows={claims.map((c) => [c.insurerName, Number(c.amountClaimed).toLocaleString(), c.status])} />
    </DashboardShell>
  );
}
