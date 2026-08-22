import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import { LeaveStatusChip, LeaveTypeChip } from "../components/StatusChip";
import { LeaveSequence } from "../components/Sequence";
import { IconAlert, IconCheck, IconPaperclip, IconPlus, IconX } from "../components/Icons";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";
import { useViewedEmployee } from "../lib/viewing";
import { decideLeave, submitLeave, useData } from "../lib/store";
import type { Employee, LeaveRequest, LeaveType } from "../lib/types";
import { leaveFor, pendingQueue } from "../lib/metrics";
import { LEAVE_LABEL } from "../lib/format";
import {
  addDays,
  businessDays,
  diffDays,
  fmtMonthYear,
  fmtRange,
  monthKey,
  relativeFrom,
  todayISO,
} from "../lib/time";

export default function TimeOff() {
  const { user } = useAuth();
  const { employee, isOther } = useViewedEmployee();
  const [tab, setTab] = useState<"queue" | "mine">(user?.role === "hr" && !isOther ? "queue" : "mine");

  if (!user || !employee) return null;
  const isHR = user.role === "hr";

  return (
    <>
      <PageHead
        title="Time Off"
        sub={
          isHR && tab === "queue"
            ? "Requests waiting on a decision. A rejection always carries a reason."
            : "Your balances, your calendar, and a one-screen way to apply."
        }
        actions={
          isHR && (
            <div className="segmented" role="group" aria-label="Time off view">
              <button aria-pressed={tab === "queue"} onClick={() => setTab("queue")}>
                Queue
              </button>
              <button aria-pressed={tab === "mine"} onClick={() => setTab("mine")}>
                {isOther ? employee.name.split(" ")[0] : "My time off"}
              </button>
            </div>
          )
        }
      />

      {isHR && tab === "queue" ? <ApprovalQueue admin={user} /> : <MyTimeOff employee={employee} isOther={isOther} />}
    </>
  );
}

function useJustDecided(requests: LeaveRequest[]): Set<string> {
  const previous = useRef<Map<string, string>>(new Map());
  const [landed, setLanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    const changed = new Set<string>();
    for (const request of requests) {
      const before = previous.current.get(request.id);
      if (before && before !== request.status && (request.status === "approved" || request.status === "rejected")) {
        changed.add(request.id);
      }
      previous.current.set(request.id, request.status);
    }
    if (changed.size) {
      setLanded(changed);
      const id = window.setTimeout(() => setLanded(new Set()), 500);
      return () => window.clearTimeout(id);
    }
  }, [requests]);

  return landed;
}

/* =========================================================================
   Balance headers — always shown, exactly as the reference states them
   ====================================================================== */

function BalanceHeaders({ employee }: { employee: Employee }) {
  return (
    <div className="balance-headers">
      <div className="balance-card">
        <p className="balance-label">Paid Time Off</p>
        <p className="balance-value">
          {employee.leaveBalance.paid} <span>Days Available</span>
        </p>
      </div>
      <div className="balance-card">
        <p className="balance-label">Sick Time off</p>
        <p className="balance-value">
          {employee.leaveBalance.sick} <span>Days Available</span>
        </p>
      </div>
    </div>
  );
}

/* =========================================================================
   Employee (or HR viewing one person) — balances, calendar, apply
   ====================================================================== */

function MyTimeOff({ employee, isOther }: { employee: Employee; isOther: boolean }) {
  const data = useData();
  const [applying, setApplying] = useState(false);
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [expanded, setExpanded] = useState<string | null>(null);

  const requests = useMemo(() => leaveFor(data, employee.id), [data, employee.id]);
  const landed = useJustDecided(requests);
  const byId = useMemo(() => new Map(data.employees.map((e) => [e.id, e])), [data.employees]);

  return (
    <div className="stack g24">
      {isOther && (
        <p className="banner">
          <IconAlert size={15} />
          You're looking at {employee.name}'s time off as HR Officer.
        </p>
      )}

      <div className="row between g16 wrap">
        <BalanceHeaders employee={employee} />
        {!isOther && (
          <button className="btn btn-primary" onClick={() => setApplying(true)}>
            <IconPlus size={16} />
            NEW
          </button>
        )}
      </div>

      <TimeOffCalendar month={month} onMonth={setMonth} requests={requests} />

      <section className="section">
        <div className="section-title">
          <h2 className="h-section">{isOther ? `${employee.name.split(" ")[0]}'s requests` : "Your requests"}</h2>
          <span className="meta">{requests.length} in total</span>
        </div>

        {requests.length === 0 ? (
          <div className="card">
            <EmptyState title="No time off taken yet" body="When you apply, it'll show up here with where it's got to." />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Time off history — select a row to see where it's got to</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="th-plain">Type</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Start Date</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">End Date</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const isOpen = expanded === request.id;
                  return (
                    <Fragment key={request.id}>
                      <tr
                        className={landed.has(request.id) ? "decision-landed" : ""}
                        data-interactive="true"
                        tabIndex={0}
                        onClick={() => setExpanded(isOpen ? null : request.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setExpanded(isOpen ? null : request.id);
                          }
                        }}
                      >
                        <td>
                          <LeaveTypeChip type={request.type} />
                        </td>
                        <td>{fmtRange(request.from, request.from)}</td>
                        <td>{fmtRange(request.to, request.to)}</td>
                        <td>
                          <div className="stack g4">
                            <LeaveStatusChip status={request.status} />
                            {request.decisionComment && (
                              <span className="meta">
                                {byId.get(request.decidedBy ?? "")?.name ?? "HR"}: {request.decisionComment}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={4} style={{ background: "var(--surface-sunk)" }}>
                            <LeaveSequence
                              status={request.status}
                              submittedAt={request.submittedAt}
                              decidedAt={request.decidedAt}
                              decidedByName={byId.get(request.decidedBy ?? "")?.name}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {applying && <ApplyModal employee={employee} onClose={() => setApplying(false)} />}
    </div>
  );
}

/* --- month calendar, coloured markers for time off ------------------------ */

function TimeOffCalendar({
  month,
  onMonth,
  requests,
}: {
  month: string;
  onMonth: (m: string) => void;
  requests: LeaveRequest[];
}) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const leadingBlanks = (first.getDay() + 6) % 7; // Monday-first grid

  const byDate = useMemo(() => {
    const map = new Map<string, LeaveRequest>();
    for (const r of requests) {
      let cursor = r.from;
      while (cursor <= r.to) {
        map.set(cursor, r);
        cursor = addDays(cursor, 1);
      }
    }
    return map;
  }, [requests]);

  const shift = (dir: number) => {
    const d = new Date(y, m - 1 + dir, 1);
    onMonth(monthKey(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`));
  };

  const cells: Array<{ date: string; day: number } | null> = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      date: `${month}-${String(i + 1).padStart(2, "0")}`,
      day: i + 1,
    })),
  ];

  return (
    <section className="card card-pad stack g16">
      <div className="row between">
        <h3 className="h-section">{fmtMonthYear(month)}</h3>
        <div className="row g8">
          <button className="btn btn-secondary btn-sm" onClick={() => shift(-1)}>
            ‹
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => shift(1)}>
            ›
          </button>
        </div>
      </div>
      <div className="cal-grid">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <span key={d} className="cal-weekday">
            {d}
          </span>
        ))}
        {cells.map((cell, i) => {
          if (!cell) return <span key={`b${i}`} />;
          const request = byDate.get(cell.date);
          const tone = request ? (request.status === "approved" ? "approved" : request.status === "rejected" ? "rejected" : "pending") : undefined;
          return (
            <span key={cell.date} className="cal-day" data-tone={tone} title={request ? `${LEAVE_LABEL[request.type]} — ${request.status}` : undefined}>
              {cell.day}
            </span>
          );
        })}
      </div>
      <div className="row g16 wrap">
        <LegendDot tone="approved" label="Approved" />
        <LegendDot tone="pending" label="Waiting" />
        <LegendDot tone="rejected" label="Not approved" />
      </div>
    </section>
  );
}

function LegendDot({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="row g6 meta">
      <span className="cal-legend-dot" data-tone={tone} />
      {label}
    </span>
  );
}

/* --- apply / request modal, matching the reference's fields exactly ------ */

function ApplyModal({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const toast = useToast();
  const today = todayISO();

  const [type, setType] = useState<LeaveType>("paid");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [remarks, setRemarks] = useState("");
  const [attachment, setAttachment] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const days = from && to && diffDays(from, to) >= 0 ? businessDays(from, to) : 0;
  const balance = employee.leaveBalance[type];

  const submit = () => {
    const next: Record<string, string | undefined> = {};
    if (diffDays(from, to) < 0) next.to = "The last day can't come before the first.";
    if (days === 0) next.to = "That range is all weekend — pick at least one working day.";
    if (type === "sick" && !attachment) next.attachment = "Attach a medical certificate for sick leave.";
    if (type !== "unpaid" && days > balance) {
      next.form = `You have ${balance} ${type} day${balance === 1 ? "" : "s"} left, and this request is for ${days}.`;
    }
    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }

    submitLeave({ employeeId: employee.id, type, from, to, remarks, attachmentName: attachment ?? undefined });
    toast({ title: "Time off request sent", body: `${days} day${days === 1 ? "" : "s"} of ${LEAVE_LABEL[type].toLowerCase()}.` });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Time off Type Request"
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Refuse
          </button>
          <button className="btn btn-primary" onClick={submit}>
            Submit
          </button>
        </>
      }
    >
      <div className="stack g16">
        {errors.form && (
          <p className="form-error" role="alert">
            <IconAlert size={16} />
            <span>{errors.form}</span>
          </p>
        )}

        <div className="field">
          <label className="label">Employee</label>
          <input className="input" value={employee.name} disabled />
        </div>

        <div className="field">
          <label className="label" htmlFor="req-type">
            Time off Type
          </label>
          <select
            id="req-type"
            className="select"
            value={type}
            onChange={(event) => {
              setType(event.target.value as LeaveType);
              setErrors({});
            }}
          >
            <option value="paid">Paid Time Off</option>
            <option value="sick">Sick Leave</option>
            <option value="unpaid">Unpaid Leaves</option>
          </select>
        </div>

        <div className="row g16">
          <div className="field grow">
            <label className="label" htmlFor="req-from">
              Validity Period — From
            </label>
            <input
              id="req-from"
              className="input"
              type="date"
              value={from}
              onChange={(event) => {
                setFrom(event.target.value);
                if (diffDays(event.target.value, to) < 0) setTo(event.target.value);
                setErrors({});
              }}
            />
          </div>
          <div className="field grow">
            <label className="label" htmlFor="req-to">
              To
            </label>
            <input
              id="req-to"
              className="input"
              type="date"
              value={to}
              min={from}
              onChange={(event) => {
                setTo(event.target.value);
                setErrors({});
              }}
            />
            {errors.to && <p className="field-error">{errors.to}</p>}
          </div>
        </div>

        <div className="field">
          <label className="label">Allocation</label>
          <input className="input mono-lg" value={`${days.toFixed(2)} Days`} disabled />
        </div>

        {type === "sick" && (
          <div className="field">
            <label className="label">Attachment</label>
            <label className="attach-picker">
              <IconPaperclip size={16} />
              {attachment ?? "Attach a medical certificate"}
              <input
                type="file"
                accept="application/pdf,image/*"
                className="sr-only"
                onChange={(event) => setAttachment(event.target.files?.[0]?.name ?? null)}
              />
            </label>
            {errors.attachment && <p className="field-error">{errors.attachment}</p>}
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor="req-remarks">
            Remarks
          </label>
          <textarea id="req-remarks" className="textarea" value={remarks} onChange={(event) => setRemarks(event.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================================
   HR queue — inline approve/reject
   ====================================================================== */

function ApprovalQueue({ admin }: { admin: Employee }) {
  const data = useData();
  const queue = useMemo(() => pendingQueue(data), [data]);
  const byId = useMemo(() => new Map(data.employees.map((e) => [e.id, e])), [data.employees]);
  const landed = useJustDecided(data.leave);
  const [rejecting, setRejecting] = useState<LeaveRequest | null>(null);

  return (
    <div className="stack g20">
      <section className="section" style={{ marginTop: 0 }}>
        <div className="section-title">
          <h2 className="h-section">Time Off</h2>
          <span className="meta">{queue.length} waiting</span>
        </div>

        {queue.length === 0 ? (
          <div className="card">
            <EmptyState title="The queue is clear" body="Every request has a decision. New ones will land here." />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Time off approvals queue</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="th-plain">Name</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Start Date</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">End Date</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Time off Type</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Status</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain sr-only">Decide</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {queue.map((request) => {
                  const person = byId.get(request.employeeId);
                  return (
                    <tr key={request.id} className={landed.has(request.id) ? "decision-landed" : ""}>
                      <td>
                        <span className="name-cell">
                          <Avatar name={person?.name ?? "?"} seed={request.employeeId} photo={person?.photo} size="sm" />
                          <strong style={{ fontSize: 13.5 }}>{person?.name}</strong>
                        </span>
                      </td>
                      <td>{fmtRange(request.from, request.from)}</td>
                      <td>{fmtRange(request.to, request.to)}</td>
                      <td>
                        <LeaveTypeChip type={request.type} />
                      </td>
                      <td>
                        <LeaveStatusChip status={request.status} />
                      </td>
                      <td>
                        <div className="row g6">
                          <button
                            className="icon-action icon-action-approve"
                            aria-label={`Approve ${person?.name}'s request`}
                            onClick={() => {
                              decideLeave(request.id, "approved", admin.id);
                            }}
                          >
                            <IconCheck size={15} />
                          </button>
                          <button
                            className="icon-action icon-action-reject"
                            aria-label={`Reject ${person?.name}'s request`}
                            onClick={() => setRejecting(request)}
                          >
                            <IconX size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-title">
          <h2 className="h-section">Recently decided</h2>
        </div>
        <RecentlyDecided data={data} byId={byId} />
      </section>

      {rejecting && (
        <RejectModal
          request={rejecting}
          adminId={admin.id}
          onClose={() => setRejecting(null)}
        />
      )}
    </div>
  );
}

function RecentlyDecided({
  data,
  byId,
}: {
  data: ReturnType<typeof useData>;
  byId: Map<string, Employee>;
}) {
  const decided = [...data.leave]
    .filter((l) => l.status === "approved" || l.status === "rejected")
    .sort((a, b) => ((a.decidedAt ?? "") < (b.decidedAt ?? "") ? 1 : -1))
    .slice(0, 10);

  if (decided.length === 0) {
    return (
      <div className="card">
        <EmptyState title="Nothing decided yet" body="Decisions you make will be listed here." />
      </div>
    );
  }

  return (
    <div className="card">
      <ul>
        {decided.map((request) => {
          const person = byId.get(request.employeeId);
          return (
            <li key={request.id} className="row between g16 wrap" style={{ padding: "12px 20px", borderBottom: "1px solid var(--hairline)" }}>
              <span className="row g12" style={{ minWidth: 0 }}>
                <Avatar name={person?.name ?? "?"} seed={request.employeeId} photo={person?.photo} size="sm" />
                <span className="stack">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{person?.name}</span>
                  <span className="meta">
                    {fmtRange(request.from, request.to)} · {LEAVE_LABEL[request.type]}
                  </span>
                </span>
              </span>
              <span className="row g12">
                <span className="mono text-slate">{request.decidedAt ? relativeFrom(request.decidedAt) : ""}</span>
                <LeaveStatusChip status={request.status} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RejectModal({
  request,
  adminId,
  onClose,
}: {
  request: LeaveRequest;
  adminId: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reject = () => {
    if (comment.trim().length < 8) {
      setError("Say why, in a sentence — the employee sees this.");
      return;
    }
    decideLeave(request.id, "rejected", adminId, comment);
    toast({ title: "Time off not approved", body: "Your comment has been sent with the decision.", tone: "rejected" });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Reject this request?"
      description="A rejection always carries a reason — it's sent straight to the employee."
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-reject" onClick={reject}>
            Send rejection
          </button>
        </>
      }
    >
      <div className="field">
        <label className="label" htmlFor="reject-comment">
          Why isn't this approved?
        </label>
        <textarea
          id="reject-comment"
          className="textarea"
          autoFocus
          value={comment}
          aria-invalid={!!error}
          onChange={(event) => {
            setComment(event.target.value);
            setError(null);
          }}
        />
        {error && (
          <p className="field-error">
            <IconAlert size={14} />
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
