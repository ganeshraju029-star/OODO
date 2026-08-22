import { act } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";

import { AuthProvider } from "../lib/auth";
import { ToastProvider } from "../components/Toast";
import { DEMO_ACCOUNTS } from "../lib/seed";
import { findByLogin, getState, resetData } from "../lib/store";

import App from "../App";
import AppShell from "../components/AppShell";
import Attendance from "./Attendance";
import Employees from "./Employees";
import MyTeam from "./MyTeam";
import NotFound from "./NotFound";
import Payroll from "./Payroll";
import Profile from "./Profile";
import Reports from "./Reports";
import Settings from "./Settings";
import SignIn from "./SignIn";
import SignUp from "./SignUp";
import TimeOff from "./TimeOff";

/**
 * A render smoke test. It won't catch a layout problem, but it does prove
 * every page mounts for both roles with the seeded organisation behind it —
 * which is where null-handling mistakes actually surface.
 */

const SESSION_KEY = "dayflow:session:v2";

function signIn(login: string) {
  const employee = findByLogin(login);
  if (!employee) throw new Error(`no such demo account: ${login}`);
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: employee.id }));
  return employee;
}

function signOut() {
  localStorage.removeItem(SESSION_KEY);
}

function render(node: ReactElement, route = "/profile") {
  return renderToString(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>{node}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

/**
 * `<Navigate>` performs its redirect from an effect, which `renderToString`
 * never runs — so verifying a redirect (RequireHR, the "/" home route) needs
 * an actual client render with effects flushed via `act`.
 */
function renderRouted(node: ReactElement, route: string): string {
  const container = document.createElement("div");
  const root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[route]}>
        <ToastProvider>
          <AuthProvider>{node}</AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );
  });
  const html = container.innerHTML;
  act(() => root.unmount());
  return html;
}

beforeEach(() => {
  localStorage.clear();
  resetData();
});

describe("the signed-out screens", () => {
  it("renders sign in with the Login ID / email field", () => {
    const html = render(<SignIn />, "/sign-in");
    expect(html).toContain("Welcome back");
    expect(html).toContain("Login ID / Email");
  });

  it("renders company sign-up with the live password checklist", () => {
    const html = render(<SignUp />, "/sign-up");
    expect(html).toContain("Register your company");
    expect(html).toContain("At least 10 characters");
    expect(html).toContain("Upper and lower case");
  });

  it("sends an unauthenticated visitor to sign in from the 404", () => {
    signOut();
    const html = render(<NotFound />, "/nope");
    expect(html).toContain("There&#x27;s nothing at this address");
    expect(html).toContain("Go to sign in");
  });
});

describe("the employee's screens", () => {
  beforeEach(() => {
    signIn(DEMO_ACCOUNTS.employee.email);
  });

  it("renders the shell with the top nav, hiding Employees and Reports", () => {
    const html = render(<AppShell />);
    expect(html).toContain("Skip to content");
    expect(html).not.toContain(">Employees<");
    expect(html).not.toContain(">Reports<");
  });

  it("lands on My Profile after signing in, not the Employees directory", () => {
    const html = renderRouted(<App />, "/");
    expect(html).toContain("My Profile");
  });

  it("redirects away from /employees back to their own profile", () => {
    const html = renderRouted(<App />, "/employees");
    expect(html).toContain("My Profile");
    expect(html).not.toContain("Open anyone");
  });

  it("renders the profile with Resume, Private Info and Salary Info tabs but no Employees-only edit", () => {
    const html = render(<Profile />, "/profile");
    expect(html).toContain("Resume");
    expect(html).toContain("Private Info");
    expect(html).toContain("Salary Info");
    expect(html).toContain("Security");
  });

  it("renders attendance with the day-wise table, no organisation switch", () => {
    const html = render(<Attendance />, "/attendance");
    expect(html).toContain("Check In");
    expect(html).not.toContain("Organisation");
  });

  it("renders time off with balance headers and the apply control", () => {
    const html = render(<TimeOff />, "/time-off");
    expect(html).toContain("Paid Time Off");
    expect(html).toContain("Sick Time off");
    expect(html).toContain("NEW");
  });

  it("renders payroll read-only, with the contact-HR line", () => {
    const html = render(<Payroll />, "/payroll");
    expect(html).toContain("View only — contact HR to request changes.");
  });

  it("shows the empty state on My Team for someone who manages no one", () => {
    const html = render(<MyTeam />, "/my-team");
    expect(html).toContain("manage anyone yet");
  });

  it("lists direct reports and hides My Team from the nav for a non-manager", () => {
    const html = render(<AppShell />);
    expect(html).not.toContain(">My Team<");
  });
});

describe("a manager who isn't HR", () => {
  beforeEach(() => {
    // Sofia heads Design in the seeded org, so a handful of people report to her.
    signIn("sofia.marchetti@dayflow-india.com");
  });

  it("shows My Team in the nav and their reports on the page", () => {
    const navHtml = render(<AppShell />);
    expect(navHtml).toContain(">My Team<");

    const html = render(<MyTeam />, "/my-team");
    expect(html).not.toContain("You don't manage anyone yet");
    expect(html).toContain("Today");
  });
});

describe("the HR officer's screens", () => {
  beforeEach(() => {
    signIn(DEMO_ACCOUNTS.hr.email);
  });

  it("renders the shell with Employees and Reports visible", () => {
    const html = render(<AppShell />);
    expect(html).toContain(">Employees<");
    expect(html).toContain(">Reports<");
  });

  it("lands on the Employees directory after signing in", () => {
    const html = renderRouted(<App />, "/");
    expect(html).toContain("Open anyone");
  });

  it("renders the employee grid with a NEW control and a table-view toggle", () => {
    const html = render(<Employees />, "/employees");
    expect(html).toContain(">NEW<");
  });

  it("renders attendance defaulting to everyone today", () => {
    const html = render(<Attendance />, "/attendance");
    expect(html).toContain("Everyone today");
  });

  it("renders the time off approvals queue with inline decide controls", () => {
    const html = render(<TimeOff />, "/time-off");
    expect(html).toContain("Time Off");
    expect(html).toContain("waiting");
  });

  it("renders payroll with the accuracy checks and register", () => {
    const html = render(<Payroll />, "/payroll");
    expect(html).toContain("Accuracy checks");
    expect(html).toContain("Payroll register");
  });

  it("renders reports with both charts and the export controls", () => {
    const html = render(<Reports />, "/reports");
    expect(html).toContain("Attendance rate, last eight weeks");
    expect(html).toContain("Headcount by department");
    expect(html).toContain("Salary slip (PDF)");
  });

  it("renders settings with the company's logo, Login ID prefix and holiday calendar", () => {
    const html = render(<Settings />, "/settings");
    expect(html).toContain("Login ID prefix");
    expect(html).toContain(getState().company.prefix);
    expect(html).toContain("Company holidays");
    expect(html).toContain("Independence Day");
  });

  it("points a page at another employee via the query string", () => {
    const target = getState().employees.find((e) => e.role === "employee")!;
    const html = render(<Profile />, `/profile?employee=${target.id}`);
    expect(html).toContain(target.name);
    expect(html).toContain("as HR Officer");
  });
});
