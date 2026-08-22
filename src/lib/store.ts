import { useSyncExternalStore } from "react";
import type {
  AppNotification,
  AttendanceRecord,
  AttendanceStatus,
  Company,
  DayflowData,
  Employee,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  Role,
  SalaryInfo,
} from "./types";
import { generateDay, seedData } from "./seed";
import { buildLoginId, companyPrefix, DEFAULT_COMPONENTS, generateTempPassword } from "./salary";
import { addDays, businessDays, isWeekend, nowMinutes, todayISO } from "./time";

const STORAGE_KEY = "dayflow:data:v2";

/* ---------------------------------------------------------------------------
   A tiny observable store over localStorage. Everything the app renders comes
   from here, so a check-in updates the header status dot, the attendance
   table and the admin snapshot in the same tick.
   ------------------------------------------------------------------------ */

function load(): DayflowData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DayflowData;
      if (parsed?.version === 2 && Array.isArray(parsed.employees)) {
        return topUp(parsed);
      }
    }
  } catch {
    // Corrupt or unavailable storage falls through to a fresh seed.
  }
  return seedData();
}

/**
 * The demo is seeded relative to "today". If the tab is opened days later,
 * fill in the weekdays that have passed so the org doesn't look abandoned.
 */
function topUp(data: DayflowData): DayflowData {
  const today = todayISO();
  const latest = data.attendance.reduce((max, r) => (r.date > max ? r.date : max), "");
  if (!latest || latest >= today) return data;

  let seed = 0;
  for (const ch of latest) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const extra: AttendanceRecord[] = [];
  const mins = nowMinutes();
  for (const employee of data.employees) {
    let cursor = addDays(latest, 1);
    while (cursor <= today) {
      const record = generateDay(employee, cursor, rand);
      if (record) {
        if (cursor === today) {
          if (record.checkIn != null && record.checkIn > mins) {
            cursor = addDays(cursor, 1);
            continue;
          }
          if (record.checkOut != null && record.checkOut > mins) record.checkOut = null;
        }
        extra.push(record);
      }
      cursor = addDays(cursor, 1);
    }
  }
  return { ...data, attendance: [...data.attendance, ...extra] };
}

let state: DayflowData = load();
const listeners = new Set<() => void>();

function commit(next: DayflowData) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Over quota or private mode — the session still works, it just won't persist.
  }
  listeners.forEach((fn) => fn());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getState = () => state;

export function useData(): DayflowData {
  return useSyncExternalStore(subscribe, getState, getState);
}

export function resetData() {
  commit(seedData());
}

const stamp = () => new Date().toISOString();
const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, "0")}`;

function notify(n: Omit<AppNotification, "id" | "at" | "read">) {
  return { ...n, id: uid("NT"), at: stamp(), read: false };
}

/* --- employees ---------------------------------------------------------- */

export function findEmployee(id: string | null | undefined): Employee | undefined {
  if (!id) return undefined;
  return state.employees.find((e) => e.id === id);
}

/** Sign-in accepts either the Login ID or the work email. */
export function findByLogin(login: string): Employee | undefined {
  const needle = login.trim().toLowerCase();
  return state.employees.find(
    (e) => e.id.toLowerCase() === needle || e.email.toLowerCase() === needle
  );
}

function serialForYear(year: number): number {
  const count = state.employees.filter((e) => e.joinedOn.startsWith(String(year))).length;
  return count + 1;
}

export interface NewCompany {
  companyName: string;
  logo: string | null;
  adminName: string;
  email: string;
  phone: string;
  password: string;
}

/**
 * The one self-service entry point: registering the company itself. It
 * creates the organisation and its first HR admin — everyone else is
 * provisioned by that admin, per the reference's "normal users can't
 * register" rule.
 */
export function registerCompany(input: NewCompany): Employee {
  const prefix = companyPrefix(input.companyName);
  const company: Company = { name: input.companyName, logo: input.logo, prefix };
  const today = todayISO();
  const year = Number(today.slice(0, 4));

  const admin = blankEmployee({
    id: buildLoginId(prefix, input.adminName, year, 1),
    name: input.adminName,
    email: input.email.trim().toLowerCase(),
    phone: input.phone,
    password: input.password,
    role: "hr",
    department: "People Ops",
    title: "HR Administrator",
    joinedOn: today,
  });

  commit({
    version: 2,
    company,
    employees: [admin],
    attendance: [],
    leave: [],
    payroll: [],
    notifications: [],
  });
  return admin;
}

function blankEmployee(input: {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
  department: string;
  title: string;
  joinedOn: string;
  managerId?: string | null;
  employmentType?: Employee["employmentType"];
  location?: string;
}): Employee {
  const salary: SalaryInfo = {
    wageType: "Fixed wage",
    monthlyWage: 0,
    workingDaysPerWeek: 5,
    breakHoursPerDay: 1,
    components: DEFAULT_COMPONENTS.map((c) => ({ ...c })),
    pfEmployeePercent: 12,
    pfEmployerPercent: 12,
    professionalTaxMonthly: 200,
  };

  return {
    id: input.id,
    name: input.name,
    email: input.email,
    password: input.password,
    mustChangePassword: false,
    role: input.role,
    photo: null,
    department: input.department,
    title: input.title,
    managerId: input.managerId ?? null,
    employmentType: input.employmentType ?? "Full-time",
    location: input.location ?? "—",
    joinedOn: input.joinedOn,
    phone: input.phone,
    about: "",
    whatILove: "",
    interests: "",
    skills: [],
    certifications: [],
    dateOfBirth: "",
    residingAddress: "",
    nationality: "",
    personalEmail: "",
    gender: "",
    maritalStatus: "",
    bankAccountNumber: "",
    bankName: "",
    ifsc: "",
    pan: "",
    uan: "",
    esic: "",
    salary,
    leaveBalance: { paid: 20, sick: 8, unpaid: 30 },
    active: true,
  };
}

export interface NewEmployee {
  name: string;
  email: string;
  phone: string;
  department: string;
  title: string;
  managerId: string | null;
  employmentType: Employee["employmentType"];
  location: string;
}

export interface ProvisionedEmployee {
  employee: Employee;
  temporaryPassword: string;
}

/** HR provisioning a new hire: the system mints the Login ID and a temporary
    password, exactly as the reference note describes. */
export function provisionEmployee(input: NewEmployee): ProvisionedEmployee {
  const today = todayISO();
  const year = Number(today.slice(0, 4));
  const id = buildLoginId(state.company.prefix, input.name, year, serialForYear(year));
  const temporaryPassword = generateTempPassword();

  const employee: Employee = {
    ...blankEmployee({
      id,
      name: input.name,
      email: input.email.trim().toLowerCase(),
      phone: input.phone,
      password: temporaryPassword,
      role: "employee",
      department: input.department,
      title: input.title,
      joinedOn: today,
      managerId: input.managerId,
      employmentType: input.employmentType,
      location: input.location,
    }),
    mustChangePassword: true,
  };

  commit({
    ...state,
    employees: [...state.employees, employee],
    notifications: [
      notify({
        employeeId: null,
        kind: "profile",
        title: "New employee added",
        body: `${employee.name} was provisioned as ${employee.id}. Their salary structure still needs setting.`,
        href: `/profile?employee=${employee.id}`,
      }),
      ...state.notifications,
    ],
  });
  return { employee, temporaryPassword };
}

export function changePassword(employeeId: string, newPassword: string) {
  commit({
    ...state,
    employees: state.employees.map((e) =>
      e.id === employeeId ? { ...e, password: newPassword, mustChangePassword: false } : e
    ),
  });
}

export type ProfilePatch = Partial<
  Pick<
    Employee,
    | "name"
    | "email"
    | "phone"
    | "photo"
    | "department"
    | "title"
    | "employmentType"
    | "location"
    | "managerId"
    | "active"
    | "about"
    | "whatILove"
    | "interests"
    | "skills"
    | "certifications"
    | "dateOfBirth"
    | "residingAddress"
    | "nationality"
    | "personalEmail"
    | "gender"
    | "maritalStatus"
    | "bankAccountNumber"
    | "bankName"
    | "ifsc"
    | "pan"
    | "uan"
    | "esic"
  >
>;

export function updateEmployee(id: string, patch: ProfilePatch) {
  commit({
    ...state,
    employees: state.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
  });
}

export function updateSalary(id: string, salary: SalaryInfo) {
  commit({
    ...state,
    employees: state.employees.map((e) => (e.id === id ? { ...e, salary } : e)),
    notifications: [
      notify({
        employeeId: id,
        kind: "payroll",
        title: "Your salary structure changed",
        body: "HR updated your salary structure. Open Salary Info on your profile to see the new breakdown.",
        href: `/profile?employee=${id}`,
      }),
      ...state.notifications,
    ],
  });
}

export function updateCompany(patch: Partial<Company>) {
  commit({ ...state, company: { ...state.company, ...patch } });
}

/* --- attendance --------------------------------------------------------- */

export function attendanceFor(employeeId: string, date: string) {
  return state.attendance.find((r) => r.employeeId === employeeId && r.date === date);
}

export function checkIn(employeeId: string): AttendanceRecord {
  const date = todayISO();
  const minutes = nowMinutes();
  const existing = attendanceFor(employeeId, date);

  const record: AttendanceRecord = existing
    ? { ...existing, checkIn: minutes, status: "present" }
    : {
        id: `ATT-${employeeId}-${date}`,
        employeeId,
        date,
        checkIn: minutes,
        checkOut: null,
        status: "present",
      };

  commit({
    ...state,
    attendance: existing
      ? state.attendance.map((r) => (r.id === existing.id ? record : r))
      : [...state.attendance, record],
  });
  return record;
}

export function checkOut(employeeId: string): AttendanceRecord | undefined {
  const date = todayISO();
  const existing = attendanceFor(employeeId, date);
  if (!existing || existing.checkIn == null) return undefined;

  const minutes = Math.max(nowMinutes(), existing.checkIn + 1);
  const worked = minutes - existing.checkIn;
  const record: AttendanceRecord = {
    ...existing,
    checkOut: minutes,
    status: worked < 5 * 60 ? "half-day" : "present",
  };

  commit({
    ...state,
    attendance: state.attendance.map((r) => (r.id === existing.id ? record : r)),
  });
  return record;
}

/** HR amending a day — the record is the payroll source of truth, so every
    override is explicit rather than silently recalculated. */
export function amendAttendance(
  employeeId: string,
  date: string,
  patch: {
    status: AttendanceStatus;
    checkIn?: number | null;
    checkOut?: number | null;
    note?: string;
  },
  byName: string
) {
  const existing = attendanceFor(employeeId, date);
  const cleared = patch.status === "absent" || patch.status === "leave";

  const record: AttendanceRecord = {
    id: existing?.id ?? `ATT-${employeeId}-${date}`,
    employeeId,
    date,
    checkIn: cleared ? null : (patch.checkIn ?? existing?.checkIn ?? null),
    checkOut: cleared ? null : (patch.checkOut ?? existing?.checkOut ?? null),
    status: patch.status,
    note: patch.note?.trim() || undefined,
  };

  commit({
    ...state,
    attendance: existing
      ? state.attendance.map((r) => (r.id === existing.id ? record : r))
      : [...state.attendance, record],
    notifications: [
      notify({
        employeeId,
        kind: "attendance",
        title: "An attendance day was amended",
        body: `${byName} changed your record for ${date} to ${patch.status.replace("-", " ")}.`,
        href: "/attendance",
      }),
      ...state.notifications,
    ],
  });
}

/* --- time off ------------------------------------------------------------ */

export interface NewLeave {
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  remarks: string;
  attachmentName?: string;
}

export function submitLeave(input: NewLeave): LeaveRequest {
  const employee = findEmployee(input.employeeId);
  const request: LeaveRequest = {
    id: uid("LV"),
    employeeId: input.employeeId,
    type: input.type,
    from: input.from,
    to: input.to,
    days: businessDays(input.from, input.to),
    remarks: input.remarks.trim(),
    attachmentName: input.attachmentName,
    status: "submitted",
    submittedAt: stamp(),
  };

  commit({
    ...state,
    leave: [request, ...state.leave],
    notifications: [
      notify({
        employeeId: null,
        kind: "leave",
        title: "Time off request waiting",
        body: `${employee?.name ?? "An employee"} requested ${request.days} day${
          request.days === 1 ? "" : "s"
        } of ${request.type} time off.`,
        href: "/time-off",
      }),
      ...state.notifications,
    ],
  });
  return request;
}

export function reviewLeave(id: string) {
  commit({
    ...state,
    leave: state.leave.map((l) =>
      l.id === id && l.status === "submitted" ? { ...l, status: "under-review" } : l
    ),
  });
}

export function decideLeave(
  id: string,
  status: Extract<LeaveStatus, "approved" | "rejected">,
  decidedBy: string,
  comment?: string
) {
  const request = state.leave.find((l) => l.id === id);
  if (!request) return;

  const decided: LeaveRequest = {
    ...request,
    status,
    decidedBy,
    decidedAt: stamp(),
    decisionComment: comment?.trim() || undefined,
  };

  let employees = state.employees;
  let attendance = state.attendance;

  if (status === "approved") {
    employees = employees.map((e) =>
      e.id === request.employeeId && request.type !== "unpaid"
        ? {
            ...e,
            leaveBalance: {
              ...e.leaveBalance,
              [request.type]: Math.max(0, e.leaveBalance[request.type] - request.days),
            },
          }
        : e
    );

    const marked: AttendanceRecord[] = [];
    let cursor = request.from;
    while (cursor <= request.to) {
      if (!isWeekend(cursor)) {
        const recordId = `ATT-${request.employeeId}-${cursor}`;
        marked.push({
          id: recordId,
          employeeId: request.employeeId,
          date: cursor,
          checkIn: null,
          checkOut: null,
          status: "leave",
        });
      }
      cursor = addDays(cursor, 1);
    }
    const markedIds = new Set(marked.map((m) => m.id));
    attendance = [...attendance.filter((r) => !markedIds.has(r.id)), ...marked];
  }

  commit({
    ...state,
    employees,
    attendance,
    leave: state.leave.map((l) => (l.id === id ? decided : l)),
    notifications: [
      notify({
        employeeId: request.employeeId,
        kind: "leave",
        title: status === "approved" ? "Time off approved" : "Time off not approved",
        body:
          status === "approved"
            ? `Your ${request.type} time off is approved.`
            : `Your ${request.type} time off request was declined. HR left a comment.`,
        href: "/time-off",
      }),
      ...state.notifications,
    ],
  });
}

export function cancelLeave(id: string) {
  commit({ ...state, leave: state.leave.filter((l) => l.id !== id) });
}

/* --- payroll -------------------------------------------------------------- */

export function processPayroll(period: string) {
  commit({
    ...state,
    payroll: state.payroll.map((run) =>
      run.period === period ? { ...run, status: "processed", processedOn: todayISO() } : run
    ),
    notifications: [
      notify({
        employeeId: null,
        kind: "payroll",
        title: "Payroll processed",
        body: `The ${period} run is closed. Salary slips are available in Reports.`,
        href: "/reports",
      }),
      ...state.notifications,
    ],
  });
}

/* --- notifications -------------------------------------------------------- */

export function markNotificationsRead(ids: string[]) {
  const set = new Set(ids);
  commit({
    ...state,
    notifications: state.notifications.map((n) => (set.has(n.id) ? { ...n, read: true } : n)),
  });
}
