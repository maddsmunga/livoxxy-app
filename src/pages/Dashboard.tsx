import { useState, useEffect } from 'react';
import { Building2, Users, CalendarCheck, FileText, AlertCircle, TrendingUp, Wallet } from 'lucide-react';
import { Card, Spinner, formatKES, PageHeader, Badge } from '@/components/ui';
import { fetchClients, fetchWorkers, fetchInvoices, fetchAdvances, fetchAttendance } from '@/lib/db';
import type { Client, Worker, Invoice, Advance } from '@/types';

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<Client[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [todayAttendance, setTodayAttendance] = useState(0);

  useEffect(() => {
    (async () => {
      const [c, w, i, a] = await Promise.all([
        fetchClients(), fetchWorkers(), fetchInvoices(), fetchAdvances(),
      ]);
      setClients(c.data ?? []);
      setWorkers(w.data ?? []);
      setInvoices(i.data ?? []);
      setAdvances(a.data ?? []);

      const today = new Date().toISOString().slice(0, 10);
      const att = await fetchAttendance(today, today);
      setTodayAttendance(att.data?.length ?? 0);
      setLoading(false);
    })();
  }, []);

  if (loading) return <Spinner />;

  const activeWorkers = workers.filter((w) => w.is_active).length;
  const overdueInvoices = invoices.filter((i) => i.status === 'overdue');
  const overdueTotal = overdueInvoices.reduce((s, i) => s + i.outstanding_balance, 0);
  const pendingAdvances = advances.filter((a) => a.admin_status === 'pending' || a.client_status === 'pending').length;
  const totalOutstandingInvoices = invoices.reduce((s, i) => s + i.outstanding_balance, 0);

  const stats = [
    { label: 'Active Clients', value: clients.filter((c) => c.is_active).length, icon: <Building2 size={20} />, color: 'text-blue-600 bg-blue-50' },
    { label: 'Active Workers', value: activeWorkers, icon: <Users size={20} />, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Today\'s Attendance', value: todayAttendance, icon: <CalendarCheck size={20} />, color: 'text-amber-600 bg-amber-50' },
    { label: 'Pending Advances', value: pendingAdvances, icon: <Wallet size={20} />, color: 'text-orange-600 bg-orange-50' },
  ];

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Overview of Livoxxy operations" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">{s.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{s.value}</p>
              </div>
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${s.color}`}>{s.icon}</div>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-slate-400" />
            <h3 className="font-semibold text-slate-900">Invoice Summary</h3>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Total Outstanding</span>
              <span className="font-semibold text-slate-900">{formatKES(totalOutstandingInvoices)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Overdue Invoices</span>
              <span className="font-semibold text-red-600">{formatKES(overdueTotal)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Total Invoices</span>
              <span className="font-semibold text-slate-900">{invoices.length}</span>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <AlertCircle size={18} className="text-slate-400" />
            <h3 className="font-semibold text-slate-900">Items Needing Attention</h3>
          </div>
          <div className="space-y-3">
            {overdueInvoices.length > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-500">Overdue invoices</span>
                <Badge color="red">{overdueInvoices.length}</Badge>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Advances awaiting approval</span>
              <Badge color="amber">{pendingAdvances}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-500">Inactive workers</span>
              <Badge color="slate">{workers.filter((w) => !w.is_active).length}</Badge>
            </div>
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <div className="mb-4 flex items-center gap-2">
          <FileText size={18} className="text-slate-400" />
          <h3 className="font-semibold text-slate-900">Recent Overdue Invoices</h3>
        </div>
        {overdueInvoices.length === 0 ? (
          <p className="text-sm text-slate-400">No overdue invoices. Everything looks good.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="pb-2 font-medium">Invoice #</th>
                  <th className="pb-2 font-medium">Client</th>
                  <th className="pb-2 font-medium">Outstanding</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {overdueInvoices.slice(0, 5).map((inv) => (
                  <tr key={inv.id} className="border-b border-slate-100">
                    <td className="py-2 font-medium text-slate-900">{inv.invoice_number}</td>
                    <td className="py-2 text-slate-600">{inv.client?.name ?? '—'}</td>
                    <td className="py-2 font-medium text-red-600">{formatKES(inv.outstanding_balance)}</td>
                    <td className="py-2"><Badge color="red">Overdue</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
