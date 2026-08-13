import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, Settings, Landmark, Calculator } from 'lucide-react';
import { Card, Button, Input, Select, Modal, Badge, Spinner, PageHeader, EmptyState } from '@/components/ui';
import { fetchBankAccounts, createBankAccount, updateBankAccount, deleteBankAccount, fetchStatutorySettings, createStatutorySettings, updateStatutorySettings } from '@/lib/db';
import type { BankAccount, StatutorySettings } from '@/types';

export default function SettingsPage() {
  const [tab, setTab] = useState<'bank' | 'statutory'>('bank');

  return (
    <div>
      <PageHeader title="Settings" subtitle="Bank accounts and statutory configuration" />
      <div className="mb-4 flex gap-2">
        <Button variant={tab === 'bank' ? 'primary' : 'secondary'} onClick={() => setTab('bank')}><Landmark size={16} /> Bank Accounts</Button>
        <Button variant={tab === 'statutory' ? 'primary' : 'secondary'} onClick={() => setTab('statutory')}><Calculator size={16} /> Statutory Settings</Button>
      </div>
      {tab === 'bank' ? <BankAccountsTab /> : <StatutoryTab />}
    </div>
  );
}

function BankAccountsTab() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<BankAccount | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetchBankAccounts();
    setAccounts(r.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => { setEditing(null); setShowModal(true); }}><Plus size={16} /> Add Bank Account</Button>
      </div>
      {accounts.length === 0 ? (
        <Card><EmptyState icon={<Landmark size={48} />} title="No bank accounts" message="Add Livoxxy's internal payment accounts" /></Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <Card key={a.id} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{a.name}</p>
                  <p className="text-sm text-slate-500">{a.bank_name}</p>
                  <p className="mt-1 text-xs text-slate-400">{a.account_number ?? 'No account number'}</p>
                </div>
                <Badge color={a.is_active ? 'green' : 'slate'}>{a.is_active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                <button onClick={() => { setEditing(a); setShowModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Pencil size={16} /></button>
                <button onClick={() => { if (confirm(`Delete ${a.name}?`)) { deleteBankAccount(a.id).then(() => load()); } }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {showModal && <BankAccountModal account={editing} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
    </div>
  );
}

function BankAccountModal({ account, onClose, onSaved }: { account: BankAccount | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: account?.name ?? '', bank_name: account?.bank_name ?? '', account_number: account?.account_number ?? '', currency: account?.currency ?? 'KES', is_active: account?.is_active ?? true });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    if (account) await updateBankAccount(account.id, form);
    else await createBankAccount(form);
    setSaving(false);
    onSaved();
  };
  return (
    <Modal open onClose={onClose} title={account ? 'Edit Bank Account' : 'New Bank Account'}>
      <div className="space-y-4">
        <Input label="Account Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Equity Payroll Account" />
        <Input label="Bank Name" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} placeholder="e.g. Equity Bank" />
        <Input label="Account Number" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} />
        <Input label="Currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300" />
          <span className="text-sm text-slate-700">Active</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.name || !form.bank_name}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}

function StatutoryTab() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<StatutorySettings[]>([]);
  const [editing, setEditing] = useState<StatutorySettings | null>(null);
  const [showModal, setShowModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetchStatutorySettings();
    setSettings(r.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => { setEditing(null); setShowModal(true); }}><Plus size={16} /> Add Year Settings</Button>
      </div>
      {settings.length === 0 ? (
        <Card><EmptyState icon={<Settings size={48} />} title="No statutory settings" message="Add year-specific tax settings for payroll calculations" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50"><tr className="text-left text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">Year</th>
                <th className="px-4 py-3 font-medium text-right">NSSF Rate</th>
                <th className="px-4 py-3 font-medium text-right">SHIF Rate</th>
                <th className="px-4 py-3 font-medium text-right">Housing Levy</th>
                <th className="px-4 py-3 font-medium text-right">Personal Relief</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr></thead>
              <tbody>
                {settings.map((s) => (
                  <tr key={s.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">{s.year}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{(s.nssf_rate * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 text-right text-slate-600">{(s.shif_rate * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 text-right text-slate-600">{(s.housing_levy_rate * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3 text-right text-slate-600">{s.personal_relief.toLocaleString()}</td>
                    <td className="px-4 py-3"><Badge color={s.is_active ? 'green' : 'slate'}>{s.is_active ? 'Active' : 'Inactive'}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { setEditing(s); setShowModal(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Pencil size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {showModal && <StatutoryModal settings={editing} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
    </div>
  );
}

function StatutoryModal({ settings, onClose, onSaved }: { settings: StatutorySettings | null; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    year: settings?.year ?? new Date().getFullYear(), nssf_rate: settings?.nssf_rate ?? 0.06, nssf_max: settings?.nssf_max ?? 1080,
    shif_rate: settings?.shif_rate ?? 0.0275, shif_min: settings?.shif_min ?? 300, housing_levy_rate: settings?.housing_levy_rate ?? 0.015,
    housing_levy_max: settings?.housing_levy_max ?? null, personal_relief: settings?.personal_relief ?? 2400, insurance_relief: settings?.insurance_relief ?? 0,
    paye_band_1_limit: settings?.paye_band_1_limit ?? 24000, paye_band_1_rate: settings?.paye_band_1_rate ?? 0.10,
    paye_band_2_limit: settings?.paye_band_2_limit ?? 32333, paye_band_2_rate: settings?.paye_band_2_rate ?? 0.25,
    paye_band_3_limit: settings?.paye_band_3_limit ?? 500000, paye_band_3_rate: settings?.paye_band_3_rate ?? 0.30,
    paye_band_4_rate: settings?.paye_band_4_rate ?? 0.35, is_active: settings?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const data = { ...form, year: Number(form.year) };
    if (settings) await updateStatutorySettings(settings.id, data);
    else await createStatutorySettings(data);
    setSaving(false);
    onSaved();
  };

  const num = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: Number(e.target.value) });

  return (
    <Modal open onClose={onClose} title={settings ? `Edit ${settings.year} Settings` : 'New Statutory Settings'} size="xl">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Year" type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
          <label className="flex items-center gap-2 pt-6">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="rounded border-slate-300" />
            <span className="text-sm text-slate-700">Active for this year</span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Input label="NSSF Rate" type="number" step="0.0001" value={form.nssf_rate} onChange={num('nssf_rate')} />
          <Input label="NSSF Max" type="number" value={form.nssf_max} onChange={num('nssf_max')} />
          <Input label="SHIF Rate" type="number" step="0.0001" value={form.shif_rate} onChange={num('shif_rate')} />
          <Input label="SHIF Min" type="number" value={form.shif_min} onChange={num('shif_min')} />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Input label="Housing Levy Rate" type="number" step="0.0001" value={form.housing_levy_rate} onChange={num('housing_levy_rate')} />
          <Input label="Housing Levy Max" type="number" value={form.housing_levy_max ?? ''} onChange={num('housing_levy_max')} />
          <Input label="Personal Relief" type="number" value={form.personal_relief} onChange={num('personal_relief')} />
          <Input label="Insurance Relief" type="number" value={form.insurance_relief} onChange={num('insurance_relief')} />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Input label="PAYE Band 1 Limit" type="number" value={form.paye_band_1_limit} onChange={num('paye_band_1_limit')} />
          <Input label="Band 1 Rate" type="number" step="0.0001" value={form.paye_band_1_rate} onChange={num('paye_band_1_rate')} />
          <Input label="PAYE Band 2 Limit" type="number" value={form.paye_band_2_limit} onChange={num('paye_band_2_limit')} />
          <Input label="Band 2 Rate" type="number" step="0.0001" value={form.paye_band_2_rate} onChange={num('paye_band_2_rate')} />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Input label="PAYE Band 3 Limit" type="number" value={form.paye_band_3_limit} onChange={num('paye_band_3_limit')} />
          <Input label="Band 3 Rate" type="number" step="0.0001" value={form.paye_band_3_rate} onChange={num('paye_band_3_rate')} />
          <Input label="Band 4 Rate" type="number" step="0.0001" value={form.paye_band_4_rate} onChange={num('paye_band_4_rate')} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.year}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}
