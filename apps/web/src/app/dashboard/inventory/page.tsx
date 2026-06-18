'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function InventoryPage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [products, setProducts] = useState<Array<{ name: string; sku: string; reorderLevel: number; totalStock: number; needsReorder: boolean }>>([]);
  const [expiryAlerts, setExpiryAlerts] = useState<Array<{ productName: string; batchNumber: string; daysUntilExpiry: number; alertLevel: string }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/inventory/dashboard', {}, token),
      api<Array<{ name: string; sku: string; reorderLevel: number; totalStock: number; needsReorder: boolean }>>('/inventory/stock-levels', {}, token),
      api<Array<{ productName: string; batchNumber: string; daysUntilExpiry: number; alertLevel: string }>>('/inventory/expiry-alerts?days=90', {}, token),
    ]).then(([s, p, e]) => {
      setStats(s);
      setProducts(p);
      setExpiryAlerts(e);
    });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Inventory & Stock" description="Expiry tracking, FEFO, controlled substances, auto-reorder" />

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Products" value={stats.productCount} accent="teal" />
          <StatCard label="Low Stock" value={stats.lowStock} accent="amber" />
          <StatCard label="Expiring Soon" value={stats.expiringSoon} accent="red" />
          <StatCard label="Dead Stock" value={stats.deadStock} accent="amber" />
        </div>
      )}

      <h2 className="font-semibold mb-3">Stock Levels</h2>
      <DataTable
        columns={['Product', 'SKU', 'Stock', 'Reorder Level', 'Status']}
        rows={products.map((p) => [
          p.name,
          p.sku,
          p.totalStock,
          p.reorderLevel,
          p.needsReorder ? '⚠ Reorder' : '✓ OK',
        ])}
      />

      <h2 className="font-semibold mb-3 mt-8">Expiry Alerts (90 days)</h2>
      <DataTable
        columns={['Product', 'Batch', 'Days Left', 'Alert']}
        rows={expiryAlerts.map((e) => [e.productName, e.batchNumber, e.daysUntilExpiry, e.alertLevel])}
      />
    </DashboardShell>
  );
}
