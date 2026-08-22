import type { AttendanceRecord, DayflowData, Employee, LeaveRequest } from "./types";
import {
  deductionsMonthly,
  extraMinutes,
  grossAnnual,
  netAnnual,
  netMonthly,
} from "./salary";
import { addDays, isWeekend, nowMinutes, todayISO } from "./time";

/** Anyone in before 09:15 counts as on time — that's the streak rule. */
export const ON_TIME_CUTOFF = 9 * 60 + 15;

export { deductionsMonthly, grossAnnual, netAnnual, netMonthly };

export function workedMinutes(
  record: AttendanceRecord | undefined,
  today = todayISO()
): number {
  if (!record?.checkIn) return 0;
  if (record.checkOut != null) return Math.max(0, record.checkOut - record.checkIn);
  // Still on the clock — measure against now, but only for today.
  if (record.date === today) return Math.max(0, nowMinutes() - record.checkIn);
  return 0;
}

/** Minutes worked beyond the employee's scheduled day. */
export function extraWorkedMinutes(
  record: AttendanceRecord | undefined,
  employee: Employee,
  today = todayISO()
): number {
  return extraMinutes(workedMinutes(record, today), employee.salary);
}

export interface DaySnapshot {
  present: number;
  absent: number;
  halfDay: number;
  onLeave: number;
  notIn: number;
  headcount: number;
}

export function daySnapshot(data: DayflowData, date = todayISO()): DaySnapshot {
  const active = data.employees.filter((e) => e.active);
  const byId = new Map(
    data.attendance.filter((r) => r.date === date).map((r) => [r.employeeId, r])
  );

  const snap: DaySnapshot = {
    present: 0,
    absent: 0,
    halfDay: 0,
    onLeave: 0,
    notIn: 0,
    headcount: active.length,
  };

  for (const employee of active) {
    const record = byId.get(employee.id);
    if (!record) {
      snap.notIn += 1;
      continue;
    }
    if (record.status === "present") snap.present += 1;
    else if (record.status === "half-day") snap.halfDay += 1;
    else if (record.status === "leave") snap.onLeave += 1;
    else if (record.status === "absent") snap.absent += 1;
    else snap.notIn += 1;
  }
  return snap;
}

export function recordsFor(data: DayflowData, employeeId: string): AttendanceRecord[] {
  return data.attendance
    .filter((r) => r.employeeId === employeeId)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Consecutive working days, most recent first, with an on-time check-in. */
export function onTimeStreak(records: AttendanceRecord[], today = todayISO()): number {
  const byDate = new Map(records.map((r) => [r.date, r]));
  let streak = 0;
  let cursor = today;

  // A day that hasn't happened yet shouldn't break the streak — but an
  // absence recorded for today is a decision, not a pending day, so it must
  // still count against the run.
  const start = byDate.get(today);
  if (!start || (start.checkIn == null && start.status !== "absent")) {
    cursor = addDays(today, -1);
  }

  for (let guard = 0; guard < 400; guard += 1) {
    if (isWeekend(cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    const record = byDate.get(cursor);
    if (!record) break;
    if (record.status === "leave") {
      // Approved leave is neutral: it neither extends nor breaks a streak.
      cursor = addDays(cursor, -1);
      continue;
    }
    if (record.checkIn == null || record.checkIn > ON_TIME_CUTOFF) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export interface PeriodSummary {
  workedMinutes: number;
  scheduledDays: number;
  presentDays: number;
  halfDays: number;
  absentDays: number;
  leaveDays: number;
  avgCheckIn: number | null;
  avgCheckOut: number | null;
  attendanceRate: number;
}

export function summarise(records: AttendanceRecord[], today = todayISO()): PeriodSummary {
  let worked = 0;
  let present = 0;
  let half = 0;
  let absent = 0;
  let leave = 0;
  let inSum = 0;
  let inCount = 0;
  let outSum = 0;
  let outCount = 0;

  for (const record of records) {
    worked += workedMinutes(record, today);
    if (record.status === "present") present += 1;
    else if (record.status === "half-day") half += 1;
    else if (record.status === "absent") absent += 1;
    else if (record.status === "leave") leave += 1;

    if (record.checkIn != null) {
      inSum += record.checkIn;
      inCount += 1;
    }
    if (record.checkOut != null) {
      outSum += record.checkOut;
      outCount += 1;
    }
  }

  const scheduled = present + half + absent + leave;
  const attended = present + half * 0.5;
  const countable = present + half + absent;

  return {
    workedMinutes: worked,
    scheduledDays: scheduled,
    presentDays: present,
    halfDays: half,
    absentDays: absent,
    leaveDays: leave,
    avgCheckIn: inCount ? Math.round(inSum / inCount) : null,
    avgCheckOut: outCount ? Math.round(outSum / outCount) : null,
    attendanceRate: countable ? attended / countable : 1,
  };
}

/* --- leave -------------------------------------------------------------- */

export function leaveFor(data: DayflowData, employeeId: string): LeaveRequest[] {
  return data.leave
    .filter((l) => l.employeeId === employeeId)
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
}

/** The queue, oldest request first — the one that's been waiting longest is
    the one that needs a decision. */
export function pendingQueue(data: DayflowData): LeaveRequest[] {
  return data.leave
    .filter((l) => l.status === "submitted" || l.status === "under-review")
    .sort((a, b) => (a.submittedAt > b.submittedAt ? 1 : -1));
}

export function leaveDaysTaken(requests: LeaveRequest[], type?: LeaveRequest["type"]): number {
  return requests
    .filter((l) => l.status === "approved" && (!type || l.type === type))
    .reduce((sum, l) => sum + l.days, 0);
}

/* --- payroll ------------------------------------------------------------ */

export function payrollTotals(employees: Employee[]) {
  const active = employees.filter((e) => e.active);
  return {
    headcount: active.length,
    gross: active.reduce((sum, e) => sum + e.salary.monthlyWage, 0),
    net: active.reduce((sum, e) => sum + netMonthly(e.salary), 0),
    deductions: active.reduce((sum, e) => sum + deductionsMonthly(e.salary), 0),
  };
}

/**
 * The checks HR runs before closing a month. Each one names the employee and
 * says what to do about it, so the list is actionable rather than a score.
 */
export interface PayrollCheck {
  id: string;
  severity: "blocking" | "review" | "clear";
  title: string;
  detail: string;
  employees: Employee[];
}

export function payrollChecks(data: DayflowData): PayrollCheck[] {
  const active = data.employees.filter((e) => e.active);
  const today = todayISO();
  const monthStart = `${today.slice(0, 7)}-01`;

  const noSalary = active.filter((e) => e.salary.monthlyWage <= 0);
  const noBank = active.filter((e) => !e.bankAccountNumber || !e.residingAddress);
  const negativeNet = active.filter(
    (e) => e.salary.monthlyWage > 0 && netMonthly(e.salary) <= 0
  );

  const absentIds = new Set(
    data.attendance
      .filter((r) => r.date >= monthStart && r.date <= today && r.status === "absent")
      .map((r) => r.employeeId)
  );
  const unexplained = active.filter((e) => {
    const count = data.attendance.filter(
      (r) =>
        r.employeeId === e.id &&
        r.date >= monthStart &&
        r.date <= today &&
        r.status === "absent"
    ).length;
    return absentIds.has(e.id) && count >= 3;
  });

  const pendingThisMonth = data.leave.filter(
    (l) =>
      (l.status === "submitted" || l.status === "under-review") &&
      l.from <= today &&
      l.to >= monthStart
  );
  const pendingPeople = active.filter((e) => pendingThisMonth.some((l) => l.employeeId === e.id));

  return [
    {
      id: "missing-salary",
      severity: noSalary.length ? "blocking" : "clear",
      title: "Every active employee has a salary structure",
      detail: noSalary.length
        ? "Set a monthly wage on each profile before running payroll — these people would be paid nothing."
        : "No one on the active roster is missing a salary structure.",
      employees: noSalary,
    },
    {
      id: "negative-net",
      severity: negativeNet.length ? "blocking" : "clear",
      title: "Deductions never exceed the monthly wage",
      detail: negativeNet.length
        ? "PF and professional tax add up to more than the wage here, which would produce a negative slip."
        : "Every structure leaves a positive net figure.",
      employees: negativeNet,
    },
    {
      id: "leave-undecided",
      severity: pendingPeople.length ? "review" : "clear",
      title: "Time off overlapping this month is decided",
      detail: pendingPeople.length
        ? "Decide these requests first, or the days will be paid as ordinary attendance."
        : "No undecided time off overlaps the current period.",
      employees: pendingPeople,
    },
    {
      id: "unexplained-absence",
      severity: unexplained.length ? "review" : "clear",
      title: "Repeated absences have been looked at",
      detail: unexplained.length
        ? "Three or more absent days this month with no time off request attached."
        : "No one has an unexplained absence pattern this month.",
      employees: unexplained,
    },
    {
      id: "bank-details",
      severity: noBank.length ? "review" : "clear",
      title: "Bank details are on file",
      detail: noBank.length
        ? "A bank account or address is missing, so a payslip couldn't be paid out."
        : "Everyone active has bank details and an address on file.",
      employees: noBank,
    },
  ];
}
