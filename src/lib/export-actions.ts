import type { AttendanceRecord, Company, Employee, LeaveRequest } from "./types";

/**
 * The PDF writer is a few hundred kilobytes and most sessions never generate a
 * document, so it loads on the first export rather than on first paint. Every
 * exporter goes through here to keep it out of the initial bundle.
 */
const exporters = () => import("./exporters");

export async function attendanceCSV(
  records: AttendanceRecord[],
  employees: Employee[],
  label: string
) {
  (await exporters()).exportAttendanceCSV(records, employees, label);
}

export async function leaveCSV(requests: LeaveRequest[], employees: Employee[], label: string) {
  (await exporters()).exportLeaveCSV(requests, employees, label);
}

export async function payrollCSV(employees: Employee[], period: string) {
  (await exporters()).exportPayrollCSV(employees, period);
}

export async function salarySlip(
  employee: Employee,
  period: string,
  company: Company,
  options?: { presentDays?: number; scheduledDays?: number }
) {
  (await exporters()).salarySlipPDF(employee, period, company, options);
}

export async function attendanceReport(
  employee: Employee,
  records: AttendanceRecord[],
  from: string,
  to: string,
  company: Company
) {
  (await exporters()).attendanceReportPDF(employee, records, from, to, company);
}
