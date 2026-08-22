export type Role = "employee" | "hr";

export type AttendanceStatus = "present" | "absent" | "half-day" | "leave" | "weekend";

export type LeaveType = "paid" | "sick" | "unpaid";

/** A genuine three-step process — the only place the UI numbers anything. */
export type LeaveStatus = "submitted" | "under-review" | "approved" | "rejected";

export interface Company {
  name: string;
  /** Data URL if uploaded; a wordmark is used otherwise. */
  logo: string | null;
  /** Derived from the name — the first token of every Login ID. */
  prefix: string;
}

/** One line of the salary structure, defined as a percentage of the monthly wage. */
export interface SalaryComponent {
  key: string;
  label: string;
  percent: number;
}

export interface SalaryInfo {
  wageType: "Fixed wage";
  monthlyWage: number;
  workingDaysPerWeek: number;
  breakHoursPerDay: number;
  /** Must sum to 100 — Basic, HRA, Standard, Performance, LTA, Fixed. */
  components: SalaryComponent[];
  pfEmployeePercent: number;
  pfEmployerPercent: number;
  professionalTaxMonthly: number;
}

export interface Employee {
  /** The Login ID, formatted PREFIX + first two letters of first & last name +
      year of joining + a four-digit serial, e.g. "OIJODO20220001". */
  id: string;
  name: string;
  email: string;
  /** Demo-only. A real deployment hashes server-side. */
  password: string;
  /** True until the employee changes the system-generated password. */
  mustChangePassword: boolean;
  role: Role;

  photo?: string | null;
  department: string;
  title: string;
  managerId: string | null;
  employmentType: "Full-time" | "Part-time" | "Contract";
  location: string;
  joinedOn: string;

  phone: string;

  /* --- Resume ------------------------------------------------------- */
  about: string;
  whatILove: string;
  interests: string;
  skills: string[];
  certifications: string[];

  /* --- Private info --------------------------------------------------- */
  dateOfBirth: string;
  residingAddress: string;
  nationality: string;
  personalEmail: string;
  gender: "Female" | "Male" | "Other" | "";
  maritalStatus: "Single" | "Married" | "Other" | "";
  bankAccountNumber: string;
  bankName: string;
  ifsc: string;
  pan: string;
  uan: string;
  esic: string;

  /* --- Salary info — HR-managed, visible to the employee themselves --- */
  salary: SalaryInfo;
  leaveBalance: Record<LeaveType, number>;

  active: boolean;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  /** YYYY-MM-DD */
  date: string;
  /** Minutes from midnight, or null. */
  checkIn: number | null;
  checkOut: number | null;
  status: AttendanceStatus;
  note?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  type: LeaveType;
  from: string;
  to: string;
  days: number;
  remarks: string;
  /** Sick-leave certificates only. */
  attachmentName?: string;
  status: LeaveStatus;
  submittedAt: string;
  decidedBy?: string;
  decidedAt?: string;
  decisionComment?: string;
}

export interface PayrollRun {
  id: string;
  /** YYYY-MM */
  period: string;
  status: "draft" | "processed";
  processedOn: string | null;
  headcount: number;
  grossTotal: number;
  netTotal: number;
}

export interface AppNotification {
  id: string;
  /** null = every HR officer sees it */
  employeeId: string | null;
  kind: "leave" | "attendance" | "payroll" | "profile";
  title: string;
  body: string;
  at: string;
  read: boolean;
  href?: string;
}

export interface DayflowData {
  version: number;
  company: Company;
  employees: Employee[];
  attendance: AttendanceRecord[];
  leave: LeaveRequest[];
  payroll: PayrollRun[];
  notifications: AppNotification[];
}
