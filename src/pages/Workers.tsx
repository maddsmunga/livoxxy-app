import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Users, Search } from 'lucide-react';
import { Card, Button, Input, Select, Textarea, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES } from '@/components/ui';
import { fetchWorkers, createWorker, updateWorker, deleteWorker, fetchLabourCategories, fetchClients, fetchBankAccounts } from '@/lib/db';
import type { Worker, LabourCategory, Client, BankAccount } from '@/types';

export default function Workers() {
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [categories, setCategories] = useState<LabourCategory[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Worker | null>(null);
  const [search, setSearch] = useState('');
  const [filterClient, setFilterClient] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [w, cat, cl, ba] = await Promise.all([fetchWorkers(), fetchLabourCategories(), fetchClients(), fetchBankAccounts()]);
    setWorkers(w.data ?? []);
    setCategories(cat.data ?? []);
    setClients(cl.data ?? []);
    setBankAccounts(ba.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  const filtered = workers.filter((w) => {
    if (search && !w.full_name.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterClient && w.client_id !== filterClient) return false;
    if (filterCategory && w.labour_category_id !== filterCategory) return false;
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Workers"
        subtitle="Manage worker profiles and assignments"
        action={<Button onClick={() => { setEditing(null); setShowModal(true); }}><Plus size={16} /> Add Worker</Button>}
      />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Search by name..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={filterClient} onChange={(e) => setFilterClient(e.target.value)}>
            <option value="">All clients</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card><EmptyState icon={<Users size={48} />} title="No workers found" message="Add a worker or adjust your filters" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Bank Account</th>
                  <th className="px-4 py-3 font-medium">Base Rate</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((w) => (
                  <tr key={w.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{w.full_name}</div>
                      <div className="text-xs text-slate-400">{w.phone_number ?? 'No phone'}</div>
                    </td>
                    <td className="px-4 py-3"><Badge color="blue">{w.labour_category?.name ?? '—'}</Badge></td>
                    <td className="px-4 py-3 text-slate-600">{w.client?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{w.bank_account?.name ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{formatKES(w.base_pay_rate)}</td>
                    <td className="px-4 py-3"><Badge color={w.is_active ? 'green' : 'slate'}>{w.is_active ? 'Active' : 'Exited'}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { setEditing(w); setShowModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Pencil size={16} /></button>
                      <button onClick={() => { if (confirm(`Delete ${w.full_name}?`)) { deleteWorker(w.id).then(() => load()); } }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showModal && (
        <WorkerModal worker={editing} categories={categories} clients={clients} bankAccounts={bankAccounts} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />
      )}
    </div>
  );
}

function WorkerModal({ worker, categories, clients, bankAccounts, onClose, onSaved }: {
  worker: Worker | null; categories: LabourCategory[]; clients: Client[]; bankAccounts: BankAccount[];
  onClose: () => void; onSaved: () => void;
}) {
  const [form, setForm] = useState({
    full_name: worker?.full_name ?? '', national_id: worker?.national_id ?? '', kra_pin: worker?.kra_pin ?? '',
    nssf_number: worker?.nssf_number ?? '', shif_number: worker?.shif_number ?? '', phone_number: worker?.phone_number ?? '',
    next_of_kin: worker?.next_of_kin ?? '', next_of_kin_phone: worker?.next_of_kin_phone ?? '',
    labour_category_id: worker?.labour_category_id ?? '', client_id: worker?.client_id ?? '',
    bank_account_id: worker?.bank_account_id ?? '', base_pay_rate: worker?.base_pay_rate ?? 0,
    off_day_entitlement: worker?.off_day_entitlement ?? 4, payment_method: worker?.payment_method ?? 'bank',
    is_active: worker?.is_active ?? true, exit_date: worker?.exit_date ?? '',
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const data = { ...form, base_pay_rate: Number(form.base_pay_rate), off_day_entitlement: Number(form.off_day_entitlement) };
    if (worker) await updateWorker(worker.id, data);
    else await createWorker(data);
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={worker ? 'Edit Worker' : 'New Worker'} size="xl">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          <Input label="Phone Number" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input label="National ID" value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} />
          <Input label="KRA PIN" value={form.kra_pin} onChange={(e) => setForm({ ...form, kra_pin: e.target.value })} />
          <Input label="NSSF Number" value={form.nssf_number} onChange={(e) => setForm({ ...form, nssf_number: e.target.value })} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="SHIF Number" value={form.shif_number} onChange={(e) => setForm({ ...form, shif_number: e.target.value })} />
          <Input label="Off-Day Entitlement (per month)" type="number" value={form.off_day_entitlement} onChange={(e) => setForm({ ...form, off_day_entitlement: Number(e.target.value) })} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input label="Next of Kin" value={form.next_of_kin} onChange={(e) => setForm({ ...form, next_of_kin: e.target.value })} />
          <Input label="Next of Kin Phone" value={form.next_of_kin_phone} onChange={(e) => setForm({ ...form, next_of_kin_phone: e.target.value })} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select label="Labour Category" value={form.labour_category_id} onChange={(e) => setForm({ ...form, labour_category_id: e.target.value })}>
            <option value="">Select...</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select label="Assigned Client" value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })}>
            <option value="">Select...</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Select label="Payment Bank Account" value={form.bank_account_id} onChange={(e) => setForm({ ...form, bank_account_id: e.target.value })}>
            <option value="">Select...</option>
            {bankAccounts.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
          <Select label="Payment Method" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
            <option value="bank">Bank Transfer</option>
            <option value="mpesa">M-Pesa</option>
            <option value="cash">Cash</option>
          </Select>
          <Input label="Base Pay Rate (KES)" type="number" value={form.base_pay_rate} onChange={(e) => setForm({ ...form, base_pay_rate: Number(e.target.value) })} />
        </div>
        <div className="flex gap-6">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300" />
            <span className="text-sm text-slate-700">Active</span>
          </label>
          <Input label="Exit Date (if applicable)" type="date" value={form.exit_date} onChange={(e) => setForm({ ...form, exit_date: e.target.value })} className="flex-1" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.full_name}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}
