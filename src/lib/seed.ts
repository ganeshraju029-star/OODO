import type {
  AppNotification,
  AttendanceRecord,
  Company,
  DayflowData,
  Employee,
  LeaveRequest,
  LeaveType,
  PayrollRun,
  SalaryInfo,
} from "./types";
import { addDays, isWeekend, isoDate, monthKey, todayISO } from "./time";
import { buildLoginId, companyPrefix, DEFAULT_COMPONENTS } from "./salary";

/* Seeded PRNG so the demo org looks the same on every first load. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEMO_PASSWORD = "Dayflow!2026";
export const HISTORY_DAYS = 84;

export const COMPANY: Company = {
  name: "Dayflow India",
  logo: null,
  prefix: companyPrefix("Dayflow India"),
};

interface Person {
  name: string;
  department: string;
  title: string;
  location: string;
  gender: Employee["gender"];
}

const PEOPLE: Person[] = [
  { name: "Avery Stone", department: "People Ops", title: "Director of People", location: "Lisbon", gender: "Female" },
  { name: "Noor Haddad", department: "Engineering", title: "Senior Backend Engineer", location: "Lisbon", gender: "Female" },
  { name: "Marcus Delacroix", department: "People Ops", title: "HR Officer", location: "Berlin", gender: "Male" },
  { name: "Priya Ramaswamy", department: "Engineering", title: "Engineering Manager", location: "Bengaluru", gender: "Female" },
  { name: "Tomas Lindqvist", department: "Engineering", title: "Staff Engineer", location: "Stockholm", gender: "Male" },
  { name: "Chidi Okonkwo", department: "Engineering", title: "Frontend Engineer", location: "Lagos", gender: "Male" },
  { name: "Sofia Marchetti", department: "Design", title: "Head of Design", location: "Milan", gender: "Female" },
  { name: "Hana Kobayashi", department: "Design", title: "Product Designer", location: "Osaka", gender: "Female" },
  { name: "Elias Brandt", department: "Design", title: "Design Systems Lead", location: "Berlin", gender: "Male" },
  { name: "Rosa Villanueva", department: "Finance", title: "Financial Controller", location: "Madrid", gender: "Female" },
  { name: "Daniel Achebe", department: "Finance", title: "Payroll Specialist", location: "Lagos", gender: "Male" },
  { name: "Ingrid Solheim", department: "Finance", title: "Financial Analyst", location: "Oslo", gender: "Female" },
  { name: "Rafael Guimaraes", department: "Sales", title: "VP Sales", location: "Sao Paulo", gender: "Male" },
  { name: "Mei-Lin Chow", department: "Sales", title: "Account Executive", location: "Singapore", gender: "Female" },
  { name: "Jonas Weber", department: "Sales", title: "Sales Development Rep", location: "Berlin", gender: "Male" },
  { name: "Amara Nwosu", department: "Sales", title: "Account Executive", location: "Lagos", gender: "Female" },
  { name: "Katarzyna Zielinska", department: "Customer Success", title: "Head of Customer Success", location: "Krakow", gender: "Female" },
  { name: "Devon Wallace", department: "Customer Success", title: "Success Manager", location: "Toronto", gender: "Male" },
  { name: "Yuki Tanaka", department: "Customer Success", title: "Support Engineer", location: "Osaka", gender: "Other" },
  { name: "Leila Farouk", department: "Marketing", title: "Head of Marketing", location: "Cairo", gender: "Female" },
  { name: "Oscar Pettersson", department: "Marketing", title: "Content Lead", location: "Stockholm", gender: "Male" },
  { name: "Bianca Ferreira", department: "Marketing", title: "Growth Marketer", location: "Sao Paulo", gender: "Female" },
  { name: "Henrik Moller", department: "Legal", title: "General Counsel", location: "Copenhagen", gender: "Male" },
  { name: "Simone Rousseau", department: "Legal", title: "Contracts Manager", location: "Paris", gender: "Female" },
  { name: "Arjun Mehta", department: "IT Operations", title: "Head of IT", location: "Bengaluru", gender: "Male" },
  { name: "Fatima Al-Rashid", department: "IT Operations", title: "Systems Administrator", location: "Dubai", gender: "Female" },
  { name: "Nikolai Petrov", department: "IT Operations", title: "Security Engineer", location: "Tallinn", gender: "Male" },
  { name: "Grace Mbeki", department: "Engineering", title: "Backend Engineer", location: "Nairobi", gender: "Female" },
  { name: "Lucas Bergstrom", department: "Engineering", title: "Platform Engineer", location: "Stockholm", gender: "Male" },
  { name: "Aisha Osei", department: "Engineering", title: "QA Engineer", location: "Accra", gender: "Female" },
  { name: "Theo Laurent", department: "Engineering", title: "Frontend Engineer", location: "Paris", gender: "Male" },
  { name: "Ravi Chandrasekhar", department: "Engineering", title: "Data Engineer", location: "Bengaluru", gender: "Male" },
  { name: "Emma Fitzgerald", department: "Design", title: "UX Researcher", location: "Dublin", gender: "Female" },
  { name: "Carlos Mendoza", department: "Design", title: "Brand Designer", location: "Mexico City", gender: "Male" },
  { name: "Zoe Andersen", department: "People Ops", title: "Talent Partner", location: "Copenhagen", gender: "Female" },
  { name: "Ibrahim Kone", department: "People Ops", title: "People Operations Coordinator", location: "Abidjan", gender: "Male" },
  { name: "Hannah Whitfield", department: "Finance", title: "Accounts Payable Clerk", location: "Manchester", gender: "Female" },
  { name: "Santiago Rivera", department: "Sales", title: "Solutions Consultant", location: "Bogota", gender: "Male" },
  { name: "Anneke de Vries", department: "Customer Success", title: "Onboarding Specialist", location: "Amsterdam", gender: "Female" },
  { name: "Kwame Boateng", department: "Customer Success", title: "Support Engineer", location: "Accra", gender: "Male" },
  { name: "Valentina Rossi", department: "Marketing", title: "Events Manager", location: "Milan", gender: "Female" },
  { name: "Dmitri Volkov", department: "IT Operations", title: "Network Engineer", location: "Tallinn", gender: "Male" },
  { name: "Sarah Kellerman", department: "Legal", title: "Compliance Analyst", location: "Toronto", gender: "Female" },
  { name: "Nadia Petrescu", department: "Engineering", title: "Site Reliability Engineer", location: "Bucharest", gender: "Female" },
  { name: "Julian Okafor", department: "Engineering", title: "Mobile Engineer", location: "Lagos", gender: "Male" },
  { name: "Freya Nilsen", department: "Design", title: "Product Designer", location: "Oslo", gender: "Female" },
];

const DEPT_BAND: Record<string, [number, number]> = {
  Engineering: [6500, 14000],
  Design: [5800, 12000],
  "People Ops": [5200, 11500],
  Finance: [5500, 12600],
  Sales: [5300, 13200],
  "Customer Success": [4700, 10300],
  Marketing: [4800, 10800],
  Legal: [7000, 14800],
  "IT Operations": [5700, 11800],
};

function salaryFor(person: Person, rand: () => number): SalaryInfo {
  const [lo, hi] = DEPT_BAND[person.department] ?? [5000, 10000];
  const senior = /Head|Director|VP|Lead|Manager|Staff|Senior|Counsel/.test(person.title);
  const spread = senior ? 0.55 + rand() * 0.45 : rand() * 0.6;
  const monthlyWage = Math.round((lo + (hi - lo) * spread) / 50) * 50;

  return {
    wageType: "Fixed wage",
    monthlyWage,
    workingDaysPerWeek: 5,
    breakHoursPerDay: 1,
    components: DEFAULT_COMPONENTS.map((c) => ({ ...c })),
    pfEmployeePercent: 12,
    pfEmployerPercent: 12,
    professionalTaxMonthly: 200,
  };
}

const emailFor = (name: string, domain: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/[^a-z\s-]/g, "")
    .trim()
    .split(/\s+/)
    .join(".") + `@${domain}`;

const RESUME_ABOUT = [
  "Believes the best systems are the ones nobody has to think about twice.",
  "Spent the early part of their career in operations before moving into this role.",
  "Prefers a whiteboard to a slide deck, and a short meeting to a long one.",
  "Came up through a smaller company and still thinks in terms of what a team of five could ship.",
];
const RESUME_LOVE = [
  "The moment a plan turns into something people actually use.",
  "Working with people who'll tell you when an idea doesn't hold up.",
  "The quiet satisfaction of a process that finally runs itself.",
  "Getting to learn a new part of the business every few months.",
];
const RESUME_INTERESTS = [
  "Long-distance running, second-hand bookshops, and a slowly improving sourdough starter.",
  "Weekend cycling, home espresso, and rebuilding old furniture badly.",
  "Board games with too many pieces, and a garden that mostly grows tomatoes.",
  "Photography, language learning, and an ongoing argument about the best route to work.",
];
const SKILL_POOL = [
  "Project planning",
  "Stakeholder communication",
  "Data analysis",
  "Public speaking",
  "Negotiation",
  "Process design",
  "Mentoring",
  "Budgeting",
];
const CERT_POOL = ["PMP", "Six Sigma Green Belt", "SHRM-CP", "CPA", "AWS Certified", "Scrum Master"];
const NATIONALITIES = ["Portuguese", "German", "Indian", "Swedish", "Nigerian", "Italian", "Japanese"];

function buildEmployees(rand: () => number): Employee[] {
  const today = todayISO();
  const serialByYear = new Map<number, number>();

  return PEOPLE.map((person) => {
    const role =
      person.title === "Director of People" || person.title === "HR Officer" ? "hr" : "employee";

    const tenureDays = Math.round(120 + rand() * 2400);
    const joinedOn = addDays(today, -tenureDays);
    const joinedYear = Number(joinedOn.slice(0, 4));
    const serial = (serialByYear.get(joinedYear) ?? 0) + 1;
    serialByYear.set(joinedYear, serial);

    const id = buildLoginId(COMPANY.prefix, person.name, joinedYear, serial);
    const skills = Array.from(
      new Set(Array.from({ length: 3 }, () => SKILL_POOL[Math.floor(rand() * SKILL_POOL.length)]))
    );
    const certifications =
      rand() < 0.6 ? [CERT_POOL[Math.floor(rand() * CERT_POOL.length)]] : [];

    return {
      id,
      name: person.name,
      email: emailFor(person.name, "dayflow-india.com"),
      password: DEMO_PASSWORD,
      mustChangePassword: false,
      role,
      photo: null,
      department: person.department,
      title: person.title,
      managerId: null,
      employmentType: rand() < 0.09 ? (rand() < 0.5 ? "Contract" : "Part-time") : "Full-time",
      location: person.location,
      joinedOn,
      phone: `+${20 + Math.floor(rand() * 60)} ${100 + Math.floor(rand() * 800)} ${
        1000 + Math.floor(rand() * 8000)
      }`,
      about: RESUME_ABOUT[Math.floor(rand() * RESUME_ABOUT.length)],
      whatILove: RESUME_LOVE[Math.floor(rand() * RESUME_LOVE.length)],
      interests: RESUME_INTERESTS[Math.floor(rand() * RESUME_INTERESTS.length)],
      skills,
      certifications,
      dateOfBirth: addDays(today, -Math.round((24 + rand() * 26) * 365.25)),
      residingAddress: `${1 + Math.floor(rand() * 180)} ${
        ["Rua das Flores", "Lindenstrasse", "Kingsway", "Rue Lafayette", "Vasagatan", "Marina Drive"][
          Math.floor(rand() * 6)
        ]
      }, ${person.location}`,
      nationality: NATIONALITIES[Math.floor(rand() * NATIONALITIES.length)],
      personalEmail: emailFor(person.name, "personalmail.com"),
      gender: person.gender,
      maritalStatus: rand() < 0.5 ? "Single" : rand() < 0.9 ? "Married" : "Other",
      bankAccountNumber: String(100000000000 + Math.floor(rand() * 899999999999)),
      bankName: ["First Union Bank", "Northgate Bank", "Meridian Trust", "Anchor Financial"][
        Math.floor(rand() * 4)
      ],
      ifsc: `${COMPANY.prefix}B0${String(1000 + Math.floor(rand() * 8999))}`,
      pan: `${randLetters(rand, 5)}${1000 + Math.floor(rand() * 8999)}${randLetters(rand, 1)}`,
      uan: String(100000000000 + Math.floor(rand() * 899999999999)),
      esic: String(1000000000 + Math.floor(rand() * 8999999999)),
      salary: salaryFor(person, rand),
      leaveBalance: {
        paid: 18 + Math.floor(rand() * 10),
        sick: 5 + Math.floor(rand() * 6),
        unpaid: 30,
      },
      active: true,
    } satisfies Employee;
  });
}

function randLetters(rand: () => number, n: number): string {
  let out = "";
  for (let i = 0; i < n; i += 1) out += String.fromCharCode(65 + Math.floor(rand() * 26));
  return out;
}

/** Department heads become the manager for everyone else in that department. */
function assignManagers(employees: Employee[]): void {
  const heads = new Map<string, string>();
  for (const e of employees) {
    if (/Head|Director|VP|Manager of|Counsel/.test(e.title) && !heads.has(e.department)) {
      heads.set(e.department, e.id);
    }
  }
  for (const e of employees) {
    const head = heads.get(e.department);
    e.managerId = head && head !== e.id ? head : null;
  }
}

/* --- attendance --------------------------------------------------------- */

export function generateDay(
  employee: Employee,
  date: string,
  rand: () => number
): AttendanceRecord | null {
  if (isWeekend(date)) return null;

  const id = `ATT-${employee.id}-${date}`;
  const roll = rand();

  if (roll < 0.035) {
    return { id, employeeId: employee.id, date, checkIn: null, checkOut: null, status: "absent" };
  }
  if (roll < 0.09) {
    return { id, employeeId: employee.id, date, checkIn: null, checkOut: null, status: "leave" };
  }

  const checkIn = Math.round(8 * 60 + 50 + (rand() - 0.45) * 52);
  const worked =
    roll < 0.125 ? Math.round(3 * 60 + rand() * 70) : Math.round(8 * 60 + 20 + (rand() - 0.5) * 96);
  const checkOut = Math.min(checkIn + worked + 45, 21 * 60 + 40);

  return {
    id,
    employeeId: employee.id,
    date,
    checkIn,
    checkOut,
    status: roll < 0.125 ? "half-day" : "present",
  };
}

function buildAttendance(employees: Employee[], rand: () => number): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const today = todayISO();
  const nowMins = new Date().getHours() * 60 + new Date().getMinutes();

  for (const employee of employees) {
    for (let back = HISTORY_DAYS; back >= 0; back -= 1) {
      const date = addDays(today, -back);
      if (date < employee.joinedOn) continue;
      const record = generateDay(employee, date, rand);
      if (!record) continue;

      if (date === today) {
        if (record.checkIn != null && record.checkIn > nowMins) continue;
        if (record.checkOut != null && record.checkOut > nowMins) record.checkOut = null;
      }
      records.push(record);
    }
  }
  return records;
}

/* --- leave -------------------------------------------------------------- */

const LEAVE_REMARKS: Record<LeaveType, string[]> = {
  paid: [
    "Family holiday, booked back in spring.",
    "Taking the week to move apartments.",
    "Wedding out of the country — flights already booked.",
    "Using the last of this year's allowance before it lapses.",
  ],
  sick: [
    "Flu — doctor advised two days of rest.",
    "Minor surgery, recovery is expected to be short.",
    "Migraine, will pick things back up tomorrow.",
    "Childcare: my son is home sick from school.",
  ],
  unpaid: [
    "Extended trip home, happy for this to be unpaid.",
    "Personal matter I need to sort out in person.",
    "Sabbatical week — no cover needed, handover is done.",
  ],
};

function buildLeave(employees: Employee[], rand: () => number): LeaveRequest[] {
  const out: LeaveRequest[] = [];
  const today = todayISO();
  const types: LeaveType[] = ["paid", "sick", "unpaid"];
  const hrIds = employees.filter((e) => e.role === "hr").map((e) => e.id);

  let counter = 0;
  const push = (employee: Employee, status: LeaveRequest["status"], startOffset: number) => {
    counter += 1;
    const type = types[Math.floor(rand() * (rand() < 0.6 ? 2 : 3))];
    const span = type === "sick" ? Math.floor(rand() * 2) : Math.floor(rand() * 5);
    const from = addDays(today, startOffset);
    const to = addDays(from, span);
    const submittedAt = new Date(
      Date.now() - (Math.abs(startOffset) + 3 + rand() * 9) * 86400000
    ).toISOString();

    const remarksPool = LEAVE_REMARKS[type];
    const request: LeaveRequest = {
      id: `LV-${String(2400 + counter)}`,
      employeeId: employee.id,
      type,
      from,
      to,
      days: Math.max(1, span + 1),
      remarks: remarksPool[Math.floor(rand() * remarksPool.length)],
      attachmentName: type === "sick" && rand() < 0.7 ? "Medical certificate.pdf" : undefined,
      status,
      submittedAt,
    };

    if (status === "approved" || status === "rejected") {
      request.decidedBy = hrIds[Math.floor(rand() * hrIds.length)];
      request.decidedAt = new Date(
        new Date(submittedAt).getTime() + (1 + rand() * 3) * 86400000
      ).toISOString();
      if (status === "rejected") {
        request.decisionComment = [
          "Two other people on the team are already out that week — could you shift it by seven days?",
          "This falls inside the quarter-end close. Happy to approve the week after.",
          "We need one more person on support cover those days. Resubmit for the following week and it's a yes.",
        ][Math.floor(rand() * 3)];
      }
    }
    out.push(request);
  };

  const staff = employees.filter((e) => e.role === "employee");

  const pendingPeople = [...staff].sort(() => rand() - 0.5).slice(0, 7);
  pendingPeople.forEach((employee, i) => {
    push(employee, i < 2 ? "under-review" : "submitted", 4 + i * 3);
  });

  const historyPeople = [...staff].sort(() => rand() - 0.5).slice(0, 22);
  historyPeople.forEach((employee, i) => {
    push(employee, rand() < 0.78 ? "approved" : "rejected", -(9 + i * 4));
  });

  return out.sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
}

/* --- payroll ------------------------------------------------------------ */

function buildPayroll(employees: Employee[]): PayrollRun[] {
  const runs: PayrollRun[] = [];
  const gross = employees.reduce((sum, e) => sum + e.salary.monthlyWage, 0);
  const net = employees.reduce(
    (sum, e) =>
      sum +
      e.salary.monthlyWage -
      Math.round(
        (e.salary.monthlyWage * (e.salary.components.find((c) => c.key === "basic")?.percent ?? 50)) /
          100 *
          (e.salary.pfEmployeePercent / 100)
      ) -
      e.salary.professionalTaxMonthly,
    0
  );
  const today = new Date();

  for (let back = 6; back >= 0; back -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const period = monthKey(isoDate(d));
    const isCurrent = back === 0;
    runs.push({
      id: `PR-${period}`,
      period,
      status: isCurrent ? "draft" : "processed",
      processedOn: isCurrent ? null : isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
      headcount: employees.length,
      grossTotal: Math.round(gross),
      netTotal: Math.round(net),
    });
  }
  return runs.reverse();
}

/* --- notifications ------------------------------------------------------ */

function buildNotifications(employees: Employee[], leave: LeaveRequest[]): AppNotification[] {
  const out: AppNotification[] = [];
  const byId = new Map(employees.map((e) => [e.id, e]));

  leave
    .filter((l) => l.status === "approved" || l.status === "rejected")
    .slice(0, 4)
    .forEach((l) => {
      out.push({
        id: `NT-${l.id}`,
        employeeId: l.employeeId,
        kind: "leave",
        title: l.status === "approved" ? "Time off approved" : "Time off not approved",
        body:
          l.status === "approved"
            ? `Your ${l.type} time off was approved.`
            : `Your ${l.type} time off request was declined, with a comment from HR.`,
        at: l.decidedAt ?? l.submittedAt,
        read: false,
        href: "/time-off",
      });
    });

  leave
    .filter((l) => l.status === "submitted" || l.status === "under-review")
    .slice(0, 3)
    .forEach((l) => {
      const person = byId.get(l.employeeId);
      out.push({
        id: `NT-Q-${l.id}`,
        employeeId: null,
        kind: "leave",
        title: "Time off request waiting",
        body: `${person?.name ?? "An employee"} requested ${l.days} day${
          l.days === 1 ? "" : "s"
        } of ${l.type} time off.`,
        at: l.submittedAt,
        read: false,
        href: "/time-off",
      });
    });

  out.push({
    id: "NT-PAYROLL-1",
    employeeId: null,
    kind: "payroll",
    title: "Payroll draft is open",
    body: "This month's run is still a draft. Review it before the cut-off.",
    at: new Date(Date.now() - 3 * 3600000).toISOString(),
    read: false,
    href: "/payroll",
  });

  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/* --- entry point -------------------------------------------------------- */

export function seedData(): DayflowData {
  const rand = mulberry32(20260415);
  const employees = buildEmployees(rand);
  assignManagers(employees);

  const attendance = buildAttendance(employees, rand);
  const leave = buildLeave(employees, rand);
  const payroll = buildPayroll(employees);
  const notifications = buildNotifications(employees, leave);

  return { version: 2, company: { ...COMPANY }, employees, attendance, leave, payroll, notifications };
}

/** The two accounts surfaced on the sign-in screen. */
export const DEMO_ACCOUNTS = {
  hr: { email: "avery.stone@dayflow-india.com", password: DEMO_PASSWORD },
  employee: { email: "noor.haddad@dayflow-india.com", password: DEMO_PASSWORD },
};
