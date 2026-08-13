import { useState, useEffect, useCallback } from 'react';
import { FileSpreadsheet, Printer, Plus, Trash2, Eye } from 'lucide-react';
import { Card, Button, Select, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES } from '@/components/ui';
import { fetchWorkers, fetchP9ByWorker, insertP9Records, deleteP9Record, fetchStatutorySettingsByYear, fetchPayrollItems, fetchPayrollRuns } from '@/lib/db';
import { calcNSSF, calcSHIF, calcHousingLevy, calcPAYE } from '@/lib/payroll';
import type { Worker, P9Record, StatutorySettings, PayrollItem, PayrollRun } from '@/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function P9() {
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [showGenModal, setShowGenModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const w = await fetchWorkers();
    setWorkers(w.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;
  if (selectedWorker) return <P9Detail worker={selectedWorker} onBack={() => setSelectedWorker(null)} />;

  return (
    <div>
      <PageHeader
        title="P9 Forms"
        subtitle="Kenyan P9 tax records per worker"
        action={<Button onClick={() => setShowGenModal(true)}><Plus size={16} /> Generate P9</Button>}
      />

      {workers.length === 0 ? (
        <Card><EmptyState icon={<FileSpreadsheet size={48} />} title="No workers" message="Add workers to generate P9 forms" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Worker</th>
                  <th className="px-4 py-3 font-medium">KRA PIN</th>
                  <th className="px-4 py-3 font-medium">NSSF</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {workers.map((w) => (
                  <tr key={w.id} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">{w.full_name}</td>
                    <td className="px-4 py-3 text-slate-600">{w.kra_pin ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{w.nssf_number ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setSelectedWorker(w)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><Eye size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {showGenModal && <GenerateModal workers={workers} onClose={() => setShowGenModal(false)} onDone={() => setShowGenModal(false)} />}
    </div>
  );
}

function P9Detail({ worker, onBack }: { worker: Worker; onBack: () => void }) {
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<P9Record[]>([]);
  const [year, setYear] = useState(new Date().getFullYear());

  const load = useCallback(async () => {
    setLoading(true);
    const r = await fetchP9ByWorker(worker.id);
    setRecords(r.data ?? []);
    setLoading(false);
  }, [worker.id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  const yearRecords = records.filter((r) => r.year === year).sort((a, b) => (a.month ?? 0) - (b.month ?? 0));

  const printP9 = () => window.print();

  return (
    <div>
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div>
          <button onClick={onBack} className="mb-2 text-sm text-slate-500 hover:text-slate-700">← Back to P9 list</button>
          <h1 className="text-2xl font-bold text-slate-900">P9 — {worker.full_name}</h1>
          <p className="mt-1 text-sm text-slate-500">KRA PIN: {worker.kra_pin ?? '—'} | NSSF: {worker.nssf_number ?? '—'}</p>
        </div>
        <div className="flex gap-2">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-32">
            {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
          <Button variant="secondary" onClick={printP9}><Printer size={16} /> Print</Button>
        </div>
      </div>

      {yearRecords.length === 0 ? (
        <Card><EmptyState icon={<FileSpreadsheet size={48} />} title={`No P9 records for ${year}`} message="Generate P9 records from the P9 page" /></Card>
      ) : (
        <Card className="overflow-hidden p-6">
          <div className="mb-6 text-center">
            <h2 className="text-lg font-bold text-slate-900">P9 FORM — YEAR {year}</h2>
            <p className="text-sm text-slate-500">Employer: Livoxxy Investment and Agency Limited</p>
          </div>
          <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-slate-500">Employee Name:</span> <span className="font-medium text-slate-900">{worker.full_name}</span></div>
            <div><span className="text-slate-500">Employee PIN:</span> <span className="font-medium text-slate-900">{worker.kra_pin ?? '—'}</span></div>
            <div><span className="text-slate-500">NSSF Number:</span> <span className="font-medium text-slate-900">{worker.nssf_number ?? '—'}</span></div>
            <div><span className="text-slate-500">SHIF Number:</span> <span className="font-medium text-slate-900">{worker.shif_number ?? '—'}</span></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-slate-200">
              <thead className="bg-slate-50">
                <tr className="text-center text-xs text-slate-600">
                  <th className="border border-slate-200 px-2 py-2 font-medium">Month</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">Gross Pay</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">Taxable Pay</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">PAYE</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">NSSF</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">SHIF</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">Housing Levy</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">Personal Relief</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">Cum. Taxable</th>
                  <th className="border border-slate-200 px-2 py-2 font-medium">Cum. PAYE</th>
                  {yearRecords.some((r) => r.is_projected) && <th className="border border-slate-200 px-2 py-2 font-medium">Type</th>}
                </tr>
              </thead>
              <tbody>
                {yearRecords.map((r) => (
                  <tr key={r.id} className="text-center">
                    <td className="border border-slate-200 px-2 py-1.5 font-medium text-slate-900">{r.month ? MONTHS[r.month - 1] : 'Annual'}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.gross_pay)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.taxable_pay)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.paye)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.nssf)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.shif)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.housing_levy)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.personal_relief)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.cumulative_taxable)}</td>
                    <td className="border border-slate-200 px-2 py-1.5 text-slate-600">{formatKES(r.cumulative_paye)}</td>
                    {yearRecords.some((x) => x.is_projected) && <td className="border border-slate-200 px-2 py-1.5">{r.is_projected ? <Badge color="amber">Draft</Badge> : <Badge color="green">Actual</Badge>}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-slate-400">Note: The final P9 layout should be validated against an official KRA sample or accountant guidance.</p>
        </Card>
      )}
    </div>
  );
}

function GenerateModal({ workers, onClose, onDone }: { workers: Worker[]; onClose: () => void; onDone: () => void }) {
  const [workerId, setWorkerId] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [projected, setProjected] = useState(false);
  const [generating, setGenerating] = useState(false);

  const generate = async () => {
    setGenerating(true);
    const s = await fetchStatutorySettingsByYear(year);
    const statutory = s.data as StatutorySettings;
    if (!statutory) { alert(`No statutory settings found for ${year}. Please add them in Settings first.`); setGenerating(false); return; }

    const runs = await fetchPayrollRuns();
    const allRuns = runs.data ?? [];
    const workerRuns = allRuns.filter((r) => r.start_date.startsWith(String(year)) || r.end_date.startsWith(String(year)));

    const monthlyData: Record<number, { gross: number; nssf: number; shif: number; housing: number; paye: number }> = {};
    for (let m = 0; m < 12; m++) monthlyData[m] = { gross: 0, nssf: 0, shif: 0, housing: 0, paye: 0 };

    for (const run of workerRuns) {
      const items = await fetchPayrollItems(run.id);
      const wItem = (items.data ?? []).find((i) => i.worker_id === workerId);
      if (!wItem) continue;
      const month = new Date(run.end_date).getMonth();
      monthlyData[month].gross += wItem.gross_pay;
      monthlyData[month].nssf += wItem.nssf;
      monthlyData[month].shif += wItem.shif;
      monthlyData[month].housing += wItem.housing_levy;
      monthlyData[month].paye += wItem.paye;
    }

    let cumGross = 0, cumTaxable = 0, cumPAYE = 0, cumNSSF = 0, cumSHIF = 0, cumHousing = 0;
    const records: Partial<P9Record>[] = [];
    for (let m = 0; m < 12; m++) {
      const d = monthlyData[m];
      if (d.gross === 0 && !projected) continue;
      const nssf = d.nssf || calcNSSF(d.gross, statutory);
      const shif = d.shif || calcSHIF(d.gross, statutory);
      const housing = d.housing || calcHousingLevy(d.gross, statutory);
      const taxable = Math.max(d.gross - nssf, 0);
      const paye = d.paye || calcPAYE(taxable, statutory);
      cumGross += d.gross; cumTaxable += taxable; cumPAYE += paye; cumNSSF += nssf; cumSHIF += shif; cumHousing += housing;
      records.push({
        worker_id: workerId, year, month: m + 1, is_projected: projected,
        gross_pay: d.gross, taxable_pay: taxable, paye, nssf, shif, housing_levy: housing,
        personal_relief: statutory.personal_relief, insurance_relief: statutory.insurance_relief,
        cumulative_gross: cumGross, cumulative_taxable: cumTaxable, cumulative_paye: cumPAYE,
        cumulative_nssf: cumNSSF, cumulative_shif: cumSHIF, cumulative_housing: cumHousing,
      });
    }

    if (records.length > 0) await insertP9Records(records);
    setGenerating(false);
    onDone();
  };

  return (
    <Modal open onClose={onClose} title="Generate P9 Records">
      <div className="space-y-4">
        <Select label="Worker" value={workerId} onChange={(e) => setWorkerId(e.target.value)}>
          <option value="">Select worker...</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
        </Select>
        <Select label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map((y) => <option key={y} value={y}>{y}</option>)}
        </Select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={projected} onChange={(e) => setProjected(e.target.checked)} className="rounded border-slate-300" />
          <span className="text-sm text-slate-700">Mark as projected/draft (for future months)</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={generate} disabled={generating || !workerId}>{generating ? 'Generating...' : 'Generate'}</Button>
        </div>
      </div>
    </Modal>
  );
}
