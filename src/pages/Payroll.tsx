import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import DataTable, { type Column } from "../components/DataTable";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import { IconAlert, IconCheck, IconDownload, IconInfo, IconLock, IconPencil, IconX } from "../components/Icons";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";
import { useViewedEmployee } from "../lib/viewing";
import { processPayroll, useData } from "../lib/store";
import type { Employee } from "../lib/types";
import { payrollChecks, payrollTotals, recordsFor, summarise } from "../lib/metrics";
import { deductionsMonthly, netMonthly } from "../lib/salary";
import { payrollCSV, salarySlip } from "../lib/export-actions";
import { fmtMoney, fmtMoneyExact, fmtNumber } from "../lib/format";
import { fmtDate, fmtMonthYear, monthKey, todayISO } from "../lib/time";

export default function Payroll() {
  const { user } = useAuth();
  const { employee, isOther } = useViewedEmployee();
  const [params] = useSearchParams();
  const isHR = user?.role === "hr";

  const [chosen, setChosen] = useState<"org" | "person" | null>(null);
  const mode: "org" | "person" = params.get("employee") ? "person" : (chosen ?? (isHR ? "org" : "person"));

  if (!user || !employee) return null;

  return (
    <>
      <PageHead
        title="Payroll"
        sub={
          mode === "org"
            ? "The current run, the checks that have to pass before it closes, and the register behind it."
            : isOther
              ? `${employee.name}'s salary summary and slips.`
              : "What you're paid, and where to find your slips."
        }
        actions={
          isHR && (
            <div className="segmented" role="group" aria-label="Payroll scope">
              <button aria-pressed={mode === "org"} onClick={() => setChosen("org")}>
                Organisation
              </button>
              <button aria-pressed={mode === "person"} onClick={() => setChosen("person")}>
                {isOther ? employee.name.split(" ")[0] : "Just me"}
              </button>
            </div>
          )
        }
      />

      {mode === "org" && isHR ? <OrgPayroll /> : <PersonPayroll employee={employee} isHR={!!isHR} isOther={isOther} />}
    </>
  );
}

function PersonPayroll({ employee, isHR, isOther }: { employee: Employee; isHR: boolean; isOther: boolean }) {
  const data = useData();
  const toast = useToast();

  const periods = useMemo(() => data.payroll.map((run) => run.period).sort().reverse(), [data.payroll]);
  const [period, setPeriod] = useState(periods[0] ?? monthKey(todayISO()));

  const s = employee.salary;
  const periodSummary = useMemo(() => {
    const records = recordsFor(data, employee.id).filter((r) => r.date.startsWith(period));
    return summarise(records);
  }, [data, employee.id, period]);

  const downloadSlip = () => {
    void salarySlip(employee, period, data.company, {
      presentDays: periodSummary.presentDays + periodSummary.halfDays,
      scheduledDays: periodSummary.scheduledDays,
    });
    toast({ title: "Salary slip generated", body: `${fmtMonthYear(period)} for ${employee.name}.` });
  };

  if (s.monthlyWage <= 0) {
    return (
      <div className="card">
        <div className="empty">
          <p className="empty-title">No salary structure yet</p>
          <p className="empty-body">
            {isHR
              ? "Open Salary Info on this profile to set one."
              : "People Ops hasn't set this up yet. Ask them if it's been a while."}
          </p>
          {isHR && (
            <Link className="btn btn-primary btn-sm" to={`/profile?employee=${employee.id}&tab=salary`}>
              Set a structure
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="stack g24">
      {isOther && (
        <p className="banner">
          <IconPencil size={15} />
          You're looking at {employee.name}'s payroll as HR Officer.
        </p>
      )}
      {!isHR && (
        <p className="banner banner-locked">
          <IconLock size={15} />
          View only — contact HR to request changes.
        </p>
      )}

      <div className="pay-cols">
        <section className="card card-pad stack g16">
          <div className="net-block">
            <div className="stack g4">
              <span className="eyebrow" style={{ color: "#c3bdd1" }}>
                Net pay each month
              </span>
            </div>
            <span className="net-value">{fmtMoneyExact(netMonthly(s))}</span>
          </div>
          <dl className="dl">
            <dt>Monthly wage</dt>
            <dd className="mono-lg">{fmtMoneyExact(s.monthlyWage)}</dd>
            <dt>Deductions (PF + tax)</dt>
            <dd className="mono-lg">−{fmtMoneyExact(deductionsMonthly(s))}</dd>
          </dl>
          {isHR && (
            <Link className="link-quiet meta" to={`/profile?employee=${employee.id}&tab=salary`}>
              Edit salary structure
            </Link>
          )}
        </section>

        <aside className="card card-pad stack g16">
          <h3 className="h-section">Salary slips</h3>
          <div className="field">
            <label className="label" htmlFor="slip-period">
              Period
            </label>
            <select id="slip-period" className="select" value={period} onChange={(event) => setPeriod(event.target.value)}>
              {periods.map((p) => (
                <option key={p} value={p}>
                  {fmtMonthYear(p)}
                </option>
              ))}
            </select>
          </div>
          <div className="row between meta">
            <span>Days worked</span>
            <span className="mono" style={{ color: "var(--ink)" }}>
              {periodSummary.presentDays + periodSummary.halfDays} / {periodSummary.scheduledDays || "—"}
            </span>
          </div>
          <button className="btn btn-primary btn-block" onClick={downloadSlip}>
            <IconDownload size={16} />
            Download slip (PDF)
          </button>
        </aside>
      </div>
    </div>
  );
}

function OrgPayroll() {
  const data = useData();
  const toast = useToast();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  const totals = useMemo(() => payrollTotals(data.employees), [data.employees]);
  const checks = useMemo(() => payrollChecks(data), [data]);
  const draft = data.payroll.find((run) => run.status === "draft");
  const blocking = checks.filter((c) => c.severity === "blocking");
  const toReview = checks.filter((c) => c.severity === "review");

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      sortValue: (e) => e.name,
      render: (e) => (
        <span className="name-cell">
          <Avatar name={e.name} seed={e.id} photo={e.photo} size="sm" />
          <span className="stack" style={{ minWidth: 0 }}>
            <strong>{e.name}</strong>
            <span className="mono text-slate">{e.id}</span>
          </span>
        </span>
      ),
    },
    {
      key: "department",
      header: "Department",
      sortValue: (e) => e.department,
      render: (e) => <span className="meta">{e.department}</span>,
    },
    {
      key: "wage",
      header: "Monthly Wage",
      numeric: true,
      sortValue: (e) => e.salary.monthlyWage,
      render: (e) => fmtMoney(e.salary.monthlyWage),
    },
    {
      key: "deductions",
      header: "Deductions",
      numeric: true,
      sortValue: (e) => deductionsMonthly(e.salary),
      render: (e) => `−${fmtMoney(deductionsMonthly(e.salary))}`,
    },
    {
      key: "net",
      header: "Net / mo",
      numeric: true,
      sortValue: (e) => netMonthly(e.salary),
      render: (e) => <strong style={{ fontWeight: 600 }}>{fmtMoney(netMonthly(e.salary))}</strong>,
    },
  ];

  const closeRun = () => {
    if (!draft) return;
    processPayroll(draft.period);
    setConfirming(false);
    toast({ title: "Payroll updated", body: `${fmtMonthYear(draft.period)} is closed for ${fmtNumber(draft.headcount)} people.` });
  };

  return (
    <div className="stack g32">
      <div className="pay-cols">
        <section className="card card-pad stack g24">
          <div className="row between g16 wrap">
            <div className="stack g4">
              <p className="eyebrow">Current run</p>
              <h2 className="display-s">{draft ? fmtMonthYear(draft.period) : fmtMonthYear(monthKey(todayISO()))}</h2>
            </div>
            {draft ? <span className="chip chip-pending">Draft</span> : <span className="chip chip-present">Processed</span>}
          </div>

          <dl className="att-summary">
            <div>
              <dt>Headcount</dt>
              <dd>{fmtNumber(totals.headcount)}</dd>
            </div>
            <div>
              <dt>Gross</dt>
              <dd>{fmtMoney(totals.gross)}</dd>
            </div>
            <div>
              <dt>Deductions</dt>
              <dd>−{fmtMoney(totals.deductions)}</dd>
            </div>
            <div>
              <dt>Net</dt>
              <dd>{fmtMoney(totals.net)}</dd>
            </div>
          </dl>

          <div className="row g12 wrap">
            <button className="btn btn-primary" disabled={!draft || blocking.length > 0} onClick={() => setConfirming(true)}>
              Close this run
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => {
                void payrollCSV(data.employees.filter((e) => e.active), draft?.period ?? monthKey(todayISO()));
                toast({ title: "Export started", body: "Payroll register, CSV." });
              }}
            >
              <IconDownload size={16} />
              Export register
            </button>
            {blocking.length > 0 && (
              <span className="row g8 text-rust" style={{ fontSize: 13.5 }}>
                <IconAlert size={15} />
                {blocking.length} check{blocking.length === 1 ? "" : "s"} must pass first
              </span>
            )}
          </div>
        </section>

        <section className="card card-pad stack g12">
          <div className="row between">
            <h2 className="h-section">Accuracy checks</h2>
            <span className="meta">{checks.filter((c) => c.severity === "clear").length} of {checks.length} clear</span>
          </div>
          <div>
            {checks.map((check) => (
              <div key={check.id} className="check-row">
                <span className="check-mark" data-severity={check.severity} aria-hidden="true">
                  {check.severity === "clear" ? <IconCheck size={12} /> : check.severity === "blocking" ? <IconX size={12} /> : <IconAlert size={12} />}
                </span>
                <div className="stack g4" style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 13.5, fontWeight: 600 }}>{check.title}</p>
                  <p className="meta">{check.detail}</p>
                  {check.employees.length > 0 && (
                    <ul className="row g8 wrap" style={{ marginTop: 4 }}>
                      {check.employees.slice(0, 6).map((e) => (
                        <li key={e.id}>
                          <Link className="chip chip-neutral" to={`/payroll?employee=${e.id}`} style={{ textDecoration: "none" }}>
                            {e.name}
                          </Link>
                        </li>
                      ))}
                      {check.employees.length > 6 && <li className="meta">+{check.employees.length - 6} more</li>}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
          {toReview.length > 0 && blocking.length === 0 && (
            <p className="form-note">
              <IconInfo size={16} />
              <span>Nothing is blocking the run, but {toReview.length} item{toReview.length === 1 ? "" : "s"} would be worth a look first.</span>
            </p>
          )}
        </section>
      </div>

      <section className="section">
        <div className="section-title">
          <h2 className="h-section">Payroll register</h2>
          <span className="meta">{data.employees.filter((e) => e.active).length} active people</span>
        </div>
        <DataTable
          rows={data.employees.filter((e) => e.active)}
          columns={columns}
          rowKey={(e) => e.id}
          caption="Payroll register for every active employee"
          initialSort={{ key: "name", dir: "asc" }}
          onRowActivate={(e) => navigate(`/payroll?employee=${e.id}`)}
        />
      </section>

      <section className="section">
        <div className="section-title">
          <h2 className="h-section">Run history</h2>
        </div>
        <div className="card">
          <ul>
            {[...data.payroll]
              .sort((a, b) => (a.period < b.period ? 1 : -1))
              .map((run) => (
                <li key={run.id} className="row between g16 wrap" style={{ padding: "13px 20px", borderBottom: "1px solid var(--hairline)" }}>
                  <span className="stack">
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{fmtMonthYear(run.period)}</span>
                    <span className="meta">
                      {run.processedOn ? `Processed ${fmtDate(run.processedOn)}` : "Still open"} · {fmtNumber(run.headcount)} people
                    </span>
                  </span>
                  <span className="row g16">
                    <span className="mono-lg">{fmtMoney(run.netTotal)}</span>
                    {run.status === "processed" ? <span className="chip chip-present">Processed</span> : <span className="chip chip-pending">Draft</span>}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      </section>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Close ${draft ? fmtMonthYear(draft.period) : "this run"}?`}
        description="Closing a run fixes the figures for the period and makes slips available."
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={closeRun}>
              Close the run
            </button>
          </>
        }
      >
        <dl className="dl">
          <dt>People paid</dt>
          <dd className="mono-lg">{fmtNumber(totals.headcount)}</dd>
          <dt>Net to pay</dt>
          <dd className="mono-lg">{fmtMoney(totals.net)}</dd>
        </dl>
      </Modal>
    </div>
  );
}
