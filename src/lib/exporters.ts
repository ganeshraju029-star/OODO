import { jsPDF } from "jspdf";
import type { AttendanceRecord, Company, Employee, LeaveRequest } from "./types";
import {
  componentAmount,
  deductionsMonthly,
  netMonthly,
  pfEmployeeMonthly,
  pfEmployerMonthly,
} from "./salary";
import { fmtMoneyExact } from "./format";
import { fmtClock24, fmtDate, fmtDuration, fmtMonthYear, fmtRange, todayISO } from "./time";
import { workedMinutes } from "./metrics";

/* --- CSV ---------------------------------------------------------------- */

function toCSV(rows: (string | number)[][]): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(",")
    )
    .join("\r\n");
}

function download(filename: string, contents: BlobPart, mime: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportAttendanceCSV(
  records: AttendanceRecord[],
  employees: Employee[],
  label: string
) {
  const byId = new Map(employees.map((e) => [e.id, e]));
  const rows: (string | number)[][] = [
    ["Login ID", "Name", "Department", "Date", "Status", "Check in", "Check out", "Worked hours"],
  ];

  for (const record of [...records].sort((a, b) =>
    a.date === b.date ? a.employeeId.localeCompare(b.employeeId) : a.date < b.date ? -1 : 1
  )) {
    const employee = byId.get(record.employeeId);
    rows.push([
      record.employeeId,
      employee?.name ?? "—",
      employee?.department ?? "—",
      record.date,
      record.status,
      record.checkIn == null ? "" : fmtClock24(record.checkIn),
      record.checkOut == null ? "" : fmtClock24(record.checkOut),
      (workedMinutes(record) / 60).toFixed(2),
    ]);
  }

  download(`dayflow-attendance-${label}.csv`, toCSV(rows), "text/csv;charset=utf-8");
}

export function exportLeaveCSV(requests: LeaveRequest[], employees: Employee[], label: string) {
  const byId = new Map(employees.map((e) => [e.id, e]));
  const rows: (string | number)[][] = [
    [
      "Request ID",
      "Login ID",
      "Name",
      "Department",
      "Type",
      "From",
      "To",
      "Days",
      "Status",
      "Decided by",
      "Comment",
    ],
  ];

  for (const request of requests) {
    const employee = byId.get(request.employeeId);
    rows.push([
      request.id,
      request.employeeId,
      employee?.name ?? "—",
      employee?.department ?? "—",
      request.type,
      request.from,
      request.to,
      request.days,
      request.status,
      byId.get(request.decidedBy ?? "")?.name ?? "",
      request.decisionComment ?? "",
    ]);
  }

  download(`dayflow-leave-${label}.csv`, toCSV(rows), "text/csv;charset=utf-8");
}

export function exportPayrollCSV(employees: Employee[], period: string) {
  const rows: (string | number)[][] = [
    [
      "Login ID",
      "Name",
      "Department",
      "Title",
      "Monthly Wage",
      "Basic",
      "HRA",
      "PF (Employee)",
      "PF (Employer)",
      "Professional Tax",
      "Net (Monthly)",
    ],
  ];

  for (const employee of employees) {
    const s = employee.salary;
    rows.push([
      employee.id,
      employee.name,
      employee.department,
      employee.title,
      s.monthlyWage,
      componentAmount(s, "basic"),
      componentAmount(s, "hra"),
      pfEmployeeMonthly(s),
      pfEmployerMonthly(s),
      s.professionalTaxMonthly,
      netMonthly(s),
    ]);
  }

  download(`dayflow-payroll-${period}.csv`, toCSV(rows), "text/csv;charset=utf-8");
}

/* --- salary slip PDF ----------------------------------------------------- */

const INK: [number, number, number] = [29, 26, 36];
const SLATE: [number, number, number] = [110, 107, 122];
const HAIRLINE: [number, number, number] = [214, 209, 224];
const BRAND: [number, number, number] = [93, 63, 163];

export function salarySlipPDF(
  employee: Employee,
  period: string,
  company: Company,
  options: { presentDays?: number; scheduledDays?: number; download?: boolean } = {}
): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 56;
  let y = 64;

  doc.setFillColor(...BRAND);
  doc.roundedRect(W - M - 26, y - 22, 26, 26, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(company.prefix.slice(0, 2), W - M - 13, y - 4, { align: "center" });

  doc.setTextColor(...INK);
  doc.setFont("times", "bold");
  doc.setFontSize(20);
  doc.text(company.name, M, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...SLATE);
  doc.text("Human Resource Management System", M, y + 14);

  y += 40;
  doc.setDrawColor(...HAIRLINE);
  doc.setLineWidth(0.8);
  doc.line(M, y, W - M, y);

  y += 30;
  doc.setTextColor(...INK);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Salary slip", M, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...SLATE);
  doc.text(fmtMonthYear(period), W - M, y, { align: "right" });

  y += 26;
  const facts: [string, string][] = [
    ["Employee", employee.name],
    ["Login ID", employee.id],
    ["Department", employee.department],
    ["Job title", employee.title],
    ["Employment type", employee.employmentType],
    ["Joined", fmtDate(employee.joinedOn)],
  ];
  if (options.scheduledDays) {
    facts.push(["Days worked", `${options.presentDays ?? 0} of ${options.scheduledDays}`]);
  }

  const colW = (W - M * 2) / 2;
  facts.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * colW;
    const yy = y + row * 30;
    doc.setFontSize(8);
    doc.setTextColor(...SLATE);
    doc.text(label.toUpperCase(), x, yy);
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(value, x, yy + 13);
  });
  y += Math.ceil(facts.length / 2) * 30 + 12;

  const s = employee.salary;

  const table = (title: string, lines: [string, number][], totalLabel: string, startY: number) => {
    let yy = startY;
    doc.setFillColor(241, 236, 251);
    doc.rect(M, yy, W - M * 2, 22, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE);
    doc.text(title.toUpperCase(), M + 10, yy + 14);
    doc.text("MONTHLY", W - M - 10, yy + 14, { align: "right" });
    yy += 22;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    for (const [label, amount] of lines) {
      doc.setTextColor(...INK);
      doc.text(label, M + 10, yy + 15);
      doc.text(fmtMoneyExact(amount), W - M - 10, yy + 15, { align: "right" });
      yy += 22;
      doc.setDrawColor(...HAIRLINE);
      doc.setLineWidth(0.5);
      doc.line(M, yy, W - M, yy);
    }

    const total = lines.reduce((sum, [, amount]) => sum + amount, 0);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.text(totalLabel, M + 10, yy + 16);
    doc.text(fmtMoneyExact(total), W - M - 10, yy + 16, { align: "right" });
    return yy + 30;
  };

  y = table(
    "Earnings",
    s.components.map((c) => [c.label, componentAmount(s, c.key)] as [string, number]),
    "Gross pay",
    y
  );

  y = table(
    "Deductions",
    [
      [`Provident fund (employee, ${s.pfEmployeePercent}% of Basic)`, pfEmployeeMonthly(s)],
      ["Professional tax", s.professionalTaxMonthly],
    ],
    "Total deductions",
    y + 6
  );

  y += 6;
  doc.setFillColor(...INK);
  doc.rect(M, y, W - M * 2, 46, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("NET PAY", M + 14, y + 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(200, 192, 216);
  doc.text(
    `Wage ${fmtMoneyExact(s.monthlyWage)} less deductions ${fmtMoneyExact(deductionsMonthly(s))}`,
    M + 14,
    y + 34
  );
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text(fmtMoneyExact(netMonthly(s)), W - M - 14, y + 30, { align: "right" });

  y += 66;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE);
  doc.text(
    `Generated ${fmtDate(todayISO())}. Employer PF contribution of ${fmtMoneyExact(
      pfEmployerMonthly(s)
    )} is paid separately and does not reduce this slip.`,
    M,
    y
  );
  doc.text("Questions about this slip go to People Ops.", M, y + 12);

  if (options.download !== false) {
    doc.save(`dayflow-slip-${employee.id}-${period}.pdf`);
  }
  return doc;
}

/** A summary of one employee's period — used from the Reports page. */
export function attendanceReportPDF(
  employee: Employee,
  records: AttendanceRecord[],
  fromDate: string,
  toDate: string,
  company: Company
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 56;
  let y = 64;

  doc.setTextColor(...INK);
  doc.setFont("times", "bold");
  doc.setFontSize(20);
  doc.text(company.name, M, y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Attendance report", W - M, y, { align: "right" });

  y += 18;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...SLATE);
  doc.text(`${employee.name} · ${employee.id} · ${employee.department}`, M, y);
  doc.text(fmtRange(fromDate, toDate), W - M, y, { align: "right" });

  y += 16;
  doc.setDrawColor(...HAIRLINE);
  doc.line(M, y, W - M, y);
  y += 22;

  const cols = [M, M + 130, M + 220, M + 310, M + 400];
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE);
  ["DATE", "STATUS", "CHECK IN", "CHECK OUT", "WORKED"].forEach((h, i) => doc.text(h, cols[i], y));
  y += 8;
  doc.line(M, y, W - M, y);
  y += 16;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const sorted = [...records].sort((a, b) => (a.date < b.date ? -1 : 1));

  for (const record of sorted) {
    if (y > H - 70) {
      doc.addPage();
      y = 64;
    }
    doc.setTextColor(...INK);
    doc.text(fmtDate(record.date), cols[0], y);
    doc.text(record.status.replace("-", " "), cols[1], y);
    doc.text(record.checkIn == null ? "—" : fmtClock24(record.checkIn), cols[2], y);
    doc.text(record.checkOut == null ? "—" : fmtClock24(record.checkOut), cols[3], y);
    doc.text(fmtDuration(workedMinutes(record)), cols[4], y);
    y += 18;
  }

  const total = sorted.reduce((sum, r) => sum + workedMinutes(r), 0);
  y += 6;
  doc.setDrawColor(...HAIRLINE);
  doc.line(M, y, W - M, y);
  y += 18;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...INK);
  doc.text("Total worked", cols[0], y);
  doc.text(fmtDuration(total), cols[4], y);

  doc.save(`dayflow-attendance-${employee.id}-${fromDate}-to-${toDate}.pdf`);
}
