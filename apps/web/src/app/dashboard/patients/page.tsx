'use client';

import { useEffect, useState } from 'react';
import { DashboardShell, StatCard, PageHeader, DataTable, LoadingState, useAuthToken } from '@/components/ui';
import { api } from '@/lib/api';

export default function PatientsPage() {
  const token = useAuthToken();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [patients, setPatients] = useState<Array<{ fullName: string; phoneNumber: string; nhifNumber: string; chronicConditions: string[]; knownAllergies: string[] }>>([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      api<Record<string, number>>('/patients/dashboard', {}, token),
      api<Array<{ fullName: string; phoneNumber: string; nhifNumber: string; chronicConditions: string[]; knownAllergies: string[] }>>('/patients', {}, token),
    ]).then(([s, p]) => {
      setStats(s);
      setPatients(p);
    });
  }, [token]);

  if (!token) return <LoadingState />;

  return (
    <DashboardShell>
      <PageHeader title="Patient Records" description="Allergies, medication history, chronic disease flags, adherence tracking" />

      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-8">
          <StatCard label="Total Patients" value={stats.total} accent="teal" />
          <StatCard label="Chronic Conditions" value={stats.withChronic} accent="amber" />
          <StatCard label="Non-Adherent" value={stats.nonAdherent} accent="red" />
        </div>
      )}

      <DataTable
        columns={['Name', 'Phone', 'NHIF', 'Conditions', 'Allergies']}
        rows={patients.map((p) => [
          p.fullName,
          p.phoneNumber || '—',
          p.nhifNumber || '—',
          p.chronicConditions.join(', ') || '—',
          p.knownAllergies.join(', ') || '—',
        ])}
      />
    </DashboardShell>
  );
}
