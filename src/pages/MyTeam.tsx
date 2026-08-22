import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import { AttendanceChip, LeaveTypeChip } from "../components/StatusChip";
import { IconAlert, IconCheck, IconX } from "../components/Icons";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";
import { decideLeave, useData } from "../lib/store";
import type { AttendanceStatus, LeaveRequest } from "../lib/types";
import { directReportsOf } from "../lib/metrics";
import { LEAVE_LABEL } from "../lib/format";
import { fmtRange, relativeFrom, todayISO } from "../lib/time";

/**
 * A manager's own view of their direct reports — no HR role required, just
 * people whose managerId points here. Deliberately smaller than the full
 * HR queue: only this manager's people, only what's waiting on them.
 */
export default function MyTeam() {
  const { user } = useAuth();
  const data = useData();
  const navigate = useNavigate();
  const [rejecting, setRejecting] = useState<LeaveRequest | null>(null);

  const reports = useMemo(
    () => (user ? directReportsOf(data, user.id) : []),
    [data, user]
  );
  const reportIds = useMemo(() => new Set(reports.map((r) => r.id)), [reports]);

  const today = todayISO();
  const attendanceToday = useMemo(
    () => new Map(data.attendance.filter((r) => r.date === today).map((r) => [r.employeeId, r])),
    [data.attendance, today]
  );

  const pending = useMemo(
    () =>
      data.leave
        .filter((l) => reportIds.has(l.employeeId) && (l.status === "submitted" || l.status === "under-review"))
        .sort((a, b) => (a.submittedAt > b.submittedAt ? 1 : -1)),
    [data.leave, reportIds]
  );

  if (!user) return null;

  if (reports.length === 0) {
    return (
      <>
        <PageHead title="My Team" sub="Your direct reports — their attendance today, and any time off waiting on you." />
        <div className="card">
          <EmptyState
            title="You don't manage anyone yet"
            body="Once someone's profile lists you as their manager, they'll show up here."
          />
        </div>
      </>
    );
  }

  const byStatus = (status: AttendanceStatus | "not-in") =>
    reports.filter((r) => (attendanceToday.get(r.id)?.status ?? "not-in") === status).length;

  return (
    <>
      <PageHead
        title="My Team"
        sub={`${reports.length} direct report${reports.length === 1 ? "" : "s"} — their attendance today, and any time off waiting on you.`}
      />

      <div className="stack g32">
        <section>
          <div className="section-title">
            <h2 className="h-section">Today</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Your team's attendance today</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="th-plain">Name</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Title</span>
                  </th>
                  <th scope="col">
                    <span className="th-plain">Status</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => {
                  const record = attendanceToday.get(report.id);
                  return (
                    <tr
                      key={report.id}
                      data-interactive="true"
                      tabIndex={0}
                      onClick={() => navigate(`/profile?employee=${report.id}`)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") navigate(`/profile?employee=${report.id}`);
                      }}
                    >
                      <td>
                        <span className="name-cell">
                          <Avatar name={report.name} seed={report.id} photo={report.photo} size="sm" />
                          <strong style={{ fontSize: 13.5 }}>{report.name}</strong>
                        </span>
                      </td>
                      <td>
                        <span className="meta">{report.title}</span>
                      </td>
                      <td>
                        {record ? (
                          <AttendanceChip status={record.status} />
                        ) : (
                          <span className="chip chip-neutral">Not in yet</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="meta" style={{ marginTop: 10 }}>
            {byStatus("present") + byStatus("half-day")} present · {byStatus("absent")} absent ·{" "}
            {byStatus("leave")} on leave
          </p>
        </section>

        <section className="section">
          <div className="section-title">
            <h2 className="h-section">Time off waiting on you</h2>
            <span className="meta">{pending.length} request{pending.length === 1 ? "" : "s"}</span>
          </div>

          {pending.length === 0 ? (
            <div className="card">
              <EmptyState title="Nothing waiting" body="Requests from your team will land here as they come in." />
            </div>
          ) : (
            <ul className="leave-list">
              {pending.map((request) => {
                const person = reports.find((r) => r.id === request.employeeId);
                return (
                  <li key={request.id} className="card leave-card">
                    <div className="leave-card-top">
                      <div className="row g12">
                        <Avatar name={person?.name ?? "?"} seed={request.employeeId} size="lg" />
                        <div className="stack g4">
                          <p className="leave-dates">{person?.name}</p>
                          <p className="meta">{fmtRange(request.from, request.to)}</p>
                        </div>
                      </div>
                      <LeaveTypeChip type={request.type} />
                    </div>
                    {request.remarks && <p className="leave-remarks">{request.remarks}</p>}
                    <p className="meta">Applied {relativeFrom(request.submittedAt)}</p>
                    <div className="row g8">
                      <button
                        className="btn btn-approve"
                        onClick={() => decideLeave(request.id, "approved", user.id)}
                      >
                        <IconCheck size={16} />
                        Approve
                      </button>
                      <button className="btn btn-reject" onClick={() => setRejecting(request)}>
                        <IconX size={16} />
                        Reject
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {rejecting && (
        <RejectModal request={rejecting} managerId={user.id} onClose={() => setRejecting(null)} />
      )}
    </>
  );
}

function RejectModal({
  request,
  managerId,
  onClose,
}: {
  request: LeaveRequest;
  managerId: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const reject = () => {
    if (comment.trim().length < 8) {
      setError("Say why, in a sentence — they see this.");
      return;
    }
    decideLeave(request.id, "rejected", managerId, comment);
    toast({
      title: "Time off not approved",
      body: `${LEAVE_LABEL[request.type]} declined, with your comment.`,
      tone: "rejected",
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Reject this request?"
      description="A rejection always carries a reason — it's sent straight to them."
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
        <label className="label" htmlFor="team-reject-comment">
          Why isn't this approved?
        </label>
        <textarea
          id="team-reject-comment"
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
