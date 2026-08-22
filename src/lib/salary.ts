import type { SalaryComponent, SalaryInfo } from "./types";

/**
 * The default component split, expressed as percentages of the monthly wage —
 * mirrors the reference exactly: Basic 50%, HRA 50% of Basic (= 25% of wage),
 * Standard/Performance/LTA each ~8.33%, Fixed soaking up the remainder.
 */
export const DEFAULT_COMPONENTS: SalaryComponent[] = [
  { key: "basic", label: "Basic Salary", percent: 50 },
  { key: "hra", label: "House Rent Allowance", percent: 25 },
  { key: "standard", label: "Standard Allowance", percent: 8.33 },
  { key: "performance", label: "Performance Bonus", percent: 8.33 },
  { key: "lta", label: "Leave Travel Allowance", percent: 4.17 },
  { key: "fixed", label: "Fixed Allowance", percent: 4.17 },
];

export function componentAmount(salary: SalaryInfo, key: string): number {
  const component = salary.components.find((c) => c.key === key);
  return component ? Math.round((salary.monthlyWage * component.percent) / 100) : 0;
}

export function componentsTotal(salary: SalaryInfo): number {
  return salary.components.reduce((sum, c) => sum + componentAmount(salary, c.key), 0);
}

/** PF is levied on the Basic component alone, matching the reference note. */
export function pfEmployeeMonthly(salary: SalaryInfo): number {
  return Math.round((componentAmount(salary, "basic") * salary.pfEmployeePercent) / 100);
}

export function pfEmployerMonthly(salary: SalaryInfo): number {
  return Math.round((componentAmount(salary, "basic") * salary.pfEmployerPercent) / 100);
}

export function deductionsMonthly(salary: SalaryInfo): number {
  return pfEmployeeMonthly(salary) + salary.professionalTaxMonthly;
}

export function netMonthly(salary: SalaryInfo): number {
  return salary.monthlyWage - deductionsMonthly(salary);
}

export function grossAnnual(salary: SalaryInfo): number {
  return salary.monthlyWage * 12;
}

export function netAnnual(salary: SalaryInfo): number {
  return netMonthly(salary) * 12;
}

/** Scheduled minutes in a working day: an 8-hour day, minus the break. */
export function scheduledMinutes(salary: SalaryInfo): number {
  return Math.max(60, 8 * 60 - salary.breakHoursPerDay * 60);
}

export function extraMinutes(workedMinutes: number, salary: SalaryInfo): number {
  return Math.max(0, workedMinutes - scheduledMinutes(salary));
}

/* --- identity ------------------------------------------------------------ */

/** "Odoo India" -> "OI"; a single word takes its first two letters. */
export function companyPrefix(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length >= 2
      ? words
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
      : (words[0] ?? "CO").slice(0, 2);
  return letters.toUpperCase().padEnd(2, "X");
}

const ASCII_ONLY = (s: string) => s.normalize("NFD").replace(/[^\x20-\x7E]/g, "");

/**
 * The reference's exact scheme: PREFIX + first two letters of the first name
 * + first two letters of the last name + year of joining + a four-digit
 * serial for that year. "John Doe" joining Odoo India in 2022, first hire of
 * the year -> "OIJODO20220001".
 */
export function buildLoginId(
  prefix: string,
  fullName: string,
  joinedYear: number,
  serial: number
): string {
  const parts = ASCII_ONLY(fullName).trim().split(/\s+/).filter(Boolean);
  const first = (parts[0] ?? "XX").slice(0, 2);
  const last = (parts[parts.length - 1] ?? parts[0] ?? "XX").slice(0, 2);
  const initials = `${first}${last}`.toUpperCase().padEnd(4, "X");
  return `${prefix}${initials}${joinedYear}${String(serial).padStart(4, "0")}`;
}

/** A readable temporary password — not meant to double as a real secret. */
export function generateTempPassword(): string {
  const words = ["Amber", "Cedar", "Delta", "Ember", "Falcon", "Grove", "Harbor", "Ivory"];
  const word = words[Math.floor(Math.random() * words.length)];
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `${word}${digits}!`;
}
