import { supabase } from './supabase';
import type {
  BankAccount, Client, Contract, LabourCategory, Worker, Attendance,
  LeaveRequest, Advance, PayrollRun, PayrollItem, WorkerPayment,
  Invoice, InvoicePayment, StatutorySettings, P9Record, AuditLog,
} from '@/types';

export async function logAudit(entity: string, entityId: string | null, action: string, performedBy: string, details?: Record<string, unknown>) {
  await supabase.from('audit_log').insert({
    entity, entity_id: entityId, action, performed_by: performedBy, details: details ?? null,
  });
}

// ---- Bank Accounts ----
export const fetchBankAccounts = () =>
  supabase.from('bank_accounts').select('*').order('created_at', { ascending: false }).returns<BankAccount[]>();

export const createBankAccount = (data: Partial<BankAccount>) =>
  supabase.from('bank_accounts').insert(data).select().single();

export const updateBankAccount = (id: string, data: Partial<BankAccount>) =>
  supabase.from('bank_accounts').update(data).eq('id', id).select().single();

export const deleteBankAccount = (id: string) =>
  supabase.from('bank_accounts').delete().eq('id', id);

// ---- Clients ----
export const fetchClients = () =>
  supabase.from('clients').select('*').order('created_at', { ascending: false }).returns<Client[]>();

export const createClient = (data: Partial<Client>) =>
  supabase.from('clients').insert(data).select().single();

export const updateClient = (id: string, data: Partial<Client>) =>
  supabase.from('clients').update(data).eq('id', id).select().single();

export const deleteClient = (id: string) =>
  supabase.from('clients').delete().eq('id', id);

// ---- Contracts ----
export const fetchContracts = () =>
  supabase.from('contracts').select('*, client(*)').order('created_at', { ascending: false }).returns<Contract[]>();

export const fetchContractsByClient = (clientId: string) =>
  supabase.from('contracts').select('*').eq('client_id', clientId).returns<Contract[]>();

export const createContract = (data: Partial<Contract>) =>
  supabase.from('contracts').insert(data).select().single();

export const updateContract = (id: string, data: Partial<Contract>) =>
  supabase.from('contracts').update(data).eq('id', id).select().single();

export const deleteContract = (id: string) =>
  supabase.from('contracts').delete().eq('id', id);

// ---- Labour Categories ----
export const fetchLabourCategories = () =>
  supabase.from('labour_categories').select('*').order('name').returns<LabourCategory[]>();

export const createLabourCategory = (data: Partial<LabourCategory>) =>
  supabase.from('labour_categories').insert(data).select().single();

// ---- Workers ----
export const fetchWorkers = () =>
  supabase.from('workers').select('*, labour_category(*), client(*), bank_account(*)').order('created_at', { ascending: false }).returns<Worker[]>();

export const fetchWorker = (id: string) =>
  supabase.from('workers').select('*, labour_category(*), client(*), bank_account(*)').eq('id', id).maybeSingle();

export const createWorker = (data: Partial<Worker>) =>
  supabase.from('workers').insert(data).select().single();

export const updateWorker = (id: string, data: Partial<Worker>) =>
  supabase.from('workers').update(data).eq('id', id).select().single();

export const deleteWorker = (id: string) =>
  supabase.from('workers').delete().eq('id', id);

// ---- Attendance ----
export const fetchAttendance = (startDate: string, endDate: string) =>
  supabase.from('attendance').select('*, worker(*)').gte('date', startDate).lte('date', endDate).order('date').returns<Attendance[]>();

export const fetchAttendanceByWorker = (workerId: string, startDate: string, endDate: string) =>
  supabase.from('attendance').select('*').eq('worker_id', workerId).gte('date', startDate).lte('date', endDate).order('date').returns<Attendance[]>();

export const upsertAttendance = (data: Partial<Attendance>) =>
  supabase.from('attendance').upsert(data, { onConflict: 'worker_id,date' }).select().single();

export const bulkUpsertAttendance = (rows: Partial<Attendance>[]) =>
  supabase.from('attendance').upsert(rows, { onConflict: 'worker_id,date' });

export const deleteAttendance = (id: string) =>
  supabase.from('attendance').delete().eq('id', id);

// ---- Leave Requests ----
export const fetchLeaveRequests = () =>
  supabase.from('leave_requests').select('*, worker(*)').order('created_at', { ascending: false }).returns<LeaveRequest[]>();

export const createLeaveRequest = (data: Partial<LeaveRequest>) =>
  supabase.from('leave_requests').insert(data).select().single();

export const updateLeaveRequest = (id: string, data: Partial<LeaveRequest>) =>
  supabase.from('leave_requests').update(data).eq('id', id).select().single();

// ---- Advances ----
export const fetchAdvances = () =>
  supabase.from('advances').select('*, worker(*)').order('created_at', { ascending: false }).returns<Advance[]>();

export const createAdvance = (data: Partial<Advance>) =>
  supabase.from('advances').insert(data).select().single();

export const updateAdvance = (id: string, data: Partial<Advance>) =>
  supabase.from('advances').update(data).eq('id', id).select().single();

// ---- Payroll ----
export const fetchPayrollRuns = () =>
  supabase.from('payroll_runs').select('*').order('created_at', { ascending: false }).returns<PayrollRun[]>();

export const fetchPayrollRun = (id: string) =>
  supabase.from('payroll_runs').select('*').eq('id', id).maybeSingle();

export const fetchPayrollItems = (runId: string) =>
  supabase.from('payroll_items').select('*, worker(*)').eq('payroll_run_id', runId).order('created_at').returns<PayrollItem[]>();

export const createPayrollRun = (data: Partial<PayrollRun>) =>
  supabase.from('payroll_runs').insert(data).select().single();

export const updatePayrollRun = (id: string, data: Partial<PayrollRun>) =>
  supabase.from('payroll_runs').update(data).eq('id', id).select().single();

export const insertPayrollItems = (rows: Partial<PayrollItem>[]) =>
  supabase.from('payroll_items').insert(rows);

export const deletePayrollRun = (id: string) =>
  supabase.from('payroll_runs').delete().eq('id', id);

// ---- Worker Payments ----
export const fetchWorkerPayments = () =>
  supabase.from('worker_payments').select('*, worker(*), bank_account(*)').order('payment_date', { ascending: false }).returns<WorkerPayment[]>();

export const fetchWorkerPaymentsByWorker = (workerId: string) =>
  supabase.from('worker_payments').select('*').eq('worker_id', workerId).order('payment_date', { ascending: false }).returns<WorkerPayment[]>();

export const createWorkerPayment = (data: Partial<WorkerPayment>) =>
  supabase.from('worker_payments').insert(data).select().single();

export const updateWorkerPayment = (id: string, data: Partial<WorkerPayment>) =>
  supabase.from('worker_payments').update(data).eq('id', id).select().single();

export const deleteWorkerPayment = (id: string) =>
  supabase.from('worker_payments').delete().eq('id', id);

// ---- Invoices ----
export const fetchInvoices = () =>
  supabase.from('invoices').select('*, client(*), contract(*)').order('created_at', { ascending: false }).returns<Invoice[]>();

export const fetchInvoice = (id: string) =>
  supabase.from('invoices').select('*, client(*), contract(*)').eq('id', id).maybeSingle();

export const createInvoice = (data: Partial<Invoice>) =>
  supabase.from('invoices').insert(data).select().single();

export const updateInvoice = (id: string, data: Partial<Invoice>) =>
  supabase.from('invoices').update(data).eq('id', id).select().single();

export const deleteInvoice = (id: string) =>
  supabase.from('invoices').delete().eq('id', id);

export const fetchInvoicePayments = (invoiceId: string) =>
  supabase.from('invoice_payments').select('*').eq('invoice_id', invoiceId).order('payment_date').returns<InvoicePayment[]>();

export const createInvoicePayment = (data: Partial<InvoicePayment>) =>
  supabase.from('invoice_payments').insert(data).select().single();

// ---- Statutory Settings ----
export const fetchStatutorySettings = () =>
  supabase.from('statutory_settings').select('*').order('year', { ascending: false }).returns<StatutorySettings[]>();

export const fetchStatutorySettingsByYear = (year: number) =>
  supabase.from('statutory_settings').select('*').eq('year', year).maybeSingle();

export const createStatutorySettings = (data: Partial<StatutorySettings>) =>
  supabase.from('statutory_settings').insert(data).select().single();

export const updateStatutorySettings = (id: string, data: Partial<StatutorySettings>) =>
  supabase.from('statutory_settings').update(data).eq('id', id).select().single();

// ---- P9 ----
export const fetchP9Records = () =>
  supabase.from('p9_records').select('*, worker(*)').order('year', { ascending: false }).returns<P9Record[]>();

export const fetchP9ByWorker = (workerId: string) =>
  supabase.from('p9_records').select('*').eq('worker_id', workerId).order('year', { ascending: false }).returns<P9Record[]>();

export const insertP9Records = (rows: Partial<P9Record>[]) =>
  supabase.from('p9_records').upsert(rows, { onConflict: 'worker_id,year,month' });

export const deleteP9Record = (id: string) =>
  supabase.from('p9_records').delete().eq('id', id);

// ---- Audit ----
export const fetchAuditLog = () =>
  supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(200).returns<AuditLog[]>();
