export type BillingType = 'per_day' | 'per_hour' | 'flat_monthly';
export type AttendanceStatus = 'present' | 'absent' | 'approved_leave' | 'scheduled_off' | 'half_day';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';
export type AdvanceType = 'standard' | 'ad_hoc';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';
export type PaymentType = 'wage' | 'advance' | 'final_settlement';
export type InvoiceStatus = 'pending' | 'partial' | 'paid' | 'overdue';
export type PayrollStatus = 'draft' | 'finalized';

export interface BankAccount {
  id: string;
  name: string;
  bank_name: string;
  account_number: string | null;
  currency: string;
  is_active: boolean;
  created_at: string;
}

export interface Client {
  id: string;
  name: string;
  contact_person: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  address: string | null;
  kra_pin: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Contract {
  id: string;
  client_id: string;
  name: string;
  billing_type: BillingType;
  rate: number;
  start_date: string | null;
  end_date: string | null;
  renewal_flag: boolean;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  client?: Client;
}

export interface LabourCategory {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Worker {
  id: string;
  full_name: string;
  national_id: string | null;
  kra_pin: string | null;
  nssf_number: string | null;
  shif_number: string | null;
  phone_number: string | null;
  next_of_kin: string | null;
  next_of_kin_phone: string | null;
  labour_category_id: string | null;
  client_id: string | null;
  contract_id: string | null;
  bank_account_id: string | null;
  base_pay_rate: number;
  off_day_entitlement: number;
  payment_method: string;
  is_active: boolean;
  exit_date: string | null;
  created_at: string;
  labour_category?: LabourCategory;
  client?: Client;
  bank_account?: BankAccount;
}

export interface Attendance {
  id: string;
  worker_id: string;
  date: string;
  status: AttendanceStatus;
  time_in: string | null;
  time_out: string | null;
  hours_worked: number | null;
  notes: string | null;
  logged_by: string | null;
  created_at: string;
  worker?: Worker;
}

export interface LeaveRequest {
  id: string;
  worker_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: LeaveStatus;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  worker?: Worker;
}

export interface Advance {
  id: string;
  worker_id: string;
  amount: number;
  advance_type: AdvanceType;
  request_date: string;
  reason: string | null;
  admin_status: ApprovalStatus;
  client_status: ApprovalStatus;
  admin_approved_by: string | null;
  admin_approved_at: string | null;
  client_approved_by: string | null;
  client_approved_at: string | null;
  client_approval_note: string | null;
  is_paid: boolean;
  paid_date: string | null;
  created_at: string;
  worker?: Worker;
}

export interface PayrollRun {
  id: string;
  start_date: string;
  end_date: string;
  description: string | null;
  status: PayrollStatus;
  finalized_at: string | null;
  created_at: string;
}

export interface PayrollItem {
  id: string;
  payroll_run_id: string;
  worker_id: string;
  days_worked: number;
  basic_pay: number;
  overtime_hours: number;
  overtime_pay: number;
  allowances: number;
  custom_deductions: number;
  advance_deduction: number;
  paye: number;
  nssf: number;
  shif: number;
  housing_levy: number;
  gross_pay: number;
  total_deductions: number;
  net_pay: number;
  created_at: string;
  worker?: Worker;
}

export interface WorkerPayment {
  id: string;
  worker_id: string;
  amount_owed: number;
  amount_paid: number;
  outstanding_balance: number;
  payment_date: string;
  payment_method: string;
  payment_type: PaymentType;
  bank_account_id: string | null;
  reference: string | null;
  notes: string | null;
  created_at: string;
  worker?: Worker;
  bank_account?: BankAccount;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  client_id: string;
  contract_id: string | null;
  start_date: string | null;
  end_date: string | null;
  billed_amount: number;
  amount_received: number;
  outstanding_balance: number;
  status: InvoiceStatus;
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  created_at: string;
  client?: Client;
  contract?: Contract;
}

export interface InvoicePayment {
  id: string;
  invoice_id: string;
  amount: number;
  payment_date: string;
  method: string | null;
  reference: string | null;
  notes: string | null;
  created_at: string;
}

export interface StatutorySettings {
  id: string;
  year: number;
  nssf_rate: number;
  nssf_max: number;
  shif_rate: number;
  shif_min: number;
  housing_levy_rate: number;
  housing_levy_max: number | null;
  personal_relief: number;
  insurance_relief: number;
  paye_band_1_limit: number;
  paye_band_1_rate: number;
  paye_band_2_limit: number;
  paye_band_2_rate: number;
  paye_band_3_limit: number;
  paye_band_3_rate: number;
  paye_band_4_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface P9Record {
  id: string;
  worker_id: string;
  year: number;
  month: number | null;
  is_projected: boolean;
  gross_pay: number;
  taxable_pay: number;
  paye: number;
  nssf: number;
  shif: number;
  housing_levy: number;
  personal_relief: number;
  insurance_relief: number;
  cumulative_gross: number;
  cumulative_taxable: number;
  cumulative_paye: number;
  cumulative_nssf: number;
  cumulative_shif: number;
  cumulative_housing: number;
  generated_at: string;
  worker?: Worker;
}

export interface AuditLog {
  id: string;
  entity: string;
  entity_id: string | null;
  action: string;
  performed_by: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}
