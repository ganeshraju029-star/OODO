import { useMemo, useState } from "react";
import PageHead from "../components/PageHead";
import { BarList, TrendChart, type TrendPoint } from "../components/Charts";
import { IconDownload } from "../components/Icons";
import { useToast } from "../components/Toast";
import { useData } from "../lib/store";
import {
  attendanceCSV,
  attendanceReport,
  leaveCSV,
  payrollCSV,
  salarySlip,
} from "../lib/export-actions";
import { summarise } from "../lib/metrics";
import { fmtMoney, fmtNumber } from "../lib/format";
import {
  addDays,
  fmtDateShort,
  fmtDuration,
  fmtMonthYear,
  monthKey,
  startOfWeek,
  todayISO,
} from "../lib/time";

export default function Reports() {
  const data = useData();
  const toast = useToast();
  const today = todayISO();

  /* --- analytics -------------------------------------------------------- */

  const weeks = useMemo<TrendPoint[]>(() => {
    const out: TrendPoint[] = [];
    for (let back = 7; back >= 0; back -= 1) {
      const start = startOfWeek(addDays(today, -back * 7));
      const end = addDays(start, 6);
      const records = data.attendance.filter((r) => r.date >= start && r.date <= end);
      const summary = summarise(records, today);
      out.push({
        label: `Week of ${fmtDateShort(start)}`,
        tick: fmtDateShort(start),
        value: Math.round(summary.attendanceRate * 100),
        caption: `${summary.presentDays} present · ${summary.absentDays} absent`,
      });
    }
    return out;
  }, [data.attendance, today]);

  const byDepartment = useMemo(() => {
    const counts = new Map<string, number>();
    for (const employee of data.employees) {
      if (!employee.active) continue;
      counts.set(employee.department, (counts.get(employee.department) ?? 0) + 1);
    }
    return Array.from(counts, ([label, value]) => ({ label, value })).sort(
      (a, b) => b.value - a.value
    );
  }, [data.employees]);

  const monthSummary = useMemo(() => {
    const start = `${today.slice(0, 7)}-01`;
    return summarise(
      data.attendance.filter((r) => r.date >= start && r.date <= today),
      today
    );
  }, [data.attendance, today]);

  const annualPayroll = useMemo(
    () =>
      data.employees
        .filter((e) => e.active)
        .reduce((sum, e) => sum + e.salary.monthlyWage * 12, 0),
    [data.employees]
  );

  /* --- export controls -------------------------------------------------- */

  const departments = useMemo(
    () => Array.from(new Set(data.employees.map((e) => e.department))).sort(),
    [data.employees]
  );
  const periods = useMemo(
    () => data.payroll.map((run) => run.period).sort().reverse(),
    [data.payroll]
  );

  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const [department, setDepartment] = useState("all");
  const [slipEmployee, setSlipEmployee] = useState(data.employees[0]?.id ?? "");
  const [slipPeriod, setSlipPeriod] = useState(periods[0] ?? monthKey(today));

  const scopedEmployees = useMemo(
    () =>
      data.employees.filter(
        (e) => e.active && (department === "all" || e.department === department)
      ),
    [data.employees, department]
  );

  const scopedIds = useMemo(() => new Set(scopedEmployees.map((e) => e.id)), [scopedEmployees]);

  const scopedAttendance = useMemo(
    () =>
      data.attendance.filter(
        (r) => r.date >= from && r.date <= to && scopedIds.has(r.employeeId)
      ),
    [data.attendance, from, to, scopedIds]
  );

  const scopedLeave = useMemo(
    () => data.leave.filter((l) => l.to >= from && l.from <= to && scopedIds.has(l.employeeId)),
    [data.leave, from, to, scopedIds]
  );

  const selected = data.employees.find((e) => e.id === slipEmployee);

  return (
    <>
      <PageHead
        title="Reports"
        sub="How the organisation is tracking, and everything you might need to hand to finance, an auditor, or an employee who asked."
      />

      <div className="stack g32">
        <dl className="att-summary">
          <div>
            <dt>Attendance this month</dt>
            <dd>{Math.round(monthSummary.attendanceRate * 100)}%</dd>
          </div>
          <div>
            <dt>Hours logged this month</dt>
            <dd>{fmtDuration(monthSummary.workedMinutes)}</dd>
          </div>
          <div>
            <dt>Active headcount</dt>
            <dd>{fmtNumber(data.employees.filter((e) => e.active).length)}</dd>
          </div>
          <div>
            <dt>Annual payroll</dt>
            <dd>{fmtMoney(annualPayroll)}</dd>
          </div>
        </dl>

        <div className="report-grid">
          <section className="card card-pad stack g16">
            <div className="stack g4">
              <h2 className="h-section">Attendance rate, last eight weeks</h2>
              <p className="meta">
                Days present as a share of days scheduled. Half-days count as half.
              </p>
            </div>
            <TrendChart
              points={weeks}
              format={(value) => `${value}%`}
              yMax={100}
              yLabel="Attendance rate (%)"
            />
          </section>

          <section className="card card-pad stack g16">
            <div className="stack g4">
              <h2 className="h-section">Headcount by department</h2>
              <p className="meta">Active employees only, largest first.</p>
            </div>
            <BarList
              data={byDepartment}
              format={(value) => String(value)}
              valueLabel="People"
            />
          </section>
        </div>

        <section className="section">
          <div className="section-title">
            <h2 className="h-section">Exports</h2>
            <span className="meta">
              Everything is generated in your browser — nothing leaves this device.
            </span>
          </div>

          <div className="card">
            <div className="filter-bar">
              <div className="field">
                <label className="label" htmlFor="rep-from">
                  From
                </label>
                <input
                  id="rep-from"
                  className="input"
                  type="date"
                  value={from}
                  max={to}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="rep-to">
                  To
                </label>
                <input
                  id="rep-to"
                  className="input"
                  type="date"
                  value={to}
                  min={from}
                  max={today}
                  onChange={(event) => setTo(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="rep-dept">
                  Department
                </label>
                <select
                  id="rep-dept"
                  className="select"
                  value={department}
                  onChange={(event) => setDepartment(event.target.value)}
                >
                  <option value="all">Every department</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="card-pad stack g16">
              <ExportRow
                title="Attendance"
                detail={`${fmtNumber(scopedAttendance.length)} day records across ${
                  scopedEmployees.length
                } ${scopedEmployees.length === 1 ? "person" : "people"}`}
                disabled={scopedAttendance.length === 0}
                onExport={() => {
                  void attendanceCSV(scopedAttendance, data.employees, `${from}-to-${to}`);
                  toast({
                    title: "Export started",
                    body: `${scopedAttendance.length} attendance rows, CSV.`,
                  });
                }}
              />
              <ExportRow
                title="Time off"
                detail={`${scopedLeave.length} request${
                  scopedLeave.length === 1 ? "" : "s"
                } overlapping the range, with decisions and comments`}
                disabled={scopedLeave.length === 0}
                onExport={() => {
                  void leaveCSV(scopedLeave, data.employees, `${from}-to-${to}`);
                  toast({
                    title: "Export started",
                    body: `${scopedLeave.length} time off rows, CSV.`,
                  });
                }}
              />
              <ExportRow
                title="Salary register"
                detail={`Full structure for ${scopedEmployees.length} ${
                  scopedEmployees.length === 1 ? "person" : "people"
                } — earnings, deductions and net`}
                disabled={scopedEmployees.length === 0}
                onExport={() => {
                  void payrollCSV(scopedEmployees, monthKey(to));
                  toast({ title: "Export started", body: "Salary register, CSV." });
                }}
              />
            </div>
          </div>
        </section>

        <section className="section">
          <div className="section-title">
            <h2 className="h-section">Slips and reports for one person</h2>
          </div>

          <div className="card card-pad stack g16">
            <div className="filter-bar" style={{ padding: 0, border: "none" }}>
              <div className="field grow" style={{ minWidth: 240 }}>
                <label className="label" htmlFor="slip-employee">
                  Employee
                </label>
                <select
                  id="slip-employee"
                  className="select"
                  value={slipEmployee}
                  onChange={(event) => setSlipEmployee(event.target.value)}
                >
                  {[...data.employees]
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name} — {e.id}
                      </option>
                    ))}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="slip-period">
                  Pay period
                </label>
                <select
                  id="slip-period"
                  className="select"
                  value={slipPeriod}
                  onChange={(event) => setSlipPeriod(event.target.value)}
                >
                  {periods.map((p) => (
                    <option key={p} value={p}>
                      {fmtMonthYear(p)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="row g12 wrap">
              <button
                className="btn btn-primary"
                disabled={!selected || selected.salary.monthlyWage === 0}
                onClick={() => {
                  if (!selected) return;
                  const records = data.attendance.filter(
                    (r) => r.employeeId === selected.id && r.date.startsWith(slipPeriod)
                  );
                  const summary = summarise(records, today);
                  void salarySlip(selected, slipPeriod, data.company, {
                    presentDays: summary.presentDays + summary.halfDays,
                    scheduledDays: summary.scheduledDays,
                  });
                  toast({
                    title: "Salary slip generated",
                    body: `${fmtMonthYear(slipPeriod)} for ${selected.name}.`,
                  });
                }}
              >
                <IconDownload size={16} />
                Salary slip (PDF)
              </button>

              <button
                className="btn btn-secondary"
                disabled={!selected}
                onClick={() => {
                  if (!selected) return;
                  const records = data.attendance.filter(
                    (r) => r.employeeId === selected.id && r.date >= from && r.date <= to
                  );
                  void attendanceReport(selected, records, from, to, data.company);
                  toast({
                    title: "Attendance report generated",
                    body: `${records.length} days for ${selected.name}.`,
                  });
                }}
              >
                <IconDownload size={16} />
                Attendance report (PDF)
              </button>
            </div>

            {selected && selected.salary.monthlyWage === 0 && (
              <p className="form-note">
                {selected.name} has no salary structure yet, so a slip would come out empty.
                Set one on their payroll page first.
              </p>
            )}
            <p className="hint">
              The attendance report uses the date range above; the salary slip uses the pay
              period.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

function ExportRow({
  title,
  detail,
  disabled,
  onExport,
}: {
  title: string;
  detail: string;
  disabled: boolean;
  onExport: () => void;
}) {
  return (
    <div className="row between g16 wrap" style={{ paddingBottom: 4 }}>
      <div className="stack g4">
        <p style={{ fontSize: 14.5, fontWeight: 600 }}>{title}</p>
        <p className="meta">{detail}</p>
      </div>
      <button className="btn btn-secondary btn-sm" onClick={onExport} disabled={disabled}>
        <IconDownload size={15} />
        Export CSV
      </button>
    </div>
  );
}
