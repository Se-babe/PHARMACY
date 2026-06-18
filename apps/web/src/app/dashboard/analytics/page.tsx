'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function AnalyticsPage() {
  const token = useAuthToken();
  const [overview, setOverview] = useState<Record<string, unknown> | null>(null);
  const [topProducts, setTopProducts] = useState<Array<{ product?: { name: string }; quantitySold: number; revenue: number }>>([]);
  const [slowMovers, setSlowMovers] = useState<Array<{ name: string; stock: number }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, unknown>>('/analytics/overview', {}, token),
      api<Array<{ product?: { name: string }; quantitySold: number; revenue: number }>>('/analytics/top-products', {}, token),
      api<Array<{ name: string; stock: number }>>('/analytics/slow-movers', {}, token),
    ]).then(([o, t, s]) => { setOverview(o); setTopProducts(t); setSlowMovers(s); });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Analytics & Reports" description="Fast-movers, slow-movers, prescriber patterns, claim rejection rates" />
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="30-Day Revenue" value={`UGX ${Number(overview.totalRevenue).toLocaleString()}`} accent="emerald" />
          <StatCard label="Dispenses" value={Number(overview.totalDispenses)} accent="blue" />
          <StatCard label="Low Stock" value={Number(overview.lowStockCount)} accent="amber" />
          <StatCard label="Claim Rejection %" value={`${overview.claimRejectionRate}%`} accent="red" />
        </div>
      )}
      <h2 className="font-semibold mb-3">Top Products</h2>
      <DataTable columns={['Product', 'Qty Sold', 'Revenue (UGX)']} rows={topProducts.map((p) => [p.product?.name || '—', p.quantitySold || 0, (p.revenue || 0).toLocaleString()])} />
      <h2 className="font-semibold mb-3 mt-8">Slow Movers (90 days)</h2>
      <DataTable columns={['Product', 'Stock']} rows={slowMovers.map((s) => [s.name, s.stock])} />
    </DashboardShell>
  );
}
