'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function CompliancePage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [register, setRegister] = useState<Array<{ drugName: string; quantityOut: number; runningBalance: number; pharmacist: { fullName: string }; signedAt: string }>>([]);
  const [recalls, setRecalls] = useState<Array<{ productName: string; reason: string; status: string; issuedAt: string }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/compliance/dashboard', {}, token),
      api<Array<{ drugName: string; quantityOut: number; runningBalance: number; pharmacist: { fullName: string }; signedAt: string }>>('/compliance/controlled-register', {}, token),
      api<Array<{ productName: string; reason: string; status: string; issuedAt: string }>>('/compliance/recalls', {}, token),
    ]).then(([s, r, rec]) => { setStats(s); setRegister(r); setRecalls(rec); });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Regulatory & Compliance" description="NDA registers, drug recalls, immutable audit trails" />
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <StatCard label="Active Recalls" value={stats.activeRecalls} accent="red" />
          <StatCard label="Controlled Entries" value={stats.controlledEntries} accent="amber" />
          <StatCard label="Audit Events Today" value={stats.auditToday} accent="teal" />
        </div>
      )}
      <h2 className="font-semibold mb-3">Controlled Drug Register</h2>
      <DataTable columns={['Drug', 'Qty Out', 'Balance', 'Pharmacist', 'Signed']} rows={register.map((r) => [r.drugName, r.quantityOut, r.runningBalance, r.pharmacist.fullName, new Date(r.signedAt).toLocaleDateString()])} />
      <h2 className="font-semibold mb-3 mt-8">Drug Recalls</h2>
      <DataTable columns={['Product', 'Reason', 'Status', 'Issued']} rows={recalls.map((r) => [r.productName, r.reason, r.status, new Date(r.issuedAt).toLocaleDateString()])} />
    </DashboardShell>
  );
}
