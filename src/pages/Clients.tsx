import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Building2, FileText, RefreshCw } from 'lucide-react';
import { Card, Button, Input, Select, Textarea, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES, formatDate } from '@/components/ui';
import { fetchClients, createClient, updateClient, deleteClient, fetchContracts, createContract, updateContract, deleteContract } from '@/lib/db';
import type { Client, Contract, BillingType } from '@/types';

export default function Clients() {
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState<Client[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [showClientModal, setShowClientModal] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [view, setView] = useState<'clients' | 'contracts'>('clients');

  const load = useCallback(async () => {
    setLoading(true);
    const [c, ct] = await Promise.all([fetchClients(), fetchContracts()]);
    setClients(c.data ?? []);
    setContracts(ct.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  return (
    <div>
      <PageHeader
        title="Clients & Contracts"
        subtitle="Manage client companies and their billing contracts"
        action={
          <div className="flex gap-2">
            <Button variant={view === 'clients' ? 'primary' : 'secondary'} onClick={() => setView('clients')}>Clients</Button>
            <Button variant={view === 'contracts' ? 'primary' : 'secondary'} onClick={() => setView('contracts')}>Contracts</Button>
            <Button onClick={() => { if (view === 'clients') { setEditingClient(null); setShowClientModal(true); } else { setEditingContract(null); setShowContractModal(true); } }}>
              <Plus size={16} /> Add {view === 'clients' ? 'Client' : 'Contract'}
            </Button>
          </div>
        }
      />

      {view === 'clients' ? (
        <ClientsList clients={clients} contracts={contracts} onEdit={(c) => { setEditingClient(c); setShowClientModal(true); }} onDelete={async (id) => { await deleteClient(id); load(); }} />
      ) : (
        <ContractsList contracts={contracts} clients={clients} onEdit={(c) => { setEditingContract(c); setShowContractModal(true); }} onDelete={async (id) => { await deleteContract(id); load(); }} />
      )}

      {showClientModal && (
        <ClientModal client={editingClient} onClose={() => setShowClientModal(false)} onSaved={() => { setShowClientModal(false); load(); }} />
      )}
      {showContractModal && (
        <ContractModal contract={editingContract} clients={clients} onClose={() => setShowContractModal(false)} onSaved={() => { setShowContractModal(false); load(); }} />
      )}
    </div>
  );
}

function ClientsList({ clients, contracts, onEdit, onDelete }: { clients: Client[]; contracts: Contract[]; onEdit: (c: Client) => void; onDelete: (id: string) => void }) {
  if (clients.length === 0) return <Card><EmptyState icon={<Building2 size={48} />} title="No clients yet" message="Add your first client company to get started" /></Card>;
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left text-xs text-slate-500">
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Contact</th>
              <th className="px-4 py-3 font-medium">KRA PIN</th>
              <th className="px-4 py-3 font-medium">Contracts</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {clients.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.contact_person ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{c.kra_pin ?? '—'}</td>
                <td className="px-4 py-3 text-slate-600">{contracts.filter((ct) => ct.client_id === c.id).length}</td>
                <td className="px-4 py-3"><Badge color={c.is_active ? 'green' : 'slate'}>{c.is_active ? 'Active' : 'Inactive'}</Badge></td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => onEdit(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Pencil size={16} /></button>
                  <button onClick={() => { if (confirm(`Delete ${c.name}? This also deletes its contracts.`)) onDelete(c.id); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ContractsList({ contracts, clients, onEdit, onDelete }: { contracts: Contract[]; clients: Client[]; onEdit: (c: Contract) => void; onDelete: (id: string) => void }) {
  if (contracts.length === 0) return <Card><EmptyState icon={<FileText size={48} />} title="No contracts yet" message="Add a contract for a client to set up billing" /></Card>;
  const billingLabel: Record<BillingType, string> = { per_day: 'Per Day', per_hour: 'Per Hour', flat_monthly: 'Flat Monthly' };
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr className="text-left text-xs text-slate-500">
              <th className="px-4 py-3 font-medium">Contract</th>
              <th className="px-4 py-3 font-medium">Client</th>
              <th className="px-4 py-3 font-medium">Billing</th>
              <th className="px-4 py-3 font-medium">Rate</th>
              <th className="px-4 py-3 font-medium">Period</th>
              <th className="px-4 py-3 font-medium">Renewal</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {contracts.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.client?.name ?? '—'}</td>
                <td className="px-4 py-3"><Badge color="blue">{billingLabel[c.billing_type]}</Badge></td>
                <td className="px-4 py-3 text-slate-600">{formatKES(c.rate)}</td>
                <td className="px-4 py-3 text-slate-600">{formatDate(c.start_date)} → {formatDate(c.end_date)}</td>
                <td className="px-4 py-3">{c.renewal_flag ? <Badge color="amber"><RefreshCw size={12} className="mr-1" />Due</Badge> : <span className="text-slate-400">—</span>}</td>
                <td className="px-4 py-3 text-right">
                  <button onClick={() => onEdit(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Pencil size={16} /></button>
                  <button onClick={() => { if (confirm(`Delete contract "${c.name}"?`)) onDelete(c.id); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function ClientModal({ client, onClose, onSaved }: { client: Client | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: client?.name ?? '', contact_person: client?.contact_person ?? '', contact_phone: client?.contact_phone ?? '',
    contact_email: client?.contact_email ?? '', address: client?.address ?? '', kra_pin: client?.kra_pin ?? '', is_active: client?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    if (client) await updateClient(client.id, form);
    else await createClient(form);
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={client ? 'Edit Client' : 'New Client'}>
      <div className="space-y-4">
        <Input label="Company Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Input label="Contact Person" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
          <Input label="Phone" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
        </div>
        <Input label="Email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <Input label="KRA PIN" value={form.kra_pin} onChange={(e) => setForm({ ...form, kra_pin: e.target.value })} />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300" />
          <span className="text-sm text-slate-700">Active client</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.name}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}

function ContractModal({ contract, clients, onClose, onSaved }: { contract: Contract | null; clients: Client[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    client_id: contract?.client_id ?? '', name: contract?.name ?? '', billing_type: (contract?.billing_type ?? 'per_day') as BillingType,
    rate: contract?.rate ?? 0, start_date: contract?.start_date ?? '', end_date: contract?.end_date ?? '',
    renewal_flag: contract?.renewal_flag ?? false, notes: contract?.notes ?? '', is_active: contract?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const data = { ...form, rate: Number(form.rate) };
    if (contract) await updateContract(contract.id, data);
    else await createContract(data);
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={contract ? 'Edit Contract' : 'New Contract'} size="lg">
      <div className="space-y-4">
        <Select label="Client" value={form.client_id} onChange={(e) => setForm({ ...form, client_id: e.target.value })}>
          <option value="">Select client...</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input label="Contract Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-4">
          <Select label="Billing Type" value={form.billing_type} onChange={(e) => setForm({ ...form, billing_type: e.target.value as BillingType })}>
            <option value="per_day">Per Day</option>
            <option value="per_hour">Per Hour</option>
            <option value="flat_monthly">Flat Monthly</option>
          </Select>
          <Input label="Rate (KES)" type="number" value={form.rate} onChange={(e) => setForm({ ...form, rate: Number(e.target.value) })} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Start Date" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          <Input label="End Date" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
        </div>
        <Textarea label="Notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <div className="flex gap-6">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.renewal_flag} onChange={(e) => setForm({ ...form, renewal_flag: e.target.checked })} className="rounded border-slate-300" />
            <span className="text-sm text-slate-700">Flag for renewal</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300" />
            <span className="text-sm text-slate-700">Active</span>
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.client_id || !form.name}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}
