import type { StatutorySettings, Attendance, Worker, Contract, Advance } from '@/types';

export function calcNSSF(gross: number, s: StatutorySettings): number {
  return Math.min(gross * s.nssf_rate, s.nssf_max);
}

export function calcSHIF(gross: number, s: StatutorySettings): number {
  return Math.max(gross * s.shif_rate, s.shif_min);
}

export function calcHousingLevy(gross: number, s: StatutorySettings): number {
  let val = gross * s.housing_levy_rate;
  if (s.housing_levy_max != null) val = Math.min(val, s.housing_levy_max);
  return val;
}

export function calcPAYE(taxable: number, s: StatutorySettings): number {
  let paye = 0;
  let remaining = Math.max(taxable, 0);
  const bands = [
    { limit: s.paye_band_1_limit, rate: s.paye_band_1_rate },
    { limit: s.paye_band_2_limit, rate: s.paye_band_2_rate },
    { limit: s.paye_band_3_limit, rate: s.paye_band_3_rate },
    { limit: Infinity, rate: s.paye_band_4_rate },
  ];
  let prevLimit = 0;
  for (const band of bands) {
    if (remaining <= 0) break;
    const bandWidth = band.limit === Infinity ? remaining : band.limit - prevLimit;
    const taxableInBand = Math.min(remaining, bandWidth);
    paye += taxableInBand * band.rate;
    remaining -= taxableInBand;
    prevLimit = band.limit;
  }
  const relief = s.personal_relief + s.insurance_relief;
  return Math.max(paye - relief, 0);
}

export interface PayrollLineInput {
  worker: Worker;
  contract: Contract | null;
  attendance: Attendance[];
  advances: Advance[];
  statutory: StatutorySettings;
  overtimeHours?: number;
  overtimeRate?: number;
  allowances?: number;
  customDeductions?: number;
}

export interface PayrollLine {
  worker: Worker;
  daysWorked: number;
  basicPay: number;
  overtimeHours: number;
  overtimePay: number;
  allowances: number;
  customDeductions: number;
  advanceDeduction: number;
  nssf: number;
  shif: number;
  housingLevy: number;
  taxablePay: number;
  paye: number;
  grossPay: number;
  totalDeductions: number;
  netPay: number;
}

export function computePayrollLine(input: PayrollLineInput): PayrollLine {
  const { worker, contract, attendance, advances, statutory } = input;

  let daysWorked = 0;
  let hoursWorked = 0;
  for (const a of attendance) {
    if (a.status === 'present') {
      daysWorked += 1;
      hoursWorked += a.hours_worked ?? 8;
    } else if (a.status === 'half_day') {
      daysWorked += 0.5;
      hoursWorked += a.hours_worked ?? 4;
    }
  }

  let basicPay = 0;
  if (contract) {
    if (contract.billing_type === 'per_day') basicPay = daysWorked * contract.rate;
    else if (contract.billing_type === 'per_hour') basicPay = hoursWorked * contract.rate;
    else basicPay = contract.rate;
  }
  if (basicPay === 0) basicPay = daysWorked * worker.base_pay_rate;

  const overtimeHours = input.overtimeHours ?? 0;
  const overtimeRate = input.overtimeRate ?? (worker.base_pay_rate / 8) * 1.5;
  const overtimePay = overtimeHours * overtimeRate;

  const allowances = input.allowances ?? 0;
  const customDeductions = input.customDeductions ?? 0;

  const grossPay = basicPay + overtimePay + allowances;

  const nssf = calcNSSF(grossPay, statutory);
  const shif = calcSHIF(grossPay, statutory);
  const housingLevy = calcHousingLevy(grossPay, statutory);

  const taxablePay = Math.max(grossPay - nssf, 0);
  const paye = calcPAYE(taxablePay, statutory);

  const unpaidAdvances = advances
    .filter((a) => a.admin_status === 'approved' && a.client_status === 'approved' && !a.is_paid)
    .reduce((sum, a) => sum + a.amount, 0);

  const advanceDeduction = unpaidAdvances;
  const totalDeductions = paye + nssf + shif + housingLevy + customDeductions + advanceDeduction;
  const netPay = Math.max(grossPay - totalDeductions, 0);

  return {
    worker, daysWorked, basicPay, overtimeHours, overtimePay, allowances,
    customDeductions, advanceDeduction, nssf, shif, housingLevy,
    taxablePay, paye, grossPay, totalDeductions, netPay,
  };
}

export function formatKES(amount: number): string {
  return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(date: string | null): string {
  if (!date) return '—';
  return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
