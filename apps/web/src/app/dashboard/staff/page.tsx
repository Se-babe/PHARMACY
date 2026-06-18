'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function StaffPage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [staff, setStaff] = useState<Array<{ fullName: string; email: string; role: string; registrationNumber: string; isActive: boolean }>>([]);
  const [expiring, setExpiring] = useState<Array<{ fullName: string; role: string; registrationExpiry: string }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/staff/dashboard', {}, token),
      api<Array<{ fullName: string; email: string; role: string; registrationNumber: string; isActive: boolean }>>('/staff', {}, token),
      api<Array<{ fullName: string; role: string; registrationExpiry: string }>>('/staff/expiring-licences', {}, token),
    ]).then(([s, st, e]) => { setStats(s); setStaff(st); setExpiring(e); });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Staff & HR" description="RBAC, licence tracking, CPD, shift management" />
      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <StatCard label="Total Staff" value={stats.total} accent="teal" />
          <StatCard label="Pharmacists" value={stats.pharmacists} accent="blue" />
          <StatCard label="Expiring Licences" value={stats.expiringLicences} accent="red" />
        </div>
      )}
      <h2 className="font-semibold mb-3">Team</h2>
      <DataTable columns={['Name', 'Email', 'Role', 'Licence', 'Active']} rows={staff.map((s) => [s.fullName, s.email, s.role, s.registrationNumber || '—', s.isActive ? 'Yes' : 'No'])} />
      <h2 className="font-semibold mb-3 mt-8">Licences Expiring Soon</h2>
      <DataTable columns={['Name', 'Role', 'Expiry']} rows={expiring.map((e) => [e.fullName, e.role, e.registrationExpiry ? new Date(e.registrationExpiry).toLocaleDateString() : '—'])} />
    </DashboardShell>
  );
}
