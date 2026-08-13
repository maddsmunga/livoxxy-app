/*
# Livoxxy Accounts & Payroll — Core Schema

1. Overview
This migration creates the foundational tables for the Livoxxy Accounts & Payroll App,
a single-tenant system (no per-user auth in V1) with an in-app role concept
(Admin / Supervisor) enforced in the frontend. All data is shared across the org.

2. New Tables
- `bank_accounts` — Livoxxy's internal payment bank accounts (e.g. Equity, KCB).
- `clients` — Client companies Livoxxy supplies labour to.
- `contracts` — Contracts under a client, with billing type and rates.
- `labour_categories` — Security, Cleaning, General labour, Skilled trades, etc.
- `workers` — Worker profiles linked to a labour category, client/site, and bank account.
- `attendance` — Daily attendance records per worker with status and optional times.
- `leave_requests` — Leave requests with type, dates, reason, approval status.
- `advances` — Worker advances (standard or ad-hoc) with dual approval (admin + client).
- `payroll_runs` — A payroll calculation over a date range.
- `payroll_items` — Per-worker line items within a payroll run (basic, OT, allowances, deductions, statutory, net).
- `worker_payments` — Payments ledger: amount owed/paid, running balance, method, type, bank account.
- `invoices` — Client invoices generated from attendance + contract billing rules.
- `invoice_payments` — Partial client payments against invoices.
- `statutory_settings` — Year-specific Kenyan statutory settings (PAYE bands, NSSF, SHIF, Housing Levy, reliefs).
- `p9_records` — Generated P9 form records per worker per year (monthly + cumulative).
- `audit_log` — Timestamped audit trail for approvals and financial changes.

3. Security
- RLS enabled on every table.
- Single-tenant: policies allow `anon, authenticated` full CRUD (data is intentionally shared).
- No user_id / auth.uid() ownership — the app has no sign-in screen in V1.

4. Notes
- All monetary columns use numeric(14,2) for currency precision.
- Timestamps default to now().
- Idempotent statements (IF NOT EXISTS) used throughout.
*/

-- =========================================================
-- Bank Accounts (internal Livoxxy payment accounts)
-- =========================================================
CREATE TABLE IF NOT EXISTS bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  bank_name text NOT NULL,
  account_number text,
  currency text NOT NULL DEFAULT 'KES',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- Clients
-- =========================================================
CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact_person text,
  contact_phone text,
  contact_email text,
  address text,
  kra_pin text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- Contracts
-- =========================================================
CREATE TABLE IF NOT EXISTS contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  billing_type text NOT NULL CHECK (billing_type IN ('per_day','per_hour','flat_monthly')),
  rate numeric(14,2) NOT NULL DEFAULT 0,
  start_date date,
  end_date date,
  renewal_flag boolean NOT NULL DEFAULT false,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_contracts_client_id ON contracts(client_id);

-- =========================================================
-- Labour Categories
-- =========================================================
CREATE TABLE IF NOT EXISTS labour_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE labour_categories ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- Workers
-- =========================================================
CREATE TABLE IF NOT EXISTS workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  national_id text,
  kra_pin text,
  nssf_number text,
  shif_number text,
  phone_number text,
  next_of_kin text,
  next_of_kin_phone text,
  labour_category_id uuid REFERENCES labour_categories(id) ON DELETE SET NULL,
  client_id uuid REFERENCES clients(id) ON DELETE SET NULL,
  contract_id uuid REFERENCES contracts(id) ON DELETE SET NULL,
  bank_account_id uuid REFERENCES bank_accounts(id) ON DELETE SET NULL,
  base_pay_rate numeric(14,2) NOT NULL DEFAULT 0,
  off_day_entitlement integer NOT NULL DEFAULT 4,
  payment_method text NOT NULL DEFAULT 'bank',
  is_active boolean NOT NULL DEFAULT true,
  exit_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE workers ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_workers_client_id ON workers(client_id);
CREATE INDEX IF NOT EXISTS idx_workers_labour_category_id ON workers(labour_category_id);
CREATE INDEX IF NOT EXISTS idx_workers_bank_account_id ON workers(bank_account_id);

-- =========================================================
-- Attendance
-- =========================================================
CREATE TABLE IF NOT EXISTS attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present','absent','approved_leave','scheduled_off','half_day')),
  time_in time,
  time_out time,
  hours_worked numeric(5,2),
  notes text,
  logged_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (worker_id, date)
);
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_attendance_worker_id ON attendance(worker_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);

-- =========================================================
-- Leave Requests
-- =========================================================
CREATE TABLE IF NOT EXISTS leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  leave_type text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_leave_requests_worker_id ON leave_requests(worker_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);

-- =========================================================
-- Advances
-- =========================================================
CREATE TABLE IF NOT EXISTS advances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  advance_type text NOT NULL CHECK (advance_type IN ('standard','ad_hoc')),
  request_date date NOT NULL DEFAULT CURRENT_DATE,
  reason text,
  admin_status text NOT NULL DEFAULT 'pending' CHECK (admin_status IN ('pending','approved','rejected')),
  client_status text NOT NULL DEFAULT 'pending' CHECK (client_status IN ('pending','approved','rejected')),
  admin_approved_by text,
  admin_approved_at timestamptz,
  client_approved_by text,
  client_approved_at timestamptz,
  client_approval_note text,
  is_paid boolean NOT NULL DEFAULT false,
  paid_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE advances ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_advances_worker_id ON advances(worker_id);

-- =========================================================
-- Payroll Runs + Items
-- =========================================================
CREATE TABLE IF NOT EXISTS payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  start_date date NOT NULL,
  end_date date NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','finalized')),
  finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS payroll_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id uuid NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  days_worked numeric(6,2) NOT NULL DEFAULT 0,
  basic_pay numeric(14,2) NOT NULL DEFAULT 0,
  overtime_hours numeric(6,2) NOT NULL DEFAULT 0,
  overtime_pay numeric(14,2) NOT NULL DEFAULT 0,
  allowances numeric(14,2) NOT NULL DEFAULT 0,
  custom_deductions numeric(14,2) NOT NULL DEFAULT 0,
  advance_deduction numeric(14,2) NOT NULL DEFAULT 0,
  paye numeric(14,2) NOT NULL DEFAULT 0,
  nssf numeric(14,2) NOT NULL DEFAULT 0,
  shif numeric(14,2) NOT NULL DEFAULT 0,
  housing_levy numeric(14,2) NOT NULL DEFAULT 0,
  gross_pay numeric(14,2) NOT NULL DEFAULT 0,
  total_deductions numeric(14,2) NOT NULL DEFAULT 0,
  net_pay numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payroll_run_id, worker_id)
);
ALTER TABLE payroll_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_payroll_items_run_id ON payroll_items(payroll_run_id);
CREATE INDEX IF NOT EXISTS idx_payroll_items_worker_id ON payroll_items(worker_id);

-- =========================================================
-- Worker Payments Ledger
-- =========================================================
CREATE TABLE IF NOT EXISTS worker_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  amount_owed numeric(14,2) NOT NULL DEFAULT 0,
  amount_paid numeric(14,2) NOT NULL DEFAULT 0,
  outstanding_balance numeric(14,2) NOT NULL DEFAULT 0,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL DEFAULT 'bank',
  payment_type text NOT NULL CHECK (payment_type IN ('wage','advance','final_settlement')),
  bank_account_id uuid REFERENCES bank_accounts(id) ON DELETE SET NULL,
  reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE worker_payments ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_worker_payments_worker_id ON worker_payments(worker_id);
CREATE INDEX IF NOT EXISTS idx_worker_payments_bank_account_id ON worker_payments(bank_account_id);

-- =========================================================
-- Invoices + Invoice Payments
-- =========================================================
CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  contract_id uuid REFERENCES contracts(id) ON DELETE SET NULL,
  start_date date,
  end_date date,
  billed_amount numeric(14,2) NOT NULL DEFAULT 0,
  amount_received numeric(14,2) NOT NULL DEFAULT 0,
  outstanding_balance numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partial','paid','overdue')),
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_invoices_client_id ON invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);

CREATE TABLE IF NOT EXISTS invoice_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  method text,
  reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE invoice_payments ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_invoice_payments_invoice_id ON invoice_payments(invoice_id);

-- =========================================================
-- Statutory Settings (per year)
-- =========================================================
CREATE TABLE IF NOT EXISTS statutory_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year integer NOT NULL UNIQUE,
  nssf_rate numeric(6,4) NOT NULL DEFAULT 0.06,
  nssf_max numeric(14,2) NOT NULL DEFAULT 1080,
  shif_rate numeric(6,4) NOT NULL DEFAULT 0.0275,
  shif_min numeric(14,2) NOT NULL DEFAULT 300,
  housing_levy_rate numeric(6,4) NOT NULL DEFAULT 0.015,
  housing_levy_max numeric(14,2),
  personal_relief numeric(14,2) NOT NULL DEFAULT 2400,
  insurance_relief numeric(14,2) NOT NULL DEFAULT 0,
  paye_band_1_limit numeric(14,2) NOT NULL DEFAULT 24000,
  paye_band_1_rate numeric(6,4) NOT NULL DEFAULT 0.10,
  paye_band_2_limit numeric(14,2) NOT NULL DEFAULT 32333,
  paye_band_2_rate numeric(6,4) NOT NULL DEFAULT 0.25,
  paye_band_3_limit numeric(14,2) NOT NULL DEFAULT 500000,
  paye_band_3_rate numeric(6,4) NOT NULL DEFAULT 0.30,
  paye_band_4_rate numeric(6,4) NOT NULL DEFAULT 0.35,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE statutory_settings ENABLE ROW LEVEL SECURITY;

-- =========================================================
-- P9 Records
-- =========================================================
CREATE TABLE IF NOT EXISTS p9_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  year integer NOT NULL,
  month integer CHECK (month IS NULL OR (month BETWEEN 1 AND 12)),
  is_projected boolean NOT NULL DEFAULT false,
  gross_pay numeric(14,2) NOT NULL DEFAULT 0,
  taxable_pay numeric(14,2) NOT NULL DEFAULT 0,
  paye numeric(14,2) NOT NULL DEFAULT 0,
  nssf numeric(14,2) NOT NULL DEFAULT 0,
  shif numeric(14,2) NOT NULL DEFAULT 0,
  housing_levy numeric(14,2) NOT NULL DEFAULT 0,
  personal_relief numeric(14,2) NOT NULL DEFAULT 0,
  insurance_relief numeric(14,2) NOT NULL DEFAULT 0,
  cumulative_gross numeric(14,2) NOT NULL DEFAULT 0,
  cumulative_taxable numeric(14,2) NOT NULL DEFAULT 0,
  cumulative_paye numeric(14,2) NOT NULL DEFAULT 0,
  cumulative_nssf numeric(14,2) NOT NULL DEFAULT 0,
  cumulative_shif numeric(14,2) NOT NULL DEFAULT 0,
  cumulative_housing numeric(14,2) NOT NULL DEFAULT 0,
  generated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (worker_id, year, month)
);
ALTER TABLE p9_records ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_p9_records_worker_id ON p9_records(worker_id);
CREATE INDEX IF NOT EXISTS idx_p9_records_year ON p9_records(year);

-- =========================================================
-- Audit Log
-- =========================================================
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  performed_by text,
  details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log(entity);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON audit_log(created_at);

-- =========================================================
-- RLS Policies (single-tenant, shared data — anon + authenticated)
-- =========================================================
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'bank_accounts','clients','contracts','labour_categories','workers',
    'attendance','leave_requests','advances','payroll_runs','payroll_items',
    'worker_payments','invoices','invoice_payments','statutory_settings',
    'p9_records','audit_log'
  ]) LOOP
    EXECUTE format('DROP POLICY IF EXISTS "anon_select_%s" ON %I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "anon_insert_%s" ON %I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "anon_update_%s" ON %I;', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "anon_delete_%s" ON %I;', t, t);

    EXECUTE format('CREATE POLICY "anon_select_%s" ON %I FOR SELECT TO anon, authenticated USING (true);', t, t);
    EXECUTE format('CREATE POLICY "anon_insert_%s" ON %I FOR INSERT TO anon, authenticated WITH CHECK (true);', t, t);
    EXECUTE format('CREATE POLICY "anon_update_%s" ON %I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', t, t);
    EXECUTE format('CREATE POLICY "anon_delete_%s" ON %I FOR DELETE TO anon, authenticated USING (true);', t, t);
  END LOOP;
END $$;

-- Seed default labour categories
INSERT INTO labour_categories (name, description) VALUES
  ('Security', 'Security personnel'),
  ('Cleaning', 'Cleaning staff'),
  ('General labour', 'General labour workers'),
  ('Skilled trades', 'Skilled trades workers')
ON CONFLICT (name) DO NOTHING;

-- Seed default statutory settings for current year
INSERT INTO statutory_settings (year) VALUES (2026)
ON CONFLICT (year) DO NOTHING;
