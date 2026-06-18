'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function ProcurementPage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [suppliers, setSuppliers] = useState<Array<{ name: string; performanceScore: number; leadTimeDays: number; isPreferred: boolean }>>([]);
  const [pos, setPos] = useState<Array<{ poNumber: string; status: string; totalValue: number; supplier: { name: string } }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/procurement/dashboard', {}, token),
      api<Array<{ name: string; performanceScore: number; leadTimeDays: number; isPreferred: boolean }>>('/procurement/suppliers', {}, token),
      api<Array<{ poNumber: string; status: string; totalValue: number; supplier: { name: string } }>>('/procurement/purchase-orders', {}, token),
    ]).then(([s, sup, p]) => { setStats(s); setSuppliers(sup); setPos(p); });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Procurement" description="PO workflow, GRN, three-way invoice match, supplier scoring" />
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <StatCard label="Suppliers" value={stats.suppliers} accent="teal" />
          <StatCard label="Draft POs" value={stats.draftPOs} accent="amber" />
          <StatCard label="Pending Approval" value={stats.pendingPOs} accent="red" />
        </div>
      )}
      <h2 className="font-semibold mb-3">Suppliers</h2>
      <DataTable columns={['Name', 'Score', 'Lead Time', 'Preferred']} rows={suppliers.map((s) => [s.name, s.performanceScore, `${s.leadTimeDays}d`, s.isPreferred ? 'Yes' : 'No'])} />
      <h2 className="font-semibold mb-3 mt-8">Purchase Orders</h2>
      <DataTable columns={['PO #', 'Supplier', 'Status', 'Value (UGX)']} rows={pos.map((p) => [p.poNumber, p.supplier.name, p.status, Number(p.totalValue).toLocaleString()])} />
    </DashboardShell>
  );
}
