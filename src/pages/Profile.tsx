import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Avatar from "../components/Avatar";
import Modal from "../components/Modal";
import PageHead from "../components/PageHead";
import {
  IconAlert,
  IconCheck,
  IconKey,
  IconLock,
  IconPencil,
  IconPlus,
  IconX,
} from "../components/Icons";
import { useToast } from "../components/Toast";
import { useAuth } from "../lib/auth";
import { useViewedEmployee } from "../lib/viewing";
import {
  changePassword,
  resetPasswordForEmployee,
  updateEmployee,
  updateSalary,
  useData,
  type ProfilePatch,
} from "../lib/store";
import type { Employee, SalaryComponent, SalaryInfo } from "../lib/types";
import {
  componentAmount,
  componentsTotal,
  netMonthly,
  pfEmployeeMonthly,
  pfEmployerMonthly,
} from "../lib/salary";
import { fmtMoney, fmtMoneyExact } from "../lib/format";
import { fmtDate } from "../lib/time";

type Tab = "resume" | "private" | "salary" | "security";

export default function Profile() {
  const { user } = useAuth();
  const { employee, isOther } = useViewedEmployee();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);

  if (!user || !employee) return null;

  const isHR = user.role === "hr";
  const isSelf = !isOther;
  const canEditAnything = isHR || isSelf;
  const canSeeSalary = isHR || isSelf;
  const canSeeSecurity = isSelf;

  const tab = (params.get("tab") as Tab | null) ?? "resume";
  const setTab = (next: Tab) => {
    const p = new URLSearchParams(params);
    p.set("tab", next);
    setParams(p, { replace: true });
    setEditing(false);
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: "resume", label: "Resume" },
    { key: "private", label: "Private Info" },
    ...(canSeeSalary ? [{ key: "salary" as Tab, label: "Salary Info" }] : []),
    ...(canSeeSecurity ? [{ key: "security" as Tab, label: "Security" }] : []),
  ];

  return (
    <>
      <PageHead
        title={isOther ? employee.name : "My Profile"}
        sub={`${employee.title} · ${employee.department} · ${employee.id}`}
        actions={
          <>
            {isHR && isOther && (
              <button className="btn btn-secondary" onClick={() => setResetting(true)}>
                <IconKey size={15} />
                Reset password
              </button>
            )}
            {canEditAnything && tab !== "security" && (
              <button
                className={`btn ${editing ? "btn-ink" : "btn-secondary"}`}
                onClick={() => setEditing((v) => !v)}
              >
                {editing ? (
                  <>
                    <IconX size={15} />
                    Done
                  </>
                ) : (
                  <>
                    <IconPencil size={15} />
                    Edit
                  </>
                )}
              </button>
            )}
          </>
        }
      />

      {isOther && (
        <p className="banner">
          <IconPencil size={15} />
          You're viewing {employee.name}'s profile{isHR ? " as HR Officer" : ""}.
        </p>
      )}

      {resetting && (
        <ResetPasswordModal employee={employee} onClose={() => setResetting(false)} />
      )}

      <ProfileHeader
        employee={employee}
        editable={isHR && editing}
        photoEditable={canEditAnything && editing}
      />

      <div className="tabs" role="tablist" style={{ marginTop: 28 }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 24 }}>
        {tab === "resume" && (
          <ResumeTab employee={employee} editable={(isHR || isSelf) && editing} />
        )}
        {tab === "private" && (
          <PrivateInfoTab employee={employee} editable={(isHR || isSelf) && editing} />
        )}
        {tab === "salary" && canSeeSalary && (
          <SalaryTab employee={employee} isHR={isHR} editable={isHR && editing} />
        )}
        {tab === "security" && canSeeSecurity && <SecurityTab employee={employee} />}
      </div>
    </>
  );
}

/* --- header --------------------------------------------------------------- */

function ProfileHeader({
  employee,
  editable,
  photoEditable,
}: {
  employee: Employee;
  editable: boolean;
  photoEditable: boolean;
}) {
  const data = useData();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(employee.name);
  const [department, setDepartment] = useState(employee.department);
  const [managerId, setManagerId] = useState(employee.managerId ?? "");
  const [location, setLocation] = useState(employee.location);

  const departments = useMemo(
    () => Array.from(new Set(data.employees.map((e) => e.department))).sort(),
    [data.employees]
  );
  const manager = data.employees.find((e) => e.id === employee.managerId);

  const pickPhoto = async (file: File) => {
    try {
      const dataUrl = await squareThumbnail(file, 192);
      updateEmployee(employee.id, { photo: dataUrl });
    } catch {
      // Silently ignore an unreadable file — the avatar keeps its placeholder.
    }
  };

  const commitHeader = () => {
    const patch: ProfilePatch = { name, department, managerId: managerId || null, location };
    updateEmployee(employee.id, patch);
  };

  return (
    <div className="profile-head">
      <span style={{ position: "relative" }}>
        <Avatar name={employee.name} seed={employee.id} photo={employee.photo} size="xl" title={employee.name} />
        {photoEditable && (
          <button
            className="avatar-edit-btn"
            onClick={() => fileRef.current?.click()}
            aria-label="Change profile picture"
          >
            <IconPencil size={13} />
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void pickPhoto(file);
            event.target.value = "";
          }}
        />
      </span>

      <div className="profile-head-facts">
        {editable ? (
          <input
            className="input"
            style={{ fontSize: 22, fontWeight: 600, height: 44, marginBottom: 8 }}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onBlur={commitHeader}
          />
        ) : (
          <p className="profile-name">{employee.name}</p>
        )}
        <dl className="profile-facts-grid">
          <dt>Login ID</dt>
          <dd className="mono">{employee.id}</dd>
          <dt>Email</dt>
          <dd className="mono">{employee.email}</dd>
          <dt>Mobile</dt>
          <dd className="mono">{employee.phone || "—"}</dd>
        </dl>
      </div>

      <dl className="profile-facts-grid">
        <dt>Company</dt>
        <dd>{data.company.name}</dd>
        <dt>Department</dt>
        <dd>
          {editable ? (
            <input
              className="input"
              list="profile-dept-options"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              onBlur={commitHeader}
            />
          ) : (
            employee.department
          )}
        </dd>
        <dt>Manager</dt>
        <dd>
          {editable ? (
            <select
              className="select"
              value={managerId}
              onChange={(event) => {
                setManagerId(event.target.value);
                updateEmployee(employee.id, { managerId: event.target.value || null });
              }}
            >
              <option value="">No manager</option>
              {data.employees
                .filter((e) => e.id !== employee.id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </select>
          ) : (
            manager?.name ?? "—"
          )}
        </dd>
        <dt>Location</dt>
        <dd>
          {editable ? (
            <input
              className="input"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              onBlur={commitHeader}
            />
          ) : (
            employee.location
          )}
        </dd>
      </dl>
      {editable && (
        <datalist id="profile-dept-options">
          {departments.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      )}
    </div>
  );
}

/* --- Resume ---------------------------------------------------------------- */

function ResumeTab({ employee, editable }: { employee: Employee; editable: boolean }) {
  const [about, setAbout] = useState(employee.about);
  const [whatILove, setWhatILove] = useState(employee.whatILove);
  const [interests, setInterests] = useState(employee.interests);
  const [skillDraft, setSkillDraft] = useState("");
  const [certDraft, setCertDraft] = useState("");

  const save = (patch: ProfilePatch) => updateEmployee(employee.id, patch);

  return (
    <div className="resume-grid">
      <div className="stack g24">
        <ResumeBlock
          label="About"
          value={about}
          editable={editable}
          onChange={setAbout}
          onCommit={() => save({ about })}
        />
        <ResumeBlock
          label="What I love about my job"
          value={whatILove}
          editable={editable}
          onChange={setWhatILove}
          onCommit={() => save({ whatILove })}
        />
        <ResumeBlock
          label="My interests and hobbies"
          value={interests}
          editable={editable}
          onChange={setInterests}
          onCommit={() => save({ interests })}
        />
      </div>

      <div className="stack g24">
        <section className="card card-pad-sm stack g12">
          <h3 className="h-section">Skills</h3>
          <div className="chip-row">
            {employee.skills.length === 0 && !editable && (
              <span className="meta">No skills added yet.</span>
            )}
            {employee.skills.map((skill) => (
              <span key={skill} className="chip chip-neutral">
                {skill}
                {editable && (
                  <button
                    aria-label={`Remove ${skill}`}
                    onClick={() =>
                      save({ skills: employee.skills.filter((s) => s !== skill) })
                    }
                  >
                    <IconX size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
          {editable && (
            <form
              className="row g8"
              onSubmit={(event) => {
                event.preventDefault();
                const value = skillDraft.trim();
                if (value && !employee.skills.includes(value)) {
                  save({ skills: [...employee.skills, value] });
                }
                setSkillDraft("");
              }}
            >
              <input
                className="input"
                placeholder="Add a skill"
                value={skillDraft}
                onChange={(event) => setSkillDraft(event.target.value)}
              />
              <button className="btn btn-secondary btn-sm" type="submit">
                <IconPlus size={14} />
              </button>
            </form>
          )}
        </section>

        <section className="card card-pad-sm stack g12">
          <h3 className="h-section">Certifications</h3>
          <div className="chip-row">
            {employee.certifications.length === 0 && !editable && (
              <span className="meta">None on file yet.</span>
            )}
            {employee.certifications.map((cert) => (
              <span key={cert} className="chip chip-neutral">
                {cert}
                {editable && (
                  <button
                    aria-label={`Remove ${cert}`}
                    onClick={() =>
                      save({ certifications: employee.certifications.filter((c) => c !== cert) })
                    }
                  >
                    <IconX size={11} />
                  </button>
                )}
              </span>
            ))}
          </div>
          {editable && (
            <form
              className="row g8"
              onSubmit={(event) => {
                event.preventDefault();
                const value = certDraft.trim();
                if (value && !employee.certifications.includes(value)) {
                  save({ certifications: [...employee.certifications, value] });
                }
                setCertDraft("");
              }}
            >
              <input
                className="input"
                placeholder="Add a certification"
                value={certDraft}
                onChange={(event) => setCertDraft(event.target.value)}
              />
              <button className="btn btn-secondary btn-sm" type="submit">
                <IconPlus size={14} />
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

function ResumeBlock({
  label,
  value,
  editable,
  onChange,
  onCommit,
}: {
  label: string;
  value: string;
  editable: boolean;
  onChange: (v: string) => void;
  onCommit: () => void;
}) {
  return (
    <section className="stack g8">
      <h3 className="h-section">{label}</h3>
      {editable ? (
        <textarea
          className="textarea"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onCommit}
        />
      ) : value ? (
        <p style={{ fontSize: 14.5, lineHeight: 1.6, color: "var(--ink-70)" }}>{value}</p>
      ) : (
        <p className="meta">Nothing written yet.</p>
      )}
    </section>
  );
}

/* --- Private Info ----------------------------------------------------------- */

function PrivateInfoTab({ employee, editable }: { employee: Employee; editable: boolean }) {
  const [form, setForm] = useState({
    dateOfBirth: employee.dateOfBirth,
    residingAddress: employee.residingAddress,
    nationality: employee.nationality,
    personalEmail: employee.personalEmail,
    gender: employee.gender,
    maritalStatus: employee.maritalStatus,
    bankAccountNumber: employee.bankAccountNumber,
    bankName: employee.bankName,
    ifsc: employee.ifsc,
    pan: employee.pan,
    uan: employee.uan,
    esic: employee.esic,
  });

  const commit = (patch: ProfilePatch) => {
    setForm((f) => ({ ...f, ...patch }));
    updateEmployee(employee.id, patch);
  };

  // Plain functions, not components: called directly as `{row(...)}` so
  // their identity never changes between renders. Declaring these as inline
  // components instead would give React a new component type every render,
  // remounting the input and dropping focus after a single keystroke.
  const row = (label: string, field: keyof typeof form, type = "text") =>
    editable ? (
      <div className="field" style={{ padding: "6px 0" }} key={field}>
        <label className="label">{label}</label>
        <input
          className="input"
          type={type}
          value={form[field] ?? ""}
          onChange={(event) => setForm((f) => ({ ...f, [field]: event.target.value }))}
          onBlur={() => commit({ [field]: form[field] } as ProfilePatch)}
        />
      </div>
    ) : (
      <div className="dl-row" key={field}>
        <dt>{label}</dt>
        <dd>{form[field] || <span className="text-slate">Not on file</span>}</dd>
      </div>
    );

  const select = (label: string, field: keyof typeof form, options: string[]) =>
    editable ? (
      <div className="field" style={{ padding: "6px 0" }} key={field}>
        <label className="label">{label}</label>
        <select
          className="select"
          value={form[field] ?? ""}
          onChange={(event) => {
            const value = event.target.value;
            setForm((f) => ({ ...f, [field]: value }));
            commit({ [field]: value } as ProfilePatch);
          }}
        >
          <option value="">Not set</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>
    ) : (
      <div className="dl-row" key={field}>
        <dt>{label}</dt>
        <dd>{form[field] || <span className="text-slate">Not on file</span>}</dd>
      </div>
    );

  return (
    <div className="private-grid">
      <section className="stack g4">
        <h3 className="h-section" style={{ marginBottom: 8 }}>
          Personal
        </h3>
        {row("Date of Birth", "dateOfBirth", "date")}
        {row("Residing Address", "residingAddress")}
        {row("Nationality", "nationality")}
        {row("Personal Email", "personalEmail", "email")}
        {select("Gender", "gender", ["Female", "Male", "Other"])}
        {select("Marital Status", "maritalStatus", ["Single", "Married", "Other"])}
        <div className="dl-row">
          <dt>Date of Joining</dt>
          <dd>{fmtDate(employee.joinedOn)}</dd>
        </div>
      </section>

      <section className="stack g4">
        <h3 className="h-section" style={{ marginBottom: 8 }}>
          Bank Details
        </h3>
        {row("Account Number", "bankAccountNumber")}
        {row("Bank Name", "bankName")}
        {row("IFSC Code", "ifsc")}
        {row("PAN No", "pan")}
        {row("UAN No", "uan")}
        {row("ESIC No", "esic")}
      </section>
    </div>
  );
}

/* --- Salary Info ------------------------------------------------------------ */

function SalaryTab({
  employee,
  isHR,
  editable,
}: {
  employee: Employee;
  isHR: boolean;
  editable: boolean;
}) {
  return editable ? (
    <SalaryEditor employee={employee} />
  ) : (
    <SalaryReadout employee={employee} isHR={isHR} />
  );
}

function SalaryReadout({ employee, isHR }: { employee: Employee; isHR: boolean }) {
  const s = employee.salary;

  if (s.monthlyWage <= 0) {
    return (
      <div className="card">
        <div className="empty">
          <p className="empty-title">No salary structure yet</p>
          <p className="empty-body">
            {isHR
              ? "Press Edit above to set a wage and components."
              : "People Ops hasn't set this up yet. Ask them if it's been a while."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="salary-grid">
      <section className="card card-pad stack g16">
        <div className="row between">
          <h3 className="h-section">Wage</h3>
          <span className="chip chip-neutral">{s.wageType}</span>
        </div>
        <dl className="dl">
          <dt>Month Wage</dt>
          <dd className="mono-lg">{fmtMoneyExact(s.monthlyWage)} / month</dd>
          <dt>Yearly Wage</dt>
          <dd className="mono-lg">{fmtMoney(s.monthlyWage * 12)} / year</dd>
          <dt>Working days in a week</dt>
          <dd>{s.workingDaysPerWeek}</dd>
          <dt>Break Time</dt>
          <dd>{s.breakHoursPerDay} hrs</dd>
        </dl>
      </section>

      <section className="card">
        <div className="card-head">
          <h3 className="h-section">Salary Components</h3>
          <span className="meta">Monthly</span>
        </div>
        <ul>
          {s.components.map((c) => (
            <li key={c.key} className="salary-line">
              <span>{c.label}</span>
              <span className="mono">{c.percent}%</span>
              <span className="mono-lg">{fmtMoneyExact(componentAmount(s, c.key))}</span>
            </li>
          ))}
          <li className="salary-line salary-total">
            <span>Gross pay</span>
            <span />
            <span className="mono-lg">{fmtMoneyExact(componentsTotal(s))}</span>
          </li>
        </ul>
      </section>

      <section className="card card-pad stack g16">
        <h3 className="h-section">Provident Fund (PF) Contribution</h3>
        <dl className="dl">
          <dt>Employee ({s.pfEmployeePercent}% of Basic)</dt>
          <dd className="mono-lg">{fmtMoneyExact(pfEmployeeMonthly(s))} / month</dd>
          <dt>Employer ({s.pfEmployerPercent}% of Basic)</dt>
          <dd className="mono-lg">{fmtMoneyExact(pfEmployerMonthly(s))} / month</dd>
        </dl>
        <h3 className="h-section">Tax Deductions</h3>
        <dl className="dl">
          <dt>Professional Tax</dt>
          <dd className="mono-lg">{fmtMoneyExact(s.professionalTaxMonthly)} / month</dd>
        </dl>
      </section>

      <section className="net-block">
        <div className="stack g4">
          <span className="eyebrow" style={{ color: "#c3bdd1" }}>
            Net pay each month
          </span>
          <span style={{ fontSize: 12.5, color: "#c3bdd1" }}>
            After employee PF and professional tax
          </span>
        </div>
        <span className="net-value">{fmtMoneyExact(netMonthly(s))}</span>
      </section>

      {!isHR && (
        <p className="meta" style={{ gridColumn: "1 / -1" }}>
          View only — contact HR to request changes.
        </p>
      )}
    </div>
  );
}

function SalaryEditor({ employee }: { employee: Employee }) {
  const toast = useToast();
  const [draft, setDraft] = useState<SalaryInfo>(() => ({
    ...employee.salary,
    components: employee.salary.components.map((c) => ({ ...c })),
  }));
  const [error, setError] = useState<string | null>(null);

  const totalPercent = draft.components.reduce((sum, c) => sum + c.percent, 0);
  const total = componentsTotal(draft);

  const setComponent = (key: string, percent: number) => {
    setDraft((d) => ({
      ...d,
      components: d.components.map((c) => (c.key === key ? { ...c, percent } : c)),
    }));
  };

  const save = () => {
    if (draft.monthlyWage <= 0) {
      setError("Enter a monthly wage greater than zero.");
      return;
    }
    if (totalPercent > 100.01) {
      setError(
        `Components add up to ${totalPercent.toFixed(2)}% of the wage — bring them to 100% or less.`
      );
      return;
    }
    if (netMonthly(draft) <= 0) {
      setError("PF and professional tax add up to more than the wage.");
      return;
    }
    updateSalary(employee.id, draft);
    toast({
      title: "Salary structure saved",
      body: `${employee.name} now nets ${fmtMoneyExact(netMonthly(draft))} a month.`,
    });
  };

  return (
    <div className="stack g24">
      {error && (
        <p className="form-error" role="alert">
          <IconAlert size={16} />
          <span>{error}</span>
        </p>
      )}

      <section className="card card-pad stack g16">
        <h3 className="h-section">Wage</h3>
        <div className="edit-grid">
          <div className="field">
            <label className="label">Month Wage</label>
            <input
              className="input mono-lg"
              inputMode="numeric"
              value={draft.monthlyWage}
              onChange={(event) =>
                setDraft((d) => ({ ...d, monthlyWage: Number(event.target.value) || 0 }))
              }
            />
          </div>
          <div className="field">
            <label className="label">Yearly Wage</label>
            <input className="input mono-lg" value={fmtMoney(draft.monthlyWage * 12)} disabled />
          </div>
          <div className="field">
            <label className="label">Working days in a week</label>
            <input
              className="input"
              type="number"
              min={1}
              max={7}
              value={draft.workingDaysPerWeek}
              onChange={(event) =>
                setDraft((d) => ({ ...d, workingDaysPerWeek: Number(event.target.value) || 5 }))
              }
            />
          </div>
          <div className="field">
            <label className="label">Break Time (hrs)</label>
            <input
              className="input"
              type="number"
              min={0}
              max={4}
              step={0.5}
              value={draft.breakHoursPerDay}
              onChange={(event) =>
                setDraft((d) => ({ ...d, breakHoursPerDay: Number(event.target.value) || 0 }))
              }
            />
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3 className="h-section">Salary Components</h3>
          <span className={`mono ${totalPercent > 100 ? "text-rust" : "text-slate"}`}>
            {totalPercent.toFixed(2)}% of wage
          </span>
        </div>
        <ul>
          {draft.components.map((c: SalaryComponent) => (
            <li key={c.key} className="salary-edit-line">
              <span>{c.label}</span>
              <input
                className="input mono"
                style={{ width: 90 }}
                inputMode="decimal"
                value={c.percent}
                onChange={(event) => setComponent(c.key, Number(event.target.value) || 0)}
              />
              <span className="mono text-slate">%</span>
              <span className="mono-lg" style={{ marginLeft: "auto" }}>
                {fmtMoneyExact(componentAmount(draft, c.key))}
              </span>
            </li>
          ))}
          <li className="salary-line salary-total">
            <span>Gross pay</span>
            <span />
            <span className="mono-lg">{fmtMoneyExact(total)}</span>
          </li>
        </ul>
      </section>

      <section className="card card-pad stack g16">
        <h3 className="h-section">Provident Fund (PF) Contribution</h3>
        <div className="edit-grid">
          <div className="field">
            <label className="label">Employee %</label>
            <input
              className="input mono"
              inputMode="decimal"
              value={draft.pfEmployeePercent}
              onChange={(event) =>
                setDraft((d) => ({ ...d, pfEmployeePercent: Number(event.target.value) || 0 }))
              }
            />
          </div>
          <div className="field">
            <label className="label">Employer %</label>
            <input
              className="input mono"
              inputMode="decimal"
              value={draft.pfEmployerPercent}
              onChange={(event) =>
                setDraft((d) => ({ ...d, pfEmployerPercent: Number(event.target.value) || 0 }))
              }
            />
          </div>
        </div>
        <h3 className="h-section">Tax Deductions</h3>
        <div className="field" style={{ maxWidth: 220 }}>
          <label className="label">Professional Tax / month</label>
          <input
            className="input mono"
            inputMode="numeric"
            value={draft.professionalTaxMonthly}
            onChange={(event) =>
              setDraft((d) => ({ ...d, professionalTaxMonthly: Number(event.target.value) || 0 }))
            }
          />
        </div>
      </section>

      <div className="row g12">
        <button className="btn btn-primary" onClick={save}>
          Save changes
        </button>
        <span className="meta">Net each month: {fmtMoneyExact(netMonthly(draft))}</span>
      </div>
    </div>
  );
}

/* --- HR resetting someone else's password ------------------------------------ */

function ResetPasswordModal({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const [result, setResult] = useState<{ password: string } | null>(null);

  if (result) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Password reset"
        description="Share this with them directly — this is the only time it's shown."
        footer={
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <div className="card-sunk card-pad stack g12">
          <div className="row between">
            <span className="meta">Login ID</span>
            <span className="mono-lg">{employee.id}</span>
          </div>
          <div className="row between">
            <span className="meta">New temporary password</span>
            <span className="mono-lg">{result.password}</span>
          </div>
        </div>
        <p className="form-note" style={{ marginTop: 16 }}>
          <IconCheck size={16} />
          <span>They'll be asked to set their own password the next time they sign in.</span>
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Reset ${employee.name}'s password?`}
      description="Their current password stops working immediately, and a new temporary one is generated."
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              const outcome = resetPasswordForEmployee(employee.id);
              if (outcome) setResult({ password: outcome.temporaryPassword });
            }}
          >
            <IconKey size={15} />
            Reset password
          </button>
        </>
      }
    >
      <p className="meta">
        Use this if {employee.name} has locked themselves out, or asked HR for a fresh password.
      </p>
    </Modal>
  );
}

/* --- Security ---------------------------------------------------------------- */

function SecurityTab({ employee }: { employee: Employee }) {
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (current !== employee.password) {
      setError("That current password isn't right.");
      return;
    }
    if (next.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      setError("The two new passwords don't match.");
      return;
    }
    changePassword(employee.id, next);
    setCurrent("");
    setNext("");
    setConfirm("");
    setError(null);
    toast({ title: "Password changed", body: "Use it next time you sign in." });
  };

  return (
    <div className="card card-pad stack g16" style={{ maxWidth: 420 }}>
      {employee.mustChangePassword && (
        <p className="form-note">
          <IconKey size={16} />
          <span>You're still on the password HR generated for you — set your own below.</span>
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          <IconAlert size={16} />
          <span>{error}</span>
        </p>
      )}
      <div className="field">
        <label className="label" htmlFor="current-password">
          Current password
        </label>
        <input
          id="current-password"
          className="input"
          type="password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="new-password">
          New password
        </label>
        <input
          id="new-password"
          className="input"
          type="password"
          value={next}
          onChange={(event) => setNext(event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="confirm-new-password">
          Confirm new password
        </label>
        <input
          id="confirm-new-password"
          className="input"
          type="password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </div>
      <button className="btn btn-primary" onClick={submit}>
        <IconLock size={15} />
        Change password
      </button>
    </div>
  );
}

/** Crop to a centred square and scale down, so stored photos stay small. */
async function squareThumbnail(file: File, size: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas context");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}
