import { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, AlertCircle, FileText, Printer } from 'lucide-react';
import { Card, Spinner, PageHeader, EmptyState, formatKES, formatDate, Badge } from '@/components/ui';
import { fetchClients, fetchWorkers, fetchInvoices, fetchWorkerPayments, fetchPayrollRuns, fetchPayrollItems, fetchAdvances, fetchLabourCategories } from '@/lib/db';
import type { Client, Worker, Invoice, WorkerPayment, PayrollRun, PayrollItem, Advance, LabourCategory } from '@/types';

export default function Reports() {
  const [loading, setLoading] = useState(true);
  const [reportType, setReportType] = useState<'margin' | 'worker_balances' | 'overdue' | 'statutory' | 'payment_registers'>('margin');
  const [clients, setClients] = useState<Client[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<WorkerPayment[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([]);
  const [payrollItems, setPayrollItems] = useState<PayrollItem[]>([]);
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [categories, setCategories] = useState<LabourCategory[]>([]);

  useEffect(() => {
    (async () => {
      const [c, w, i, p, pr, pi, a, cat] = await Promise.all([
        fetchClients(), fetchWorkers(), fetchInvoices(), fetchWorkerPayments(),
        fetchPayrollRuns(), fetchPayrollItems(''), fetchAdvances(), fetchLabourCategories(),
      ]);
      setClients(c.data ?? []);
      setWorkers(w.data ?? []);
      setInvoices(i.data ?? []);
      setPayments(p.data ?? []);
      setPayrollRuns(pr.data ?? []);
      setAdvances(a.data ?? []);
      setCategories(cat.data ?? []);
      // fetch all payroll items across runs
      if ((pr.data ?? []).length > 0) {
        const allItems: PayrollItem[] = [];
        for (const run of (pr.data ?? [])) {
          const items = await fetchPayrollItems(run.id);
          allItems.push(...(items.data ?? []));
        }
        setPayrollItems(allItems);
      }
      setLoading(false);
    })();
  }, []);

  if (loading) return <Spinner />;

  const reports = [
    { key: 'margin' as const, label: 'Margin Report', icon: <TrendingUp size={18} /> },
    { key: 'worker_balances' as const, label: 'Outstanding Worker Balances', icon: <AlertCircle size={18} /> },
    { key: 'overdue' as const, label: 'Overdue Client Invoices', icon: <FileText size={18} /> },
    { key: 'statutory' as const, label: 'Statutory Summary', icon: <BarChart3 size={18} /> },
    { key: 'payment_registers' as const, label: 'Payment Registers by Bank', icon: <FileText size={18} /> },
  ];

  return (
    <div>
      <PageHeader title="Reports" subtitle="Operational and financial reports" action={<button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Printer size={16} /> Print</button>} />

      <div className="mb-6 flex flex-wrap gap-2">
        {reports.map((r) => (
          <button key={r.key} onClick={() => setReportType(r.key)} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${reportType === r.key ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 border border-slate-300 hover:bg-slate-50'}`}>
            {r.icon} {r.label}
          </button>
        ))}
      </div>

      {reportType === 'margin' && <MarginReport clients={clients} invoices={invoices} payments={payments} />}
      {reportType === 'worker_balances' && <WorkerBalancesReport workers={workers} payments={payments} />}
      {reportType === 'overdue' && <OverdueReport invoices={invoices} />}
      {reportType === 'statutory' && <StatutoryReport payrollItems={payrollItems} />}
      {reportType === 'payment_registers' && <PaymentRegistersReport payments={payments} />}
    </div>
  );
}

function MarginReport({ clients, invoices, payments }: { clients: Client[]; invoices: Invoice[]; payments: WorkerPayment[] }) {
  const rows = clients.map((c) => {
    const clientInvoices = invoices.filter((i) => i.client_id === c.id);
    const billed = clientInvoices.reduce((s, i) => s + i.billed_amount, 0);
    const clientWorkers = payments.filter((p) => p.worker?.client_id === c.id);
    const workerCost = clientWorkers.reduce((s, p) => s + p.amount_paid, 0);
    const margin = billed - workerCost;
    return { client: c, billed, workerCost, margin };
  }).filter((r) => r.billed > 0 || r.workerCost > 0);

  if (rows.length === 0) return <Card><EmptyState icon={<TrendingUp size={48} />} title="No data yet" message="Create invoices and record payments to see margins" /></Card>;

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50"><tr className="text-left text-xs text-slate-500">
            <th className="px-4 py-3 font-medium">Client</th>
            <th className="px-4 py-3 font-medium text-right">Billed to Client</th>
            <th className="px-4 py-3 font-medium text-right">Worker Cost</th>
            <th className="px-4 py-3 font-medium text-right">Margin</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.client.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{r.client.name}</td>
                <td className="px-4 py-3 text-right text-slate-600">{formatKES(r.billed)}</td>
                <td className="px-4 py-3 text-right text-slate-600">{formatKES(r.workerCost)}</td>
                <td className={`px-4 py-3 text-right font-semibold ${r.margin >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{formatKES(r.margin)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function WorkerBalancesReport({ workers, payments }: { workers: Worker[]; payments: WorkerPayment[] }) {
  const rows = workers.map((w) => {
    const wPayments = payments.filter((p) => p.worker_id === w.id);
    const owed = wPayments.reduce((s, p) => s + p.amount_owed, 0);
    const paid = wPayments.reduce((s, p) => s + p.amount_paid, 0);
    const balance = owed - paid;
    return { worker: w, owed, paid, balance };
  }).filter((r) => r.balance > 0);

  if (rows.length === 0) return <Card><EmptyState icon={<AlertCircle size={48} />} title="No outstanding balances" message="All workers are fully paid up" /></Card>;

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50"><tr className="text-left text-xs text-slate-500">
            <th className="px-4 py-3 font-medium">Worker</th>
            <th className="px-4 py-3 font-medium text-right">Total Owed</th>
            <th className="px-4 py-3 font-medium text-right">Total Paid</th>
            <th className="px-4 py-3 font-medium text-right">Outstanding</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.worker.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{r.worker.full_name}</td>
                <td className="px-4 py-3 text-right text-slate-600">{formatKES(r.owed)}</td>
                <td className="px-4 py-3 text-right text-emerald-600">{formatKES(r.paid)}</td>
                <td className="px-4 py-3 text-right font-semibold text-red-600">{formatKES(r.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function OverdueReport({ invoices }: { invoices: Invoice[] }) {
  const overdue = invoices.filter((i) => i.status === 'overdue' || i.status === 'partial');
  if (overdue.length === 0) return <Card><EmptyState icon={<FileText size={48} />} title="No overdue invoices" /></Card>;
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50"><tr className="text-left text-xs text-slate-500">
            <th className="px-4 py-3 font-medium">Invoice #</th>
            <th className="px-4 py-3 font-medium">Client</th>
            <th className="px-4 py-3 font-medium">Due Date</th>
            <th className="px-4 py-3 font-medium text-right">Outstanding</th>
            <th className="px-4 py-3 font-medium">Status</th>
          </tr></thead>
          <tbody>
            {overdue.map((i) => (
              <tr key={i.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{i.invoice_number}</td>
                <td className="px-4 py-3 text-slate-600">{i.client?.name ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(i.due_date)}</td>
                <td className="px-4 py-3 text-right font-semibold text-red-600">{formatKES(i.outstanding_balance)}</td>
                <td className="px-4 py-3"><Badge color={i.status === 'overdue' ? 'red' : 'amber'}>{i.status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function StatutoryReport({ payrollItems }: { payrollItems: PayrollItem[] }) {
  if (payrollItems.length === 0) return <Card><EmptyState icon={<BarChart3 size={48} />} title="No payroll data" message="Run payroll to see statutory summaries" /></Card>;
  const totalPAYE = payrollItems.reduce((s, p) => s + p.paye, 0);
  const totalNSSF = payrollItems.reduce((s, p) => s + p.nssf, 0);
  const totalSHIF = payrollItems.reduce((s, p) => s + p.shif, 0);
  const totalHousing = payrollItems.reduce((s, p) => s + p.housing_levy, 0);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className="p-5"><p className="text-sm text-slate-500">Total PAYE</p><p className="mt-1 text-2xl font-bold text-slate-900">{formatKES(totalPAYE)}</p></Card>
      <Card className="p-5"><p className="text-sm text-slate-500">Total NSSF</p><p className="mt-1 text-2xl font-bold text-slate-900">{formatKES(totalNSSF)}</p></Card>
      <Card className="p-5"><p className="text-sm text-slate-500">Total SHIF</p><p className="mt-1 text-2xl font-bold text-slate-900">{formatKES(totalSHIF)}</p></Card>
      <Card className="p-5"><p className="text-sm text-slate-500">Total Housing Levy</p><p className="mt-1 text-2xl font-bold text-slate-900">{formatKES(totalHousing)}</p></Card>
    </div>
  );
}

function PaymentRegistersReport({ payments }: { payments: WorkerPayment[] }) {
  const byAccount = new Map<string, WorkerPayment[]>();
  for (const p of payments) {
    const key = p.bank_account_id ?? 'unassigned';
    if (!byAccount.has(key)) byAccount.set(key, []);
    byAccount.get(key)!.push(p);
  }
  if (payments.length === 0) return <Card><EmptyState icon={<FileText size={48} />} title="No payments recorded" /></Card>;
  return (
    <div className="space-y-4">
      {Array.from(byAccount.entries()).map(([accountId, items]) => {
        const accountName = items[0]?.bank_account?.name ?? 'Unassigned';
        const total = items.reduce((s, p) => s + p.amount_paid, 0);
        return (
          <Card key={accountId} className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-3">
              <h3 className="font-semibold text-slate-900">{accountName}</h3>
              <span className="text-sm font-medium text-slate-600">Total: {formatKES(total)}</span>
            </div>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="px-4 py-2 font-medium">Worker</th><th className="px-4 py-2 font-medium">Date</th><th className="px-4 py-2 font-medium text-right">Paid</th></tr></thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-4 py-2 text-slate-900">{p.worker?.full_name ?? '—'}</td>
                    <td className="px-4 py-2 text-slate-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-2 text-right font-medium text-emerald-600">{formatKES(p.amount_paid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        );
      })}
    </div>
  );
}
