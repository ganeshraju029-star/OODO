import { useMemo, useState, type MouseEvent } from "react";
import { useSearchParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import DataTable, { type Column } from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import { AttendanceChip } from "../components/StatusChip";
import {
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconInfo,
  IconPencil,
  IconSearch,
} from "../components/Icons";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";
import { useViewedEmployee } from "../lib/viewing";
import { amendAttendance, useData } from "../lib/store";
import type { AttendanceRecord, AttendanceStatus, Employee } from "../lib/types";
import { extraWorkedMinutes, isCompanyHoliday, recordsFor, summarise, workedMinutes } from "../lib/metrics";
import { attendanceCSV } from "../lib/export-actions";
import { ATTENDANCE_LABEL } from "../lib/format";
import {
  addDays,
  fmtClock24,
  fmtDate,
  fmtDuration,
  fmtMonthYear,
  isWeekend,
  monthKey,
  todayISO,
} from "../lib/time";

export default function Attendance() {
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
        title="Attendance"
        sub={
          mode === "org"
            ? "Everyone present today, plus the ability to amend a day if the record is wrong."
            : isOther
              ? `${employee.name}'s day-wise attendance for the month.`
              : "Your day-wise attendance for the month — check-in, check-out, hours worked."
        }
        actions={
          isHR && (
            <div className="segmented" role="group" aria-label="Attendance scope">
              <button aria-pressed={mode === "org"} onClick={() => setChosen("org")}>
                Everyone today
              </button>
              <button aria-pressed={mode === "person"} onClick={() => setChosen("person")}>
                {isOther ? employee.name.split(" ")[0] : "Just me"}
              </button>
            </div>
          )
        }
      />

      {mode === "org" ? (
        <OrgAttendance viewer={user} />
      ) : (
        <PersonAttendance employee={employee} viewer={user} isOther={isOther} />
      )}
    </>
  );
}

/* =========================================================================
   One person — day-wise for the current month, per the reference
   ====================================================================== */

function PersonAttendance({
  employee,
  viewer,
  isOther,
}: {
  employee: Employee;
  viewer: Employee;
  isOther: boolean;
}) {
  const data = useData();
  const today = todayISO();
  const [month, setMonth] = useState(monthKey(today));
  const [amendingDate, setAmendingDate] = useState<string | null>(null);

  const records = useMemo(() => recordsFor(data, employee.id), [data, employee.id]);
  const byDate = useMemo(() => new Map(records.map((r) => [r.date, r])), [records]);

  const monthRecords = records.filter((r) => r.date.startsWith(month));
  const summary = summarise(monthRecords, today);
  const leavesCount = monthRecords.filter((r) => r.status === "leave").length;

  const shift = (dir: number) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 1 + dir, 1);
    setMonth(monthKey(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`));
  };

  const rows = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const out: { date: string; record?: AttendanceRecord }[] = [];
    for (let d = daysInMonth; d >= 1; d -= 1) {
      const date = `${month}-${String(d).padStart(2, "0")}`;
      if (date > today) continue;
      out.push({ date, record: byDate.get(date) });
    }
    return out;
  }, [month, byDate, today]);

  const columns: Column<{ date: string; record?: AttendanceRecord }>[] = [
    {
      key: "date",
      header: "Date",
      sortValue: (r) => r.date,
      render: (r) => (
        <span>
          {fmtDate(r.date)}
          {isWeekend(r.date) && <span className="meta"> · weekend</span>}
          {holidayName(data, r.date) && <span className="meta"> · {holidayName(data, r.date)}</span>}
        </span>
      ),
    },
    {
      key: "in",
      header: "Check In",
      numeric: true,
      sortValue: (r) => r.record?.checkIn ?? -1,
      render: (r) => fmtClock24(r.record?.checkIn ?? null),
    },
    {
      key: "out",
      header: "Check Out",
      numeric: true,
      sortValue: (r) => r.record?.checkOut ?? -1,
      render: (r) => fmtClock24(r.record?.checkOut ?? null),
    },
    {
      key: "worked",
      header: "Work Hours",
      numeric: true,
      sortValue: (r) => workedMinutes(r.record, today),
      render: (r) => fmtDuration(workedMinutes(r.record, today)),
    },
    {
      key: "extra",
      header: "Extra Hours",
      numeric: true,
      sortValue: (r) => extraWorkedMinutes(r.record, employee, today),
      render: (r) => fmtDuration(extraWorkedMinutes(r.record, employee, today)),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.record?.status ?? (isWeekend(r.date) ? "weekend" : "—"),
      render: (r) =>
        r.record ? (
          <AttendanceChip status={r.record.status} />
        ) : isCompanyHoliday(data, r.date) ? (
          <AttendanceChip status="holiday" />
        ) : isWeekend(r.date) ? (
          <AttendanceChip status="weekend" />
        ) : (
          <span className="chip chip-neutral">No record</span>
        ),
    },
    ...(viewer.role === "hr"
      ? [
          {
            key: "amend",
            header: "Amend",
            srHeader: true,
            render: (r: { date: string; record?: AttendanceRecord }) =>
              !isWeekend(r.date) ? (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={(event: MouseEvent) => {
                    event.stopPropagation();
                    setAmendingDate(r.date);
                  }}
                >
                  <IconPencil size={14} />
                </button>
              ) : null,
            width: "1%",
          } satisfies Column<{ date: string; record?: AttendanceRecord }>,
        ]
      : []),
  ];

  return (
    <div className="stack g20">
      {isOther && (
        <p className="banner">
          <IconPencil size={15} />
          You're looking at {employee.name}'s attendance as HR Officer.
        </p>
      )}

      <div className="row between g16 wrap">
        <div className="row g8">
          <button className="btn btn-secondary btn-sm" onClick={() => shift(-1)}>
            <IconChevronLeft size={15} />
          </button>
          <span className="mono-lg" style={{ minWidth: 140, textAlign: "center" }}>
            {fmtMonthYear(month)}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => shift(1)}
            disabled={month >= monthKey(today)}
          >
            <IconChevronRight size={15} />
          </button>
        </div>

        <div className="att-pills">
          <span className="att-pill">
            <strong>{summary.presentDays + summary.halfDays}</strong> days present
          </span>
          <span className="att-pill">
            <strong>{leavesCount}</strong> leaves count
          </span>
          <span className="att-pill">
            <strong>{summary.scheduledDays}</strong> total working days
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState title="Nothing recorded yet" body="This month hasn't started, or the employee joined after it began." />
        </div>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.date}
          caption={`Attendance for ${fmtMonthYear(month)}`}
          initialSort={{ key: "date", dir: "desc" }}
        />
      )}

      {amendingDate && (
        <AmendModal
          employee={employee}
          date={amendingDate}
          record={byDate.get(amendingDate)}
          byName={viewer.name}
          onClose={() => setAmendingDate(null)}
        />
      )}
    </div>
  );
}

/* =========================================================================
   Everyone, today — the admin/HR list view
   ====================================================================== */

function OrgAttendance({ viewer }: { viewer: Employee }) {
  const data = useData();
  const toast = useToast();
  const today = todayISO();

  const [date, setDate] = useState(today);
  const [query, setQuery] = useState("");
  const [amending, setAmending] = useState<Employee | null>(null);

  const byEmployee = useMemo(
    () => new Map(data.attendance.filter((r) => r.date === date).map((r) => [r.employeeId, r])),
    [data.attendance, date]
  );
  const orgHoliday = data.holidays.find((h) => h.date === date);
  const orgIsHoliday = !!orgHoliday;

  interface Row {
    employee: Employee;
    record?: AttendanceRecord;
  }

  const rows = useMemo<Row[]>(() => {
    const needle = query.trim().toLowerCase();
    return data.employees
      .filter((e) => e.active)
      .filter(
        (e) => !needle || `${e.name} ${e.id} ${e.department} ${e.title}`.toLowerCase().includes(needle)
      )
      .map((employee) => ({ employee, record: byEmployee.get(employee.id) }));
  }, [data.employees, byEmployee, query]);

  const columns: Column<Row>[] = [
    {
      key: "name",
      header: "Emp",
      sortValue: (row) => row.employee.name,
      render: (row) => (
        <span className="name-cell">
          <Avatar name={row.employee.name} seed={row.employee.id} photo={row.employee.photo} size="sm" />
          <span className="stack" style={{ minWidth: 0 }}>
            <strong>{row.employee.name}</strong>
            <span className="mono text-slate">{row.employee.id}</span>
          </span>
        </span>
      ),
    },
    {
      key: "in",
      header: "Check In",
      numeric: true,
      sortValue: (row) => row.record?.checkIn ?? 9999,
      render: (row) => fmtClock24(row.record?.checkIn ?? null),
    },
    {
      key: "out",
      header: "Check Out",
      numeric: true,
      sortValue: (row) => row.record?.checkOut ?? 9999,
      render: (row) => fmtClock24(row.record?.checkOut ?? null),
    },
    {
      key: "worked",
      header: "Work Hours",
      numeric: true,
      sortValue: (row) => workedMinutes(row.record, today),
      render: (row) => fmtDuration(workedMinutes(row.record, today)),
    },
    {
      key: "extra",
      header: "Extra Hours",
      numeric: true,
      sortValue: (row) => extraWorkedMinutes(row.record, row.employee, today),
      render: (row) => fmtDuration(extraWorkedMinutes(row.record, row.employee, today)),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (row) => row.record?.status ?? "no record",
      render: (row) =>
        row.record ? (
          <AttendanceChip status={row.record.status} />
        ) : orgIsHoliday ? (
          <AttendanceChip status="holiday" />
        ) : (
          <span className="chip chip-neutral">No record</span>
        ),
    },
    {
      key: "amend",
      header: "Amend",
      srHeader: true,
      render: (row) => (
        <button
          className="btn btn-ghost btn-sm"
          onClick={(event) => {
            event.stopPropagation();
            setAmending(row.employee);
          }}
        >
          <IconPencil size={14} />
        </button>
      ),
      width: "1%",
    },
  ];

  const visibleRecords = rows.map((r) => r.record).filter(Boolean) as AttendanceRecord[];

  return (
    <div className="stack g16">
      {orgHoliday && (
        <p className="banner">
          <IconInfo size={15} />
          {orgHoliday.name} — a company holiday. Nobody's expected to check in today.
        </p>
      )}
      <section className="card">
        <div className="filter-bar">
          <div className="field grow" style={{ minWidth: 220 }}>
            <div className="search-wrap">
              <IconSearch size={16} />
              <input
                className="input"
                placeholder="Search the Attendance list"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>

          <div className="row g8">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setDate((d) => addDays(d, -1))}
            >
              <IconChevronLeft size={15} />
            </button>
            <input
              className="input mono"
              type="date"
              style={{ width: 160 }}
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value || today)}
            />
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setDate((d) => (d < today ? addDays(d, 1) : d))}
              disabled={date >= today}
            >
              <IconChevronRight size={15} />
            </button>
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => {
              void attendanceCSV(visibleRecords, data.employees, date);
              toast({ title: "Export started", body: `${visibleRecords.length} rows for ${fmtDate(date)}.` });
            }}
            disabled={visibleRecords.length === 0}
          >
            <IconDownload size={16} />
            Export
          </button>
        </div>

        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.employee.id}
          caption={`Attendance for ${fmtDate(date)}`}
          initialSort={{ key: "name", dir: "asc" }}
          empty={
            <EmptyState title="No one matches that search" body="Try a different name or Login ID." />
          }
        />
      </section>

      {amending && (
        <AmendModal
          employee={amending}
          date={date}
          record={byEmployee.get(amending.id)}
          byName={viewer.name}
          onClose={() => setAmending(null)}
        />
      )}
    </div>
  );
}

/* =========================================================================
   Amending a day
   ====================================================================== */

function AmendModal({
  employee,
  date,
  record,
  byName,
  onClose,
}: {
  employee: Employee;
  date: string;
  record?: AttendanceRecord;
  byName: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const [status, setStatus] = useState<AttendanceStatus>(record?.status ?? "present");
  const [checkIn, setCheckIn] = useState(record?.checkIn != null ? fmtClock24(record.checkIn) : "");
  const [checkOut, setCheckOut] = useState(record?.checkOut != null ? fmtClock24(record.checkOut) : "");
  const [note, setNote] = useState(record?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const timed = status === "present" || status === "half-day";

  const save = () => {
    const inMins = parseHHMM(checkIn);
    const outMins = parseHHMM(checkOut);

    if (timed && inMins == null) {
      setError("A present or half day needs a check-in time.");
      return;
    }
    if (inMins != null && outMins != null && outMins <= inMins) {
      setError("Check-out has to come after check-in.");
      return;
    }

    amendAttendance(employee.id, date, { status, checkIn: inMins, checkOut: outMins, note }, byName);
    toast({
      title: "Changes saved",
      body: `${employee.name}'s ${fmtDate(date)} is now ${ATTENDANCE_LABEL[status].toLowerCase()}.`,
    });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Amend ${employee.name}'s day`}
      description={`${fmtDate(date)} · ${employee.id}. The record you leave here is what payroll reads.`}
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={save}>
            Save changes
          </button>
        </>
      }
    >
      <div className="stack g16">
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="field">
          <label className="label" htmlFor="amend-status">
            Status
          </label>
          <select
            id="amend-status"
            className="select"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AttendanceStatus);
              setError(null);
            }}
          >
            <option value="present">Present</option>
            <option value="half-day">Half-day</option>
            <option value="absent">Absent</option>
            <option value="leave">On leave</option>
            <option value="holiday">Holiday</option>
          </select>
        </div>

        {timed ? (
          <div className="row g16">
            <div className="field grow">
              <label className="label" htmlFor="amend-in">
                Check in
              </label>
              <input
                id="amend-in"
                className="input mono-lg"
                type="time"
                value={checkIn}
                onChange={(event) => {
                  setCheckIn(event.target.value);
                  setError(null);
                }}
              />
            </div>
            <div className="field grow">
              <label className="label" htmlFor="amend-out">
                Check out
              </label>
              <input
                id="amend-out"
                className="input mono-lg"
                type="time"
                value={checkOut}
                onChange={(event) => {
                  setCheckOut(event.target.value);
                  setError(null);
                }}
              />
            </div>
          </div>
        ) : (
          <p className="form-note">
            Marking the day {ATTENDANCE_LABEL[status].toLowerCase()} clears any recorded times.
          </p>
        )}

        <div className="field">
          <label className="label" htmlFor="amend-note">
            Note
          </label>
          <textarea
            id="amend-note"
            className="textarea"
            value={note}
            placeholder="Why the record changed — the employee sees this."
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}

function holidayName(data: ReturnType<typeof useData>, date: string): string | undefined {
  return data.holidays.find((h) => h.date === date)?.name;
}

function parseHHMM(value: string): number | null {
  if (!value) return null;
  const [h, m] = value.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}
