import { useState, useEffect, useCallback } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { Card, Button, Select, Badge, Spinner, PageHeader, EmptyState } from '@/components/ui';
import { fetchWorkers, fetchAttendance, bulkUpsertAttendance } from '@/lib/db';
import { useRole } from '@/context/RoleContext';
import type { Worker, Attendance, AttendanceStatus } from '@/types';

export default function AttendancePage() {
  const { role } = useRole();
  const [loading, setLoading] = useState(true);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterClient, setFilterClient] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [w, a] = await Promise.all([fetchWorkers(), fetchAttendance(date, date)]);
    setWorkers(w.data ?? []);
    setAttendance(a.data ?? []);
    setDirty(false);
    setLoading(false);
  }, [date]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  const activeWorkers = workers.filter((w) => w.is_active && (!filterClient || w.client_id === filterClient));
  const attMap = new Map(attendance.map((a) => [a.worker_id, a]));

  const setStatus = (workerId: string, status: AttendanceStatus) => {
    const existing = attMap.get(workerId);
    const row = {
      worker_id: workerId, date, status,
      time_in: existing?.time_in ?? null, time_out: existing?.time_out ?? null,
      hours_worked: existing?.hours_worked ?? null, logged_by: role,
    };
    setAttendance((prev) => {
      const filtered = prev.filter((a) => a.worker_id !== workerId);
      return [{ ...row, id: existing?.id ?? '', created_at: existing?.created_at ?? new Date().toISOString() } as Attendance, ...filtered];
    });
    attMap.set(workerId, { ...row, id: existing?.id ?? '' } as Attendance);
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    const rows = activeWorkers
      .map((w) => attMap.get(w.id))
      .filter((a): a is Attendance => !!a)
      .map((a) => ({
        worker_id: a.worker_id, date: a.date, status: a.status,
        time_in: a.time_in, time_out: a.time_out, hours_worked: a.hours_worked, logged_by: a.logged_by,
      }));
    await bulkUpsertAttendance(rows);
    setSaving(false);
    setDirty(false);
    load();
  };

  const shiftDate = (days: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().slice(0, 10));
  };

  const statusActiveClasses: Record<AttendanceStatus, string> = {
    present: 'bg-green-100 text-green-700 ring-1 ring-green-300',
    approved_leave: 'bg-blue-100 text-blue-700 ring-1 ring-blue-300',
    scheduled_off: 'bg-slate-100 text-slate-600 ring-1 ring-slate-300',
    absent: 'bg-red-100 text-red-700 ring-1 ring-red-300',
    half_day: 'bg-amber-100 text-amber-700 ring-1 ring-amber-300',
  };

  const clients = [...new Set(workers.map((w) => w.client?.id).filter(Boolean))] as string[];
  const clientMap = new Map(workers.map((w) => [w.client?.id ?? '', w.client?.name ?? '']).filter(([, n]) => n));

  return (
    <div>
      <PageHeader
        title="Attendance"
        subtitle="Log daily attendance for workers at client sites"
        action={
          <Button onClick={save} disabled={!dirty || saving}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save'}
          </Button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => shiftDate(-1)}><ChevronLeft size={16} /></Button>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
            <Button variant="secondary" size="sm" onClick={() => shiftDate(1)}><ChevronRight size={16} /></Button>
          </div>
          <Select value={filterClient} onChange={(e) => setFilterClient(e.target.value)} className="sm:w-56">
            <option value="">All clients</option>
            {clients.map((id) => <option key={id} value={id}>{clientMap.get(id)}</option>)}
          </Select>
        </div>
      </Card>

      {activeWorkers.length === 0 ? (
        <Card><EmptyState icon={<CalendarCheck size={48} />} title="No active workers" message="Add workers or adjust filters" /></Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr className="text-left text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Worker</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {activeWorkers.map((w) => {
                  const a = attMap.get(w.id);
                  const status = (a?.status ?? null) as AttendanceStatus | null;
                  return (
                    <tr key={w.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{w.full_name}</div>
                        <div className="text-xs text-slate-400">{w.labour_category?.name}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{w.client?.name ?? '—'}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {(['present', 'half_day', 'absent', 'approved_leave', 'scheduled_off'] as AttendanceStatus[]).map((s) => (
                            <button
                              key={s}
                              onClick={() => setStatus(w.id, s)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${status === s ? statusActiveClasses[s] : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                            >
                              {s.replace('_', ' ')}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
