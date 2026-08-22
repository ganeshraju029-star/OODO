import { describe, expect, it } from "vitest";
import type { AttendanceRecord, Company, DayflowData, Employee, SalaryInfo } from "./types";
import {
  ON_TIME_CUTOFF,
  daySnapshot,
  extraWorkedMinutes,
  leaveDaysTaken,
  onTimeStreak,
  payrollChecks,
  summarise,
  workedMinutes,
} from "./metrics";
import { DEFAULT_COMPONENTS } from "./salary";

const day = (
  date: string,
  checkIn: number | null,
  checkOut: number | null,
  status: AttendanceRecord["status"] = "present"
): AttendanceRecord => ({
  id: `ATT-E1-${date}`,
  employeeId: "E1",
  date,
  checkIn,
  checkOut,
  status,
});

const salary = (over: Partial<SalaryInfo> = {}): SalaryInfo => ({
  wageType: "Fixed wage",
  monthlyWage: 60000,
  workingDaysPerWeek: 5,
  breakHoursPerDay: 1,
  components: DEFAULT_COMPONENTS.map((c) => ({ ...c })),
  pfEmployeePercent: 12,
  pfEmployerPercent: 12,
  professionalTaxMonthly: 200,
  ...over,
});

const employee = (over: Partial<Employee> = {}): Employee => ({
  id: "E1",
  name: "Test Person",
  email: "test@dayflow-india.com",
  password: "x",
  mustChangePassword: false,
  role: "employee",
  photo: null,
  department: "Engineering",
  title: "Engineer",
  managerId: null,
  employmentType: "Full-time",
  location: "Lisbon",
  joinedOn: "2024-01-01",
  phone: "+351 900 000 000",
  about: "",
  whatILove: "",
  interests: "",
  skills: [],
  certifications: [],
  dateOfBirth: "1990-01-01",
  residingAddress: "1 Test Street",
  nationality: "Portuguese",
  personalEmail: "test@personalmail.com",
  gender: "",
  maritalStatus: "",
  bankAccountNumber: "1234567890",
  bankName: "Test Bank",
  ifsc: "TB0001",
  pan: "ABCDE1234F",
  uan: "100200300400",
  esic: "1002003004",
  salary: salary(),
  leaveBalance: { paid: 20, sick: 8, unpaid: 30 },
  active: true,
  ...over,
});

const company: Company = { name: "Dayflow India", logo: null, prefix: "DI" };

describe("worked minutes", () => {
  it("measures a closed day from check-in to check-out", () => {
    expect(workedMinutes(day("2026-04-15", 540, 1050), "2026-04-16")).toBe(510);
  });

  it("counts nothing for a day with no check-in", () => {
    expect(workedMinutes(day("2026-04-15", null, null, "absent"), "2026-04-16")).toBe(0);
    expect(workedMinutes(undefined, "2026-04-16")).toBe(0);
  });

  it("does not accrue hours for an unclosed day in the past", () => {
    // Someone forgot to check out last week — that isn't 5,000 hours of work.
    expect(workedMinutes(day("2026-04-15", 540, null), "2026-04-22")).toBe(0);
  });
});

describe("extra worked minutes", () => {
  it("is zero within the scheduled day and positive beyond it", () => {
    const emp = employee({ salary: salary({ breakHoursPerDay: 1 }) }); // 7h scheduled
    expect(extraWorkedMinutes(day("2026-04-15", 540, 540 + 7 * 60), emp, "2026-04-16")).toBe(0);
    expect(extraWorkedMinutes(day("2026-04-15", 540, 540 + 8 * 60), emp, "2026-04-16")).toBe(60);
  });
});

describe("on-time streak", () => {
  const today = "2026-04-17"; // a Friday

  it("counts consecutive working days checked in before the cutoff", () => {
    const records = [
      day("2026-04-17", ON_TIME_CUTOFF - 20, 1050),
      day("2026-04-16", 540, 1050),
      day("2026-04-15", 545, 1050),
    ];
    expect(onTimeStreak(records, today)).toBe(3);
  });

  it("breaks on a late arrival", () => {
    const records = [
      day("2026-04-17", 540, 1050),
      day("2026-04-16", ON_TIME_CUTOFF + 1, 1050),
      day("2026-04-15", 540, 1050),
    ];
    expect(onTimeStreak(records, today)).toBe(1);
  });

  it("treats approved leave as neutral, neither extending nor breaking it", () => {
    const records = [
      day("2026-04-17", 540, 1050),
      day("2026-04-16", null, null, "leave"),
      day("2026-04-15", 540, 1050),
    ];
    expect(onTimeStreak(records, today)).toBe(2);
  });

  it("skips the weekend rather than ending the streak on Monday", () => {
    const records = [
      day("2026-04-20", 540, 1050), // Monday
      day("2026-04-17", 540, 1050), // Friday
    ];
    expect(onTimeStreak(records, "2026-04-20")).toBe(2);
  });

  it("does not break just because today hasn't started yet", () => {
    const records = [day("2026-04-16", 540, 1050), day("2026-04-15", 540, 1050)];
    expect(onTimeStreak(records, today)).toBe(2);
  });

  it("is zero when the most recent working day was an absence", () => {
    const records = [day("2026-04-17", null, null, "absent"), day("2026-04-16", 540, 1050)];
    expect(onTimeStreak(records, today)).toBe(0);
  });
});

describe("period summary", () => {
  const records = [
    day("2026-04-13", 540, 1050),
    day("2026-04-14", 550, 1060),
    day("2026-04-15", 545, 750, "half-day"),
    day("2026-04-16", null, null, "absent"),
    day("2026-04-17", null, null, "leave"),
  ];
  const summary = summarise(records, "2026-04-20");

  it("counts each status once", () => {
    expect(summary.presentDays).toBe(2);
    expect(summary.halfDays).toBe(1);
    expect(summary.absentDays).toBe(1);
    expect(summary.leaveDays).toBe(1);
    expect(summary.scheduledDays).toBe(5);
  });

  it("scores a half-day as half and leaves approved leave out of the rate", () => {
    // (2 present + 0.5 half) / (2 present + 1 half + 1 absent)
    expect(summary.attendanceRate).toBeCloseTo(2.5 / 4, 6);
  });

  it("averages only the days that have a time on them", () => {
    expect(summary.avgCheckIn).toBe(Math.round((540 + 550 + 545) / 3));
    expect(summary.avgCheckOut).toBe(Math.round((1050 + 1060 + 750) / 3));
  });

  it("reports a full rate for an empty period rather than dividing by zero", () => {
    expect(summarise([], "2026-04-20").attendanceRate).toBe(1);
    expect(summarise([], "2026-04-20").avgCheckIn).toBeNull();
  });
});

describe("today's snapshot", () => {
  const data = {
    version: 2,
    company,
    employees: [
      employee({ id: "E1" }),
      employee({ id: "E2" }),
      employee({ id: "E3" }),
      employee({ id: "E4" }),
      employee({ id: "E5", active: false }),
    ],
    attendance: [
      { ...day("2026-04-15", 540, 1050), employeeId: "E1" },
      { ...day("2026-04-15", 545, 700, "half-day"), employeeId: "E2" },
      { ...day("2026-04-15", null, null, "absent"), employeeId: "E3" },
      { ...day("2026-04-15", null, null, "leave"), employeeId: "E5" },
    ],
    leave: [],
    payroll: [],
    notifications: [],
  } satisfies DayflowData;

  it("classifies everyone active, and nobody who isn't", () => {
    const snap = daySnapshot(data, "2026-04-15");
    expect(snap.headcount).toBe(4);
    expect(snap.present).toBe(1);
    expect(snap.halfDay).toBe(1);
    expect(snap.absent).toBe(1);
    expect(snap.onLeave).toBe(0); // E5 is deactivated
    expect(snap.notIn).toBe(1); // E4 has no record
  });

  it("adds up to the active headcount", () => {
    const snap = daySnapshot(data, "2026-04-15");
    expect(snap.present + snap.halfDay + snap.absent + snap.onLeave + snap.notIn).toBe(
      snap.headcount
    );
  });
});

describe("leave totals", () => {
  const requests = [
    { status: "approved", type: "paid", days: 3 },
    { status: "approved", type: "sick", days: 2 },
    { status: "rejected", type: "paid", days: 5 },
    { status: "submitted", type: "paid", days: 4 },
  ] as Parameters<typeof leaveDaysTaken>[0];

  it("counts approved days only", () => {
    expect(leaveDaysTaken(requests)).toBe(5);
  });

  it("filters by type when asked", () => {
    expect(leaveDaysTaken(requests, "paid")).toBe(3);
    expect(leaveDaysTaken(requests, "unpaid")).toBe(0);
  });
});

describe("payroll accuracy checks", () => {
  const base = { version: 2 as const, company, attendance: [], leave: [], payroll: [], notifications: [] };

  it("blocks a run when someone has no salary structure", () => {
    const data = {
      ...base,
      employees: [
        employee({ id: "E1" }),
        employee({ id: "E2", salary: salary({ monthlyWage: 0 }) }),
      ],
    } satisfies DayflowData;

    const missing = payrollChecks(data).find((c) => c.id === "missing-salary");
    expect(missing?.severity).toBe("blocking");
    expect(missing?.employees.map((e) => e.id)).toEqual(["E2"]);
  });

  it("blocks a run when deductions would exceed the monthly wage", () => {
    const data = {
      ...base,
      employees: [
        employee({
          id: "E1",
          salary: salary({ monthlyWage: 1000, pfEmployeePercent: 90, professionalTaxMonthly: 900 }),
        }),
      ],
    } satisfies DayflowData;

    const negative = payrollChecks(data).find((c) => c.id === "negative-net");
    expect(negative?.severity).toBe("blocking");
  });

  it("flags missing bank details for review, not as a block", () => {
    const data = {
      ...base,
      employees: [employee({ id: "E1", bankAccountNumber: "" })],
    } satisfies DayflowData;

    const bank = payrollChecks(data).find((c) => c.id === "bank-details");
    expect(bank?.severity).toBe("review");
    expect(bank?.employees.map((e) => e.id)).toEqual(["E1"]);
  });

  it("passes everything clean when the roster is in order", () => {
    const data = { ...base, employees: [employee()] } satisfies DayflowData;
    expect(payrollChecks(data).every((c) => c.severity === "clear")).toBe(true);
  });
});
