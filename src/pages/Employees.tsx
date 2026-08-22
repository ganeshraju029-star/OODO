import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Avatar from "../components/Avatar";
import DataTable, { type Column } from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import { PresenceDot } from "../components/StatusChip";
import { IconAlert, IconCheck, IconGrid, IconList, IconPlus, IconSearch } from "../components/Icons";
import { useAuth } from "../lib/auth";
import { provisionEmployee, useData } from "../lib/store";
import type { AttendanceStatus, Employee } from "../lib/types";
import { isCompanyHoliday } from "../lib/metrics";
import { ROLE_LABEL } from "../lib/format";
import { fmtDate, todayISO } from "../lib/time";

/**
 * The landing page after sign-in: a searchable card grid of the whole
 * organisation, each card carrying a presence badge (green / plane / amber).
 * Clicking a card opens that person's profile in read-only mode; HR also
 * gets a sortable table for bulk work, and the "NEW" control to provision a
 * hire.
 */
export default function Employees() {
  const { user } = useAuth();
  const data = useData();
  const navigate = useNavigate();
  const isHR = user?.role === "hr";

  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [adding, setAdding] = useState(false);

  const today = todayISO();
  const attendanceToday = useMemo(
    () => new Map(data.attendance.filter((r) => r.date === today).map((r) => [r.employeeId, r])),
    [data.attendance, today]
  );

  const departments = useMemo(
    () => Array.from(new Set(data.employees.map((e) => e.department))).sort(),
    [data.employees]
  );

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data.employees
      .filter((e) => e.active)
      .filter((e) => department === "all" || e.department === department)
      .filter(
        (e) =>
          !needle ||
          `${e.name} ${e.id} ${e.email} ${e.department} ${e.title}`.toLowerCase().includes(needle)
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data.employees, query, department]);

  const todayIsHoliday = isCompanyHoliday(data, today);
  const statusOf = (employee: Employee): AttendanceStatus | "not-in" =>
    attendanceToday.get(employee.id)?.status ?? (todayIsHoliday ? "holiday" : "not-in");

  const columns: Column<Employee>[] = [
    {
      key: "name",
      header: "Employee",
      sortValue: (e) => e.name,
      render: (e) => (
        <span className="name-cell">
          <Avatar name={e.name} seed={e.id} photo={e.photo} size="sm" />
          <span className="stack" style={{ minWidth: 0 }}>
            <strong>{e.name}</strong>
            <span className="mono text-slate">{e.id}</span>
          </span>
        </span>
      ),
    },
    {
      key: "title",
      header: "Job title",
      sortValue: (e) => e.title,
      render: (e) => <span style={{ fontSize: 13.5 }}>{e.title}</span>,
    },
    {
      key: "department",
      header: "Department",
      sortValue: (e) => e.department,
      render: (e) => <span className="meta">{e.department}</span>,
    },
    {
      key: "joined",
      header: "Joined",
      sortValue: (e) => e.joinedOn,
      render: (e) => <span className="mono text-slate">{fmtDate(e.joinedOn)}</span>,
    },
    {
      key: "role",
      header: "Access",
      sortValue: (e) => e.role,
      render: (e) => (
        <span className={`chip ${e.role === "hr" ? "chip-pending" : "chip-neutral"}`}>
          {ROLE_LABEL[e.role]}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHead
        title="Employees"
        sub="Open anyone's card to see their profile. Green means present, the plane means on leave, amber means absent."
        actions={
          <>
            <div className="segmented" role="group" aria-label="Layout">
              <button
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
                aria-label="Grid view"
              >
                <IconGrid size={15} />
              </button>
              <button
                aria-pressed={view === "table"}
                onClick={() => setView("table")}
                aria-label="Table view"
              >
                <IconList size={15} />
              </button>
            </div>
            {isHR && (
              <button className="btn btn-primary" onClick={() => setAdding(true)}>
                <IconPlus size={16} />
                NEW
              </button>
            )}
          </>
        }
      />

      <div className="emp-toolbar">
        <div className="field emp-search">
          <label className="sr-only" htmlFor="emp-search">
            Search
          </label>
          <div className="search-wrap">
            <IconSearch size={16} />
            <input
              id="emp-search"
              className="input"
              placeholder="Search by name, Login ID, title or department"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <select
            className="select"
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            aria-label="Filter by department"
          >
            <option value="all">Every department</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState
            title="Nobody matches that"
            body="Try part of a name, a Login ID, or clear the department filter."
          />
        </div>
      ) : view === "grid" ? (
        <ul className="emp-grid">
          {rows.map((employee) => (
            <li key={employee.id}>
              <button
                className="emp-card"
                onClick={() => navigate(`/profile?employee=${employee.id}`)}
              >
                <span style={{ position: "relative" }}>
                  <Avatar name={employee.name} seed={employee.id} photo={employee.photo} size="lg" />
                  <PresenceDot status={statusOf(employee)} />
                </span>
                <span className="emp-card-name">{employee.name}</span>
                <span className="emp-card-title">{employee.title}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(e) => e.id}
          caption="Employee directory"
          initialSort={{ key: "name", dir: "asc" }}
          onRowActivate={(e) => navigate(`/profile?employee=${e.id}`)}
        />
      )}

      {isHR && (
        <p className="emp-settings-link">
          <Link to="/settings">Settings</Link>
        </p>
      )}

      {adding && <AddEmployeeModal onClose={() => setAdding(false)} />}
    </>
  );
}

/* --- HR provisioning a new hire ------------------------------------------ */

function AddEmployeeModal({ onClose }: { onClose: () => void }) {
  const data = useData();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState(data.employees[0]?.department ?? "");
  const [title, setTitle] = useState("");
  const [managerId, setManagerId] = useState("");
  const [employmentType, setEmploymentType] = useState<Employee["employmentType"]>("Full-time");
  const [location, setLocation] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [created, setCreated] = useState<{ id: string; password: string } | null>(null);

  const departments = useMemo(
    () => Array.from(new Set(data.employees.map((e) => e.department))).sort(),
    [data.employees]
  );

  const submit = () => {
    const next: Record<string, string | undefined> = {};
    if (!name.trim()) next.name = "Enter the employee's full name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid email.";
    if (!department.trim()) next.department = "Choose or enter a department.";
    if (!title.trim()) next.title = "Enter a job title.";
    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }

    const { employee, temporaryPassword } = provisionEmployee({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      department: department.trim(),
      title: title.trim(),
      managerId: managerId || null,
      employmentType,
      location: location.trim() || "—",
    });
    setCreated({ id: employee.id, password: temporaryPassword });
  };

  if (created) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Employee added"
        description="Share these credentials with them directly — this is the only time the password is shown."
        footer={
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <div className="card-sunk card-pad stack g12">
          <div className="row between">
            <span className="meta">Login ID</span>
            <span className="mono-lg">{created.id}</span>
          </div>
          <div className="row between">
            <span className="meta">Temporary password</span>
            <span className="mono-lg">{created.password}</span>
          </div>
        </div>
        <p className="form-note" style={{ marginTop: 16 }}>
          <IconCheck size={16} />
          <span>
            They'll be asked to set their own password the first time they sign in. Set a
            salary structure from their profile before the next payroll run.
          </span>
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Add an employee"
      description="Dayflow generates the Login ID and a temporary password — nothing to fill in yourself."
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit}>
            Create account
          </button>
        </>
      }
    >
      <div className="stack g16">
        <div className="field">
          <label className="label" htmlFor="new-name">
            Full name
          </label>
          <input
            id="new-name"
            className="input"
            value={name}
            aria-invalid={!!errors.name}
            onChange={(event) => {
              setName(event.target.value);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
          />
          {errors.name && (
            <p className="field-error">
              <IconAlert size={14} />
              {errors.name}
            </p>
          )}
        </div>

        <div className="field">
          <label className="label" htmlFor="new-email">
            Work email
          </label>
          <input
            id="new-email"
            className="input"
            type="email"
            value={email}
            aria-invalid={!!errors.email}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((e) => ({ ...e, email: undefined }));
            }}
          />
          {errors.email && (
            <p className="field-error">
              <IconAlert size={14} />
              {errors.email}
            </p>
          )}
        </div>

        <div className="row g16">
          <div className="field grow">
            <label className="label" htmlFor="new-department">
              Department
            </label>
            <input
              id="new-department"
              className="input"
              list="dept-options"
              value={department}
              aria-invalid={!!errors.department}
              onChange={(event) => {
                setDepartment(event.target.value);
                setErrors((e) => ({ ...e, department: undefined }));
              }}
            />
            <datalist id="dept-options">
              {departments.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </div>
          <div className="field grow">
            <label className="label" htmlFor="new-title">
              Job title
            </label>
            <input
              id="new-title"
              className="input"
              value={title}
              aria-invalid={!!errors.title}
              onChange={(event) => {
                setTitle(event.target.value);
                setErrors((e) => ({ ...e, title: undefined }));
              }}
            />
          </div>
        </div>

        <div className="row g16">
          <div className="field grow">
            <label className="label" htmlFor="new-phone">
              Phone
            </label>
            <input
              id="new-phone"
              className="input"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </div>
          <div className="field grow">
            <label className="label" htmlFor="new-location">
              Location
            </label>
            <input
              id="new-location"
              className="input"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
          </div>
        </div>

        <div className="row g16">
          <div className="field grow">
            <label className="label" htmlFor="new-manager">
              Reports to
            </label>
            <select
              id="new-manager"
              className="select"
              value={managerId}
              onChange={(event) => setManagerId(event.target.value)}
            >
              <option value="">No manager</option>
              {data.employees
                .filter((e) => e.active)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} — {e.title}
                  </option>
                ))}
            </select>
          </div>
          <div className="field grow">
            <label className="label" htmlFor="new-type">
              Employment type
            </label>
            <select
              id="new-type"
              className="select"
              value={employmentType}
              onChange={(event) => setEmploymentType(event.target.value as Employee["employmentType"])}
            >
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Contract">Contract</option>
            </select>
          </div>
        </div>
      </div>
    </Modal>
  );
}
