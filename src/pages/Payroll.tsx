import { useState, useEffect, useCallback } from 'react';
import { Calculator, Plus, Trash2, FileText, Lock } from 'lucide-react';
import { Card, Button, Input, Select, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES, formatDate } from '@/components/ui';
import { fetchWorkers, fetchPayrollRuns, createPayrollRun, fetchPayrollItems, insertPayrollItems, updatePayrollRun, deletePayrollRun, fetchAttendance, fetchAdvances, fetchStatutorySettingsByYear, fetchContracts } from '@/lib/db';
import { computePayrollLine, type PayrollLine } from '@/lib/payroll';
import type { Worker, PayrollRun, Advance, StatutorySettings, Contract, Attendance } from '@/types';

export default function Payroll() {
  const [loading, setLoading] = useState(true);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetchPayrollRuns();
    setRuns(r.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  if (selectedRun) return <PayrollDetail run={selectedRun} onBack={() => { setSelectedRun(null); load(); }} />;

  return (
    <div>
      <PageHeader
        title="Payroll"
        subtitle="Calculate and finalize payroll runs"
        action={<Button onClick={() => setShowModal(true)}><Plus size={16} /> New Payroll Run</Button>}
      />

      {runs.length === 0 ? (
        <Card><EmptyState icon={<Calculator size={48} />} title="No payroll runs yet" message="Create a payroll run to calculate wages for a date range" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Description</th>
                  <th className="px-4 py-3 font-medium">Period</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50" onClick={() => setSelectedRun(r)}>
                    <td className="px-4 py-3 font-medium text-slate-900">{r.description || 'Untitled run'}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(r.start_date)} → {formatDate(r.end_date)}</td>
                    <td className="px-4 py-3"><Badge color={r.status === 'finalized' ? 'green' : 'amber'}>{r.status}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={(e) => { e.stopPropagation(); if (confirm('Delete this payroll run?')) { deletePayrollRun(r.id).then(() => load()); } }} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showModal && <NewRunModal onClose={() => setShowModal(false)} onCreated={(run) => { setShowModal(false); setSelectedRun(run); }} />}
    </div>
  );
}

function NewRunModal({ onClose, onCreated }: { onClose: () => void; onCreated: (run: PayrollRun) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
  const [form, setForm] = useState({ start_date: firstOfMonth, end_date: today, description: '' });
  const [saving, setSaving] = useState(false);

  const create = async () => {
    setSaving(true);
    const { data } = await createPayrollRun(form);
    setSaving(false);
    if (data) onCreated(data as PayrollRun);
  };

  return (
    <Modal open onClose={onClose} title="New Payroll Run">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Start Date" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          <Input label="End Date" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
        </div>
        <Input label="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. January 2026 Payroll" />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={create} disabled={saving || !form.start_date || !form.end_date}>{saving ? 'Creating...' : 'Create & Calculate'}</Button>
        </div>
      </div>
    </Modal>
  );
}

function PayrollDetail({ run, onBack }: { run: PayrollRun; onBack: () => void }) {
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<PayrollLine[]>([]);
  const [items, setItems] = useState<Record<string, { allowances: number; custom_deductions: number; overtime_hours: number }>>({});

  const calculate = useCallback(async () => {
    setLoading(true);
    const [wRes, attRes, advRes, sRes, cRes] = await Promise.all([
      fetchWorkers(), fetchAttendance(run.start_date, run.end_date),
      fetchAdvances(), fetchStatutorySettingsByYear(new Date(run.end_date).getFullYear()),
      fetchContracts(),
    ]);
    const workers = (wRes.data ?? []).filter((w) => w.is_active);
    const attendance = attRes.data ?? [];
    const advances = advRes.data ?? [];
    const statutory = sRes.data as StatutorySettings;
    const contracts = cRes.data ?? [];
    const contractMap = new Map(contracts.map((c) => [c.id, c]));

    const computed = workers.map((w) => {
      const wAtt = attendance.filter((a) => a.worker_id === w.id);
      const wAdv = advances.filter((a) => a.worker_id === w.id);
      const contract = w.contract_id ? contractMap.get(w.contract_id) ?? null : null;
      const overrides = items[w.id] ?? { allowances: 0, custom_deductions: 0, overtime_hours: 0 };
      return computePayrollLine({ worker: w, contract, attendance: wAtt, advances: wAdv, statutory, ...overrides });
    });
    setLines(computed);
    setLoading(false);
  }, [run, items]);

  useEffect(() => { calculate(); }, [calculate]);

  const save = async () => {
    setLoading(true);
    await insertPayrollItems(lines.map((l) => ({
      payroll_run_id: run.id, worker_id: l.worker.id, days_worked: l.daysWorked,
      basic_pay: l.basicPay, overtime_hours: l.overtimeHours, overtime_pay: l.overtimePay,
      allowances: l.allowances, custom_deductions: l.customDeductions, advance_deduction: l.advanceDeduction,
      paye: l.paye, nssf: l.nssf, shif: l.shif, housing_levy: l.housingLevy,
      gross_pay: l.grossPay, total_deductions: l.totalDeductions, net_pay: l.netPay,
    })));
    setLoading(false);
    onBack();
  };

  const finalize = async () => {
    await save();
    await updatePayrollRun(run.id, { status: 'finalized', finalized_at: new Date().toISOString() });
    onBack();
  };

  const totalGross = lines.reduce((s, l) => s + l.grossPay, 0);
  const totalNet = lines.reduce((s, l) => s + l.netPay, 0);
  const totalDeductions = lines.reduce((s, l) => s + l.totalDeductions, 0);

  if (loading) return <Spinner />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <button onClick={onBack} className="mb-2 text-sm text-slate-500 hover:text-slate-700">← Back to payroll runs</button>
          <h1 className="text-2xl font-bold text-slate-900">{run.description || 'Payroll Run'}</h1>
          <p className="mt-1 text-sm text-slate-500">{formatDate(run.start_date)} → {formatDate(run.end_date)}</p>
        </div>
        <div className="flex gap-2">
          {run.status !== 'finalized' && (
            <>
              <Button variant="secondary" onClick={save}><FileText size={16} /> Save Draft</Button>
              <Button variant="success" onClick={finalize}><Lock size={16} /> Finalize</Button>
            </>
          )}
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4"><p className="text-sm text-slate-500">Total Gross</p><p className="mt-1 text-xl font-bold text-slate-900">{formatKES(totalGross)}</p></Card>
        <Card className="p-4"><p className="text-sm text-slate-500">Total Deductions</p><p className="mt-1 text-xl font-bold text-red-600">{formatKES(totalDeductions)}</p></Card>
        <Card className="p-4"><p className="text-sm text-slate-500">Total Net Pay</p><p className="mt-1 text-xl font-bold text-emerald-600">{formatKES(totalNet)}</p></Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs text-slate-500">
                <th className="px-3 py-3 font-medium">Worker</th>
                <th className="px-3 py-3 font-medium text-right">Days</th>
                <th className="px-3 py-3 font-medium text-right">Basic</th>
                <th className="px-3 py-3 font-medium text-right">OT Pay</th>
                <th className="px-3 py-3 font-medium text-right">Allow.</th>
                <th className="px-3 py-3 font-medium text-right">Adv. Ded.</th>
                <th className="px-3 py-3 font-medium text-right">PAYE</th>
                <th className="px-3 py-3 font-medium text-right">NSSF</th>
                <th className="px-3 py-3 font-medium text-right">SHIF</th>
                <th className="px-3 py-3 font-medium text-right">Housing</th>
                <th className="px-3 py-3 font-medium text-right">Net Pay</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l) => (
                <tr key={l.worker.id} className="border-t border-slate-100">
                  <td className="px-3 py-2.5 font-medium text-slate-900">{l.worker.full_name}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{l.daysWorked}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatKES(l.basicPay)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{formatKES(l.overtimePay)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <input type="number" value={items[l.worker.id]?.allowances ?? 0} onChange={(e) => setItems({ ...items, [l.worker.id]: { ...items[l.worker.id] ?? { allowances: 0, custom_deductions: 0, overtime_hours: 0 }, allowances: Number(e.target.value) } })} className="w-20 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs" />
                  </td>
                  <td className="px-3 py-2.5 text-right text-red-600">{formatKES(l.advanceDeduction)}</td>
                  <td className="px-3 py-2.5 text-right text-red-600">{formatKES(l.paye)}</td>
                  <td className="px-3 py-2.5 text-right text-red-600">{formatKES(l.nssf)}</td>
                  <td className="px-3 py-2.5 text-right text-red-600">{formatKES(l.shif)}</td>
                  <td className="px-3 py-2.5 text-right text-red-600">{formatKES(l.housingLevy)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold text-emerald-600">{formatKES(l.netPay)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
