import { useState, useEffect, useCallback } from 'react';
import { Plus, FileText, Trash2, Printer, Check } from 'lucide-react';
import { Card, Button, Input, Select, Textarea, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES, formatDate } from '@/components/ui';
import { fetchInvoices, createInvoice, updateInvoice, deleteInvoice, fetchInvoicePayments, createInvoicePayment, fetchClients, fetchContracts } from '@/lib/db';
import { logAudit } from '@/lib/db';
import { useRole } from '@/context/RoleContext';
import type { Invoice, InvoicePayment, Client, Contract, InvoiceStatus } from '@/types';

export default function Invoices() {
  const { role } = useRole();
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | InvoiceStatus>('all');

  const load = useCallback(async () => {
    setLoading(true);
    const [i, c, ct] = await Promise.all([fetchInvoices(), fetchClients(), fetchContracts()]);
    setInvoices(i.data ?? []);
    setClients(c.data ?? []);
    setContracts(ct.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  if (selectedInvoice) return <InvoiceDetail invoice={selectedInvoice} onBack={() => { setSelectedInvoice(null); load(); }} role={role} />;

  const filtered = filterStatus === 'all' ? invoices : invoices.filter((i) => i.status === filterStatus);
  const totalOutstanding = invoices.reduce((s, i) => s + i.outstanding_balance, 0);
  const totalReceived = invoices.reduce((s, i) => s + i.amount_received, 0);

  const nextInvoiceNumber = () => {
    const nums = invoices.map((i) => parseInt(i.invoice_number.replace(/\D/g, ''), 10)).filter((n) => !isNaN(n));
    const next = (nums.length > 0 ? Math.max(...nums) : 0) + 1;
    return `INV-${String(next).padStart(4, '0')}`;
  };

  return (
    <div>
      <PageHeader
        title="Invoicing"
        subtitle="Generate and manage client invoices"
        action={<Button onClick={() => setShowModal(true)}><Plus size={16} /> New Invoice</Button>}
      />

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4"><p className="text-sm text-slate-500">Total Billed</p><p className="mt-1 text-xl font-bold text-slate-900">{formatKES(invoices.reduce((s, i) => s + i.billed_amount, 0))}</p></Card>
        <Card className="p-4"><p className="text-sm text-slate-500">Total Received</p><p className="mt-1 text-xl font-bold text-emerald-600">{formatKES(totalReceived)}</p></Card>
        <Card className="p-4"><p className="text-sm text-slate-500">Total Outstanding</p><p className="mt-1 text-xl font-bold text-red-600">{formatKES(totalOutstanding)}</p></Card>
      </div>

      <div className="mb-4 flex gap-2">
        {(['all', 'pending', 'partial', 'paid', 'overdue'] as const).map((f) => (
          <Button key={f} variant={filterStatus === f ? 'primary' : 'secondary'} size="sm" onClick={() => setFilterStatus(f)} className="capitalize">{f}</Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState icon={<FileText size={48} />} title="No invoices" message="Create an invoice to bill a client" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Invoice #</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Issued</th>
                  <th className="px-4 py-3 font-medium text-right">Billed</th>
                  <th className="px-4 py-3 font-medium text-right">Received</th>
                  <th className="px-4 py-3 font-medium text-right">Outstanding</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50" onClick={() => setSelectedInvoice(inv)}>
                    <td className="px-4 py-3 font-medium text-slate-900">{inv.invoice_number}</td>
                    <td className="px-4 py-3 text-slate-600">{inv.client?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(inv.issue_date)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{formatKES(inv.billed_amount)}</td>
                    <td className="px-4 py-3 text-right text-emerald-600">{formatKES(inv.amount_received)}</td>
                    <td className="px-4 py-3 text-right font-medium text-red-600">{formatKES(inv.outstanding_balance)}</td>
                    <td className="px-4 py-3"><InvoiceStatusBadge status={inv.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={(e) => { e.stopPropagation(); if (confirm('Delete this invoice?')) { deleteInvoice(inv.id).then(() => load()); } }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showModal && <InvoiceModal clients={clients} contracts={contracts} nextNumber={nextInvoiceNumber()} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
    </div>
  );
}

function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  const colors: Record<InvoiceStatus, 'amber' | 'blue' | 'green' | 'red'> = { pending: 'amber', partial: 'blue', paid: 'green', overdue: 'red' };
  return <Badge color={colors[status]}>{status}</Badge>;
}

function InvoiceModal({ clients, contracts, nextNumber, onClose, onSaved }: { clients: Client[]; contracts: Contract[]; nextNumber: string; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    invoice_number: nextNumber, client_id: '', contract_id: '', billed_amount: 0,
    issue_date: new Date().toISOString().slice(0, 10), due_date: '', start_date: '', end_date: '', notes: '',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await createInvoice({ ...form, billed_amount: Number(form.billed_amount), outstanding_balance: Number(form.billed_amount) });
    setSaving(false);
    onSaved();
  };

  const clientContracts = contracts.filter((c) => c.client_id === form.client_id);

  return (
    <Modal open onClose={onClose} title="New Invoice" size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Invoice Number" value={form.invoice_number} onChange={(e) => setForm({ ...form, invoice_number: e.target.value })} />
          <Input label="Billed Amount (KES)" type="number" value={form.billed_amount} onChange={(e) => setForm({ ...form, billed_amount: Number(e.target.value) })} />
        </div>
        <Select label="Client" value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value, contract_id: '' })}>
          <option value="">Select client...</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        {clientContracts.length > 0 && (
          <Select label="Contract (optional)" value={form.contract_id} onChange={(e) => setForm({ ...form, contract_id: e.target.value })}>
            <option value="">No specific contract</option>
            {clientContracts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        )}
        <div className="grid grid-cols-2 gap-4">
          <Input label="Issue Date" type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
          <Input label="Due Date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Period Start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          <Input label="Period End" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
        </div>
        <Textarea label="Notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.client_id || !form.billed_amount}>{saving ? 'Saving...' : 'Create Invoice'}</Button>
        </div>
      </div>
    </Modal>
  );
}

function InvoiceDetail({ invoice, onBack, role }: { invoice: Invoice; onBack: () => void; role: string }) {
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<InvoicePayment[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [editAmount, setEditAmount] = useState(invoice.billed_amount);

  const load = useCallback(async () => {
    setLoading(true);
    const p = await fetchInvoicePayments(invoice.id);
    setPayments(p.data ?? []);
    setLoading(false);
  }, [invoice.id]);

  useEffect(() => { load(); }, [load]);

  const addPayment = async (amount: number, method: string, reference: string) => {
    await createInvoicePayment({ invoice_id: invoice.id, amount, method, reference });
    const newReceived = invoice.amount_received + amount;
    const newOutstanding = invoice.billed_amount - newReceived;
    const status: InvoiceStatus = newOutstanding <= 0 ? 'paid' : newOutstanding < invoice.billed_amount ? 'partial' : invoice.status;
    await updateInvoice(invoice.id, { amount_received: newReceived, outstanding_balance: newOutstanding, status });
    await logAudit('invoice', invoice.id, 'payment_recorded', role, { amount });
    setShowPaymentModal(false);
    load();
    onBack();
  };

  const updateBilled = async () => {
    const outstanding = editAmount - invoice.amount_received;
    const status: InvoiceStatus = outstanding <= 0 ? 'paid' : outstanding < editAmount ? 'partial' : invoice.status;
    await updateInvoice(invoice.id, { billed_amount: editAmount, outstanding_balance: outstanding, status });
    await logAudit('invoice', invoice.id, 'billed_amount_adjusted', role, { from: invoice.billed_amount, to: editAmount });
    onBack();
  };

  const printInvoice = () => window.print();

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div>
          <button onClick={onBack} className="mb-2 text-sm text-slate-500 hover:text-slate-700">← Back to invoices</button>
          <h1 className="text-2xl font-bold text-slate-900">{invoice.invoice_number}</h1>
          <p className="mt-1 text-sm text-slate-500">{invoice.client?.name}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={printInvoice}><Printer size={16} /> Print</Button>
          <Button onClick={() => setShowPaymentModal(true)}><Plus size={16} /> Record Payment</Button>
        </div>
      </div>

      <Card className="mb-4 p-6">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Livoxxy Investment and Agency Limited</h2>
            <p className="text-sm text-slate-500">Labour Provision Services</p>
          </div>
          <InvoiceStatusBadge status={invoice.status} />
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs font-medium text-slate-400">Bill To</p>
            <p className="mt-1 font-medium text-slate-900">{invoice.client?.name}</p>
            {invoice.client?.address && <p className="text-slate-500">{invoice.client.address}</p>}
            {invoice.client?.kra_pin && <p className="text-slate-500">KRA PIN: {invoice.client.kra_pin}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs font-medium text-slate-400">Invoice Details</p>
            <p className="mt-1 text-slate-900"><span className="text-slate-500">Invoice #:</span> {invoice.invoice_number}</p>
            <p className="text-slate-900"><span className="text-slate-500">Issued:</span> {formatDate(invoice.issue_date)}</p>
            <p className="text-slate-900"><span className="text-slate-500">Due:</span> {formatDate(invoice.due_date)}</p>
            {(invoice.start_date || invoice.end_date) && <p className="text-slate-900"><span className="text-slate-500">Period:</span> {formatDate(invoice.start_date)} → {formatDate(invoice.end_date)}</p>}
          </div>
        </div>
        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="flex justify-between py-2"><span className="text-slate-600">Billed Amount</span><span className="font-semibold text-slate-900">{formatKES(invoice.billed_amount)}</span></div>
          <div className="flex justify-between py-2"><span className="text-slate-600">Amount Received</span><span className="font-semibold text-emerald-600">{formatKES(invoice.amount_received)}</span></div>
          <div className="flex justify-between border-t border-slate-200 py-2"><span className="font-medium text-slate-900">Outstanding Balance</span><span className="font-bold text-red-600">{formatKES(invoice.outstanding_balance)}</span></div>
        </div>
        {invoice.notes && <p className="mt-4 text-sm text-slate-500">{invoice.notes}</p>}
      </Card>

      <Card className="p-5 print:hidden">
        <h3 className="mb-3 font-semibold text-slate-900">Payment History</h3>
        {payments.length === 0 ? (
          <p className="text-sm text-slate-400">No payments recorded yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="pb-2 font-medium">Date</th><th className="pb-2 font-medium">Method</th><th className="pb-2 font-medium">Reference</th><th className="pb-2 font-medium text-right">Amount</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="py-2 text-slate-600">{formatDate(p.payment_date)}</td>
                  <td className="py-2 text-slate-600">{p.method ?? '—'}</td>
                  <td className="py-2 text-slate-600">{p.reference ?? '—'}</td>
                  <td className="py-2 text-right font-medium text-emerald-600">{formatKES(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="mt-4 p-5 print:hidden">
        <h3 className="mb-3 font-semibold text-slate-900">Adjust Billed Amount</h3>
        <div className="flex gap-2">
          <Input type="number" value={editAmount} onChange={(e) => setEditAmount(Number(e.target.value))} />
          <Button variant="secondary" onClick={updateBilled}><Check size={16} /> Update</Button>
        </div>
      </Card>

      {showPaymentModal && <PaymentModal onClose={() => setShowPaymentModal(false)} onSave={addPayment} />}
    </div>
  );
}

function PaymentModal({ onClose, onSave }: { onClose: () => void; onSave: (amount: number, method: string, reference: string) => void }) {
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState('bank');
  const [reference, setReference] = useState('');
  return (
    <Modal open onClose={onClose} title="Record Payment">
      <div className="space-y-4">
        <Input label="Amount (KES)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <Select label="Method" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="bank">Bank Transfer</option>
          <option value="mpesa">M-Pesa</option>
          <option value="cheque">Cheque</option>
          <option value="cash">Cash</option>
        </Select>
        <Input label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(amount, method, reference)} disabled={!amount}>Save Payment</Button>
        </div>
      </div>
    </Modal>
  );
}
