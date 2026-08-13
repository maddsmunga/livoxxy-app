import { useState, useEffect, useCallback } from 'react';
import { Plus, Landmark, Trash2, Download } from 'lucide-react';
import { Card, Button, Input, Select, Textarea, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES, formatDate } from '@/components/ui';
import { fetchWorkerPayments, createWorkerPayment, deleteWorkerPayment, fetchWorkers, fetchBankAccounts } from '@/lib/db';
import { logAudit } from '@/lib/db';
import { useRole } from '@/context/RoleContext';
import type { WorkerPayment, Worker, BankAccount, PaymentType } from '@/types';

export default function Payments() {
  const { role } = useRole();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<WorkerPayment[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [filterAccount, setFilterAccount] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [p, w, ba] = await Promise.all([fetchWorkerPayments(), fetchWorkers(), fetchBankAccounts()]);
    setPayments(p.data ?? []);
    setWorkers(w.data ?? []);
    setBankAccounts(ba.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  const filtered = filterAccount ? payments.filter((p) => p.bank_account_id === filterAccount) : payments;
  const totalPaid = filtered.reduce((s, p) => s + p.amount_paid, 0);
  const totalOutstanding = filtered.reduce((s, p) => s + p.outstanding_balance, 0);

  const exportCSV = () => {
    const headers = ['Worker', 'Payment Date', 'Type', 'Amount Owed', 'Amount Paid', 'Outstanding', 'Method', 'Bank Account', 'Reference'];
    const rows = filtered.map((p) => [
      p.worker?.full_name ?? '', p.payment_date, p.payment_type, p.amount_owed, p.amount_paid, p.outstanding_balance, p.payment_method, p.bank_account?.name ?? '', p.reference ?? '',
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'payment-register.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Payments Ledger"
        subtitle="Track worker payments and running balances"
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={exportCSV}><Download size={16} /> Export CSV</Button>
            <Button onClick={() => setShowModal(true)}><Plus size={16} /> Record Payment</Button>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4"><p className="text-sm text-slate-500">Total Paid</p><p className="mt-1 text-xl font-bold text-emerald-600">{formatKES(totalPaid)}</p></Card>
        <Card className="p-4"><p className="text-sm text-slate-500">Total Outstanding</p><p className="mt-1 text-xl font-bold text-red-600">{formatKES(totalOutstanding)}</p></Card>
        <Card className="p-4">
          <Select label="Filter by Bank Account" value={filterAccount} onChange={(e) => setFilterAccount(e.target.value)}>
            <option value="">All accounts</option>
            {bankAccounts.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Card>
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState icon={<Landmark size={48} />} title="No payments recorded" message="Record a worker payment to get started" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Worker</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Owed</th>
                  <th className="px-4 py-3 font-medium text-right">Paid</th>
                  <th className="px-4 py-3 font-medium text-right">Balance</th>
                  <th className="px-4 py-3 font-medium">Bank Account</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">{p.worker?.full_name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(p.payment_date)}</td>
                    <td className="px-4 py-3"><Badge color={p.payment_type === 'wage' ? 'blue' : p.payment_type === 'advance' ? 'amber' : 'slate'}>{p.payment_type.replace('_', ' ')}</Badge></td>
                    <td className="px-4 py-3 text-right text-slate-600">{formatKES(p.amount_owed)}</td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-600">{formatKES(p.amount_paid)}</td>
                    <td className="px-4 py-3 text-right font-medium text-red-600">{formatKES(p.outstanding_balance)}</td>
                    <td className="px-4 py-3 text-slate-600">{p.bank_account?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { if (confirm('Delete this payment record?')) { deleteWorkerPayment(p.id).then(() => load()); } }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showModal && <PaymentModal workers={workers} bankAccounts={bankAccounts} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} role={role} />}
    </div>
  );
}

function PaymentModal({ workers, bankAccounts, onClose, onSaved, role }: { workers: Worker[]; bankAccounts: BankAccount[]; onClose: () => void; onSaved: () => void; role: string }) {
  const [form, setForm] = useState({
    worker_id: '', amount_owed: 0, amount_paid: 0, payment_date: new Date().toISOString().slice(0, 10),
    payment_method: 'bank', payment_type: 'wage' as PaymentType, bank_account_id: '', reference: '', notes: '',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const outstanding = Number(form.amount_owed) - Number(form.amount_paid);
    await createWorkerPayment({ ...form, amount_owed: Number(form.amount_owed), amount_paid: Number(form.amount_paid), outstanding_balance: outstanding });
    await logAudit('worker_payment', null, 'recorded', role, { worker_id: form.worker_id, amount: form.amount_paid });
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title="Record Payment">
      <div className="space-y-4">
        <Select label="Worker" value={form.worker_id} onChange={(e) => setForm({ ...form, worker_id: e.target.value })}>
          <option value="">Select worker...</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Amount Owed (KES)" type="number" value={form.amount_owed} onChange={(e) => setForm({ ...form, amount_owed: Number(e.target.value) })} />
          <Input label="Amount Paid (KES)" type="number" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: Number(e.target.value) })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Payment Date" type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} />
          <Select label="Payment Type" value={form.payment_type} onChange={(e) => setForm({ ...form, payment_type: e.target.value as PaymentType })}>
            <option value="wage">Wage</option>
            <option value="advance">Advance</option>
            <option value="final_settlement">Final Settlement</option>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Select label="Payment Method" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
            <option value="bank">Bank Transfer</option>
            <option value="mpesa">M-Pesa</option>
            <option value="cash">Cash</option>
          </Select>
          <Select label="Bank Account" value={form.bank_account_id} onChange={(e) => setForm({ ...form, bank_account_id: e.target.value })}>
            <option value="">Select...</option>
            {bankAccounts.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </div>
        <Input label="Reference" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
        <Textarea label="Notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.worker_id}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}
