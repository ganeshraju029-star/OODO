import { beforeEach, describe, expect, it } from "vitest";
import {
  amendAttendance,
  attendanceFor,
  changePassword,
  checkIn,
  checkOut,
  decideLeave,
  findByLogin,
  findEmployee,
  getState,
  provisionEmployee,
  registerCompany,
  resetData,
  reviewLeave,
  submitLeave,
  updateEmployee,
  updateSalary,
} from "./store";
import { DEMO_ACCOUNTS } from "./seed";
import { componentAmount, netMonthly } from "./salary";
import { addDays, businessDays, isWeekend, todayISO } from "./time";

const firstStaffId = () => getState().employees.find((e) => e.role === "employee" && e.active)!.id;

const nextWorkingDay = (from: string) => {
  let cursor = addDays(from, 1);
  while (isWeekend(cursor)) cursor = addDays(cursor, 1);
  return cursor;
};

beforeEach(() => {
  resetData();
});

describe("the seeded organisation", () => {
  it("has no duplicate Login IDs or email addresses", () => {
    const { employees } = getState();
    expect(new Set(employees.map((e) => e.id)).size).toBe(employees.length);
    expect(new Set(employees.map((e) => e.email)).size).toBe(employees.length);
  });

  it("builds every Login ID from the company prefix", () => {
    const { employees, company } = getState();
    for (const e of employees) {
      expect(e.id.startsWith(company.prefix)).toBe(true);
    }
  });

  it("puts both demo accounts on the roster", () => {
    expect(findByLogin(DEMO_ACCOUNTS.hr.email)?.role).toBe("hr");
    expect(findByLogin(DEMO_ACCOUNTS.employee.email)?.role).toBe("employee");
    expect(findByLogin(DEMO_ACCOUNTS.hr.email)?.password).toBe(DEMO_ACCOUNTS.hr.password);
  });

  it("finds an account by Login ID as well as by email", () => {
    const someone = getState().employees[3];
    expect(findByLogin(someone.id)?.email).toBe(someone.email);
  });

  it("leaves every salary structure paying something positive", () => {
    for (const e of getState().employees) {
      expect(e.salary.monthlyWage).toBeGreaterThan(0);
      expect(netMonthly(e.salary)).toBeGreaterThan(0);
    }
  });

  it("never records attendance on a weekend or in the future", () => {
    const today = todayISO();
    for (const record of getState().attendance) {
      expect(isWeekend(record.date)).toBe(false);
      expect(record.date <= today).toBe(true);
    }
  });

  it("never records a check-out before its check-in", () => {
    for (const record of getState().attendance) {
      if (record.checkIn != null && record.checkOut != null) {
        expect(record.checkOut).toBeGreaterThan(record.checkIn);
      }
    }
  });

  it("clears the times on absent and leave days", () => {
    for (const record of getState().attendance) {
      if (record.status === "absent" || record.status === "leave") {
        expect(record.checkIn).toBeNull();
        expect(record.checkOut).toBeNull();
      }
    }
  });

  it("leaves the approvals queue with something in it to decide", () => {
    const pending = getState().leave.filter((l) => l.status === "submitted" || l.status === "under-review");
    expect(pending.length).toBeGreaterThan(0);
  });

  it("attaches a comment to every rejection", () => {
    for (const request of getState().leave) {
      if (request.status === "rejected") {
        expect(request.decisionComment?.length ?? 0).toBeGreaterThan(8);
      }
    }
  });
});

describe("checking in and out", () => {
  it("opens today's record on check-in and closes it on check-out", () => {
    const id = firstStaffId();
    const opened = checkIn(id);
    expect(opened.date).toBe(todayISO());
    expect(opened.checkIn).not.toBeNull();
    expect(opened.checkOut).toBeNull();
    expect(opened.status).toBe("present");

    const closed = checkOut(id);
    expect(closed?.checkOut).not.toBeNull();
    expect(closed!.checkOut!).toBeGreaterThan(closed!.checkIn!);
  });

  it("refuses to check out somebody who never checked in", () => {
    const id = firstStaffId();
    amendAttendance(id, todayISO(), { status: "absent" }, "Test HR");
    expect(checkOut(id)).toBeUndefined();
  });

  it("keeps exactly one record per person per day", () => {
    const id = firstStaffId();
    checkIn(id);
    checkIn(id);
    checkOut(id);
    const todays = getState().attendance.filter((r) => r.employeeId === id && r.date === todayISO());
    expect(todays).toHaveLength(1);
  });
});

describe("amending a day", () => {
  it("clears recorded times when HR marks someone absent", () => {
    const id = firstStaffId();
    checkIn(id);
    amendAttendance(id, todayISO(), { status: "absent" }, "Avery Stone");

    const record = attendanceFor(id, todayISO());
    expect(record?.status).toBe("absent");
    expect(record?.checkIn).toBeNull();
    expect(record?.checkOut).toBeNull();
  });

  it("tells the employee their record changed, and who changed it", () => {
    const id = firstStaffId();
    amendAttendance(id, todayISO(), { status: "half-day", checkIn: 540, checkOut: 780 }, "Avery Stone");

    const note = getState().notifications.find((n) => n.employeeId === id && n.kind === "attendance");
    expect(note?.body).toContain("Avery Stone");
  });
});

describe("the time off workflow", () => {
  it("moves submitted -> under review -> approved", () => {
    const id = firstStaffId();
    const from = nextWorkingDay(todayISO());
    const request = submitLeave({ employeeId: id, type: "paid", from, to: from, remarks: "" });

    expect(request.status).toBe("submitted");
    expect(request.days).toBe(1);

    reviewLeave(request.id);
    expect(getState().leave.find((l) => l.id === request.id)?.status).toBe("under-review");

    decideLeave(request.id, "approved", getState().employees.find((e) => e.role === "hr")!.id);
    expect(getState().leave.find((l) => l.id === request.id)?.status).toBe("approved");
  });

  it("counts working days only, so a weekend costs nothing", () => {
    const id = firstStaffId();
    const request = submitLeave({
      employeeId: id,
      type: "paid",
      from: "2026-04-17", // Friday
      to: "2026-04-20", // Monday
      remarks: "",
    });
    expect(request.days).toBe(businessDays("2026-04-17", "2026-04-20"));
    expect(request.days).toBe(2);
  });

  it("draws approved days off the balance and marks the sheet", () => {
    const id = firstStaffId();
    const admin = getState().employees.find((e) => e.role === "hr")!.id;
    const before = findEmployee(id)!.leaveBalance.paid;
    const from = nextWorkingDay(todayISO());
    const to = nextWorkingDay(from);

    const request = submitLeave({ employeeId: id, type: "paid", from, to, remarks: "" });
    decideLeave(request.id, "approved", admin);

    expect(findEmployee(id)!.leaveBalance.paid).toBe(before - request.days);
    expect(attendanceFor(id, from)?.status).toBe("leave");
    expect(attendanceFor(id, to)?.status).toBe("leave");
  });

  it("leaves the balance and the sheet alone when a request is rejected", () => {
    const id = firstStaffId();
    const admin = getState().employees.find((e) => e.role === "hr")!.id;
    const before = findEmployee(id)!.leaveBalance.paid;
    const from = nextWorkingDay(todayISO());

    const request = submitLeave({ employeeId: id, type: "paid", from, to: from, remarks: "" });
    decideLeave(request.id, "rejected", admin, "Two others are already out that week.");

    expect(findEmployee(id)!.leaveBalance.paid).toBe(before);
    expect(attendanceFor(id, from)).toBeUndefined();
    expect(getState().leave.find((l) => l.id === request.id)?.decisionComment).toContain("already out");
  });

  it("never spends an unpaid balance", () => {
    const id = firstStaffId();
    const admin = getState().employees.find((e) => e.role === "hr")!.id;
    const before = findEmployee(id)!.leaveBalance.unpaid;
    const from = nextWorkingDay(todayISO());

    const request = submitLeave({ employeeId: id, type: "unpaid", from, to: from, remarks: "" });
    decideLeave(request.id, "approved", admin);

    expect(findEmployee(id)!.leaveBalance.unpaid).toBe(before);
  });

  it("never drives a balance below zero", () => {
    const id = firstStaffId();
    const admin = getState().employees.find((e) => e.role === "hr")!.id;
    const emp = findEmployee(id)!;
    const from = nextWorkingDay(todayISO());
    let to = from;
    for (let i = 0; i < emp.leaveBalance.sick + 5; i += 1) to = nextWorkingDay(to);

    const request = submitLeave({ employeeId: id, type: "sick", from, to, remarks: "" });
    decideLeave(request.id, "approved", admin);

    expect(findEmployee(id)!.leaveBalance.sick).toBe(0);
  });

  it("puts a new request in front of HR", () => {
    const id = firstStaffId();
    const from = nextWorkingDay(todayISO());
    submitLeave({ employeeId: id, type: "paid", from, to: from, remarks: "" });

    const orgWide = getState().notifications.find((n) => n.employeeId === null && n.title === "Time off request waiting");
    expect(orgWide).toBeDefined();
  });
});

describe("registering a company", () => {
  it("creates a fresh org with exactly one HR admin", () => {
    const admin = registerCompany({
      companyName: "Acme Robotics",
      logo: null,
      adminName: "Sam Rivera",
      email: "sam@acme.test",
      phone: "+1 555 0100",
      password: "Whatever!123",
    });

    expect(getState().employees).toEqual([admin]);
    expect(getState().company.name).toBe("Acme Robotics");
    expect(getState().company.prefix).toBe("AR");
    expect(admin.role).toBe("hr");
    expect(admin.id.startsWith("AR")).toBe(true);
  });

  it("wipes the previous organisation's data", () => {
    expect(getState().employees.length).toBeGreaterThan(1);
    registerCompany({
      companyName: "Solo Co",
      logo: null,
      adminName: "Solo Founder",
      email: "solo@solo.test",
      phone: "1",
      password: "Whatever!123",
    });
    expect(getState().attendance).toHaveLength(0);
    expect(getState().leave).toHaveLength(0);
  });
});

describe("HR provisioning a new hire", () => {
  it("mints a Login ID from the company prefix and the person's name", () => {
    const { employee, temporaryPassword } = provisionEmployee({
      name: "Jordan Blake",
      email: "jordan@dayflow-india.com",
      phone: "+1 555 0111",
      department: "Engineering",
      title: "Engineer",
      managerId: null,
      employmentType: "Full-time",
      location: "Remote",
    });

    expect(employee.id).toMatch(new RegExp(`^${getState().company.prefix}JOBL\\d{4}\\d{4}$`));
    expect(employee.mustChangePassword).toBe(true);
    expect(employee.password).toBe(temporaryPassword);
    expect(employee.salary.monthlyWage).toBe(0);
    expect(findEmployee(employee.id)?.name).toBe("Jordan Blake");
  });

  it("never reuses a Login ID within the same year", () => {
    const a = provisionEmployee({
      name: "Alex One",
      email: "alex.one@dayflow-india.com",
      phone: "1",
      department: "Sales",
      title: "Rep",
      managerId: null,
      employmentType: "Full-time",
      location: "Remote",
    });
    const b = provisionEmployee({
      name: "Blair Two",
      email: "blair.two@dayflow-india.com",
      phone: "1",
      department: "Sales",
      title: "Rep",
      managerId: null,
      employmentType: "Full-time",
      location: "Remote",
    });
    expect(a.employee.id).not.toBe(b.employee.id);
  });
});

describe("changing a password", () => {
  it("clears the must-change flag", () => {
    const { employee, temporaryPassword } = provisionEmployee({
      name: "Casey Doe",
      email: "casey@dayflow-india.com",
      phone: "1",
      department: "Design",
      title: "Designer",
      managerId: null,
      employmentType: "Full-time",
      location: "Remote",
    });
    expect(findEmployee(employee.id)?.password).toBe(temporaryPassword);

    changePassword(employee.id, "MyOwnPassword!1");
    const updated = findEmployee(employee.id)!;
    expect(updated.password).toBe("MyOwnPassword!1");
    expect(updated.mustChangePassword).toBe(false);
  });
});

describe("editing a salary structure", () => {
  it("updates the wage and notifies the employee", () => {
    const id = firstStaffId();
    const next = { ...findEmployee(id)!.salary, monthlyWage: 99999 };
    updateSalary(id, next);

    expect(findEmployee(id)!.salary.monthlyWage).toBe(99999);
    expect(componentAmount(findEmployee(id)!.salary, "basic")).toBeCloseTo(99999 * 0.5, -1);
    expect(getState().notifications.some((n) => n.employeeId === id && n.kind === "payroll")).toBe(true);
  });
});

describe("updating a profile", () => {
  it("patches only the given fields", () => {
    const id = firstStaffId();
    const before = findEmployee(id)!;
    updateEmployee(id, { residingAddress: "42 New Street" });
    const after = findEmployee(id)!;
    expect(after.residingAddress).toBe("42 New Street");
    expect(after.name).toBe(before.name);
  });
});
