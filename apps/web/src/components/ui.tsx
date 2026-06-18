'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  LogOut,
  Pill,
  Menu,
  X,
} from 'lucide-react';
import { modules } from '@/lib/modules';
import clsx from 'clsx';

const icons: Record<string, string> = {
  inventory: '💊',
  dispensing: '🧾',
  patients: '👤',
  procurement: '📦',
  finance: '💰',
  compliance: '🛡️',
  analytics: '📊',
  staff: '👥',
};

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<{ fullName: string; role: string } | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem('pms_user');
    const token = localStorage.getItem('pms_token');
    if (!token) {
      router.push('/login');
      return;
    }
    if (stored) setUser(JSON.parse(stored));
  }, [router]);

  const logout = () => {
    localStorage.removeItem('pms_token');
    localStorage.removeItem('pms_user');
    router.push('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 w-72 bg-slate-900 text-white transform transition-transform lg:translate-x-0 lg:static',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center">
              <Pill className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm">Pharmacy PMS</h1>
              <p className="text-xs text-slate-400">8 modules · 60+ features</p>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-180px)]">
          <Link
            href="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className={clsx(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
              pathname === '/dashboard'
                ? 'bg-teal-600 text-white'
                : 'text-slate-300 hover:bg-slate-800',
            )}
          >
            <LayoutDashboard className="w-4 h-4" />
            Overview
          </Link>

          {modules.map((mod) => (
            <Link
              key={mod.id}
              href={mod.href}
              onClick={() => setSidebarOpen(false)}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                pathname.startsWith(mod.href)
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-300 hover:bg-slate-800',
              )}
            >
              <span>{icons[mod.id]}</span>
              <span className="truncate">{mod.name}</span>
            </Link>
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-slate-700">
          {user && (
            <div className="mb-3 px-2">
              <p className="text-sm font-medium truncate">{user.fullName}</p>
              <p className="text-xs text-slate-400 capitalize">{user.role.toLowerCase()}</p>
            </div>
          )}
          <button
            onClick={logout}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 rounded-lg"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-4 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-lg hover:bg-slate-100">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-semibold">Pharmacy PMS</span>
        </header>
        <main className="flex-1 p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  accent = 'teal',
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  const colors: Record<string, string> = {
    teal: 'border-teal-200 bg-teal-50',
    blue: 'border-blue-200 bg-blue-50',
    amber: 'border-amber-200 bg-amber-50',
    red: 'border-red-200 bg-red-50',
    emerald: 'border-emerald-200 bg-emerald-50',
  };

  return (
    <div className={clsx('rounded-xl border p-5', colors[accent] || colors.teal)}>
      <p className="text-sm text-slate-600 mb-1">{label}</p>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      {description && <p className="text-slate-600 mt-1">{description}</p>}
    </div>
  );
}

export function DataTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: (string | number)[][];
}) {
  if (!rows.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        No data available
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {columns.map((col) => (
                <th key={col} className="text-left px-4 py-3 font-semibold text-slate-700">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                {row.map((cell, j) => (
                  <td key={j} className="px-4 py-3 text-slate-700">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-4 border-teal-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

export function useAuthToken() {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    setToken(localStorage.getItem('pms_token'));
  }, []);
  return token;
}
