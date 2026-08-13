import { useState, useEffect, useCallback } from 'react';
import { Plus, Wallet, Check, X, MessageSquare } from 'lucide-react';
import { Card, Button, Input, Select, Textarea, Modal, Badge, Spinner, PageHeader, EmptyState, formatKES, formatDate } from '@/components/ui';
import { fetchAdvances, createAdvance, updateAdvance, fetchWorkers } from '@/lib/db';
import { useRole } from '@/context/RoleContext';
import { logAudit } from '@/lib/db';
import type { Advance, Worker, AdvanceType, ApprovalStatus } from '@/types';

export default function Advances() {
  const { role } = useRole();
  const [loading, setLoading] = useState(true);
  const [advances, setAdvances] = useState<Advance[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    const [a, w] = await Promise.all([fetchAdvances(), fetchWorkers()]);
    setAdvances(a.data ?? []);
    setWorkers(w.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <Spinner />;

  const filtered = advances.filter((a) => {
    if (filter === 'pending') return a.admin_status === 'pending' || a.client_status === 'pending';
    if (filter === 'approved') return a.admin_status === 'approved' && a.client_status === 'approved';
    if (filter === 'rejected') return a.admin_status === 'rejected' || a.client_status === 'rejected';
    return true;
  });

  const approveAdmin = async (a: Advance) => {
    await updateAdvance(a.id, { admin_status: 'approved', admin_approved_by: role, admin_approved_at: new Date().toISOString() });
    await logAudit('advance', a.id, 'admin_approved', role);
    load();
  };
  const rejectAdmin = async (a: Advance) => {
    await updateAdvance(a.id, { admin_status: 'rejected', admin_approved_by: role, admin_approved_at: new Date().toISOString() });
    await logAudit('advance', a.id, 'admin_rejected', role);
    load();
  };
  const approveClient = async (a: Advance, note: string) => {
    await updateAdvance(a.id, { client_status: 'approved', client_approved_by: role, client_approved_at: new Date().toISOString(), client_approval_note: note });
    await logAudit('advance', a.id, 'client_approved', role, { note });
    load();
  };
  const rejectClient = async (a: Advance, note: string) => {
    await updateAdvance(a.id, { client_status: 'rejected', client_approved_by: role, client_approved_at: new Date().toISOString(), client_approval_note: note });
    await logAudit('advance', a.id, 'client_rejected', role, { note });
    load();
  };
  const markPaid = async (a: Advance) => {
    await updateAdvance(a.id, { is_paid: true, paid_date: new Date().toISOString().slice(0, 10) });
    await logAudit('advance', a.id, 'marked_paid', role);
    load();
  };

  return (
    <div>
      <PageHeader
        title="Advances"
        subtitle="Worker advances with dual approval (Livoxxy Admin + Client)"
        action={<Button onClick={() => setShowModal(true)}><Plus size={16} /> New Advance</Button>}
      />

      <div className="mb-4 flex gap-2">
        {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
          <Button key={f} variant={filter === f ? 'primary' : 'secondary'} size="sm" onClick={() => setFilter(f)} className="capitalize">{f}</Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState icon={<Wallet size={48} />} title="No advances" message="Create an advance request to get started" /></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{a.worker?.full_name ?? 'Unknown'}</h3>
                    <Badge color={a.advance_type === 'standard' ? 'blue' : 'amber'}>{a.advance_type === 'standard' ? 'Standard' : 'Ad-hoc'}</Badge>
                  </div>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{formatKES(a.amount)}</p>
                  {a.reason && <p className="mt-1 text-sm text-slate-500">{a.reason}</p>}
                  <p className="mt-1 text-xs text-slate-400">Requested: {formatDate(a.request_date)}</p>
                </div>
                <div className="flex flex-col gap-2 sm:w-64">
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-xs font-medium text-slate-500">Admin Approval</span>
                    <ApprovalBadge status={a.admin_status} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-xs font-medium text-slate-500">Client Approval</span>
                    <ApprovalBadge status={a.client_status} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-xs font-medium text-slate-500">Payment Status</span>
                    <Badge color={a.is_paid ? 'green' : 'slate'}>{a.is_paid ? 'Paid' : 'Unpaid'}</Badge>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {a.admin_status === 'pending' && (
                  <>
                    <Button size="sm" variant="success" onClick={() => approveAdmin(a)}><Check size={14} /> Approve (Admin)</Button>
                    <Button size="sm" variant="danger" onClick={() => rejectAdmin(a)}><X size={14} /> Reject (Admin)</Button>
                  </>
                )}
                {a.admin_status === 'approved' && a.client_status === 'pending' && (
                  <>
                    <Button size="sm" variant="success" onClick={() => { const note = prompt('Client approval note (e.g. confirmed via WhatsApp):'); if (note !== null) approveClient(a, note); }}><Check size={14} /> Record Client Approval</Button>
                    <Button size="sm" variant="danger" onClick={() => { const note = prompt('Reason for client rejection:'); if (note !== null) rejectClient(a, note); }}><X size={14} /> Record Client Rejection</Button>
                  </>
                )}
                {a.admin_status === 'approved' && a.client_status === 'approved' && !a.is_paid && (
                  <Button size="sm" variant="primary" onClick={() => markPaid(a)}><Check size={14} /> Mark as Paid</Button>
                )}
                {a.client_approval_note && (
                  <span className="flex items-center gap-1 text-xs text-slate-400"><MessageSquare size={12} /> {a.client_approval_note}</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {showModal && <AdvanceModal workers={workers} onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load(); }} />}
    </div>
  );
}

function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  const colors = { pending: 'amber', approved: 'green', rejected: 'red' } as const;
  return <Badge color={colors[status]}>{status}</Badge>;
}

function AdvanceModal({ workers, onClose, onSaved }: { workers: Worker[]; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ worker_id: '', amount: 0, advance_type: 'standard' as AdvanceType, request_date: new Date().toISOString().slice(0, 10), reason: '' });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await createAdvance({ ...form, amount: Number(form.amount) });
    setSaving(false);
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title="New Advance">
      <div className="space-y-4">
        <Select label="Worker" value={form.worker_id} onChange={(e) => setForm({ ...form, worker_id: e.target.value })}>
          <option value="">Select worker...</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
        </Select>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Amount (KES)" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
          <Select label="Type" value={form.advance_type} onChange={(e) => setForm({ ...form, advance_type: e.target.value as AdvanceType })}>
            <option value="standard">Standard (mid-month)</option>
            <option value="ad_hoc">Ad-hoc (requested)</option>
          </Select>
        </div>
        <Input label="Request Date" type="date" value={form.request_date} onChange={(e) => setForm({ ...form, request_date: e.target.value })} />
        <Textarea label="Reason" rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving || !form.worker_id || !form.amount}>{saving ? 'Saving...' : 'Save'}</Button>
        </div>
      </div>
    </Modal>
  );
}
