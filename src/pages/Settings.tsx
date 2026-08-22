import { useMemo, useRef, useState } from "react";
import BrandMark from "../components/BrandMark";
import EmptyState from "../components/EmptyState";
import PageHead from "../components/PageHead";
import { IconAlert, IconPlus, IconUpload, IconX } from "../components/Icons";
import { useToast } from "../components/Toast";
import { addHoliday, removeHoliday, updateCompany, useData } from "../lib/store";
import { fmtDateFull, todayISO } from "../lib/time";

export default function Settings() {
  const data = useData();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(data.company.name);

  const pickLogo = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }).catch(() => null);
    if (dataUrl) {
      updateCompany({ logo: dataUrl });
      toast({ title: "Logo updated" });
    }
  };

  return (
    <>
      <PageHead title="Settings" sub="The organisation's identity, and the calendar everyone's attendance runs against." />

      <div className="stack g32">
        <section className="card card-pad stack g20" style={{ maxWidth: 560 }}>
          <h2 className="h-section">Company</h2>
          <div className="row g20">
            <span className="logo-upload-box" style={{ width: 68, height: 68 }}>
              {data.company.logo ? (
                <img src={data.company.logo} alt="" />
              ) : (
                <BrandMark size={68} label={data.company.prefix} />
              )}
            </span>
            <div className="stack g8">
              <button className="btn btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                <IconUpload size={14} />
                Change logo
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void pickLogo(file);
                  event.target.value = "";
                }}
              />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="company-name">
              Company name
            </label>
            <input
              id="company-name"
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              onBlur={() => {
                if (name.trim() && name.trim() !== data.company.name) {
                  updateCompany({ name: name.trim() });
                  toast({ title: "Company name updated" });
                }
              }}
            />
          </div>

          <div className="dl">
            <dt>Login ID prefix</dt>
            <dd className="mono-lg">{data.company.prefix}</dd>
          </div>
          <p className="hint">
            Changing the name doesn't change existing Login IDs — only new hires get the current
            prefix.
          </p>
        </section>

        <HolidaysCard />
      </div>
    </>
  );
}

function HolidaysCard() {
  const data = useData();
  const toast = useToast();
  const today = todayISO();

  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const upcoming = useMemo(
    () => data.holidays.filter((h) => h.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1)),
    [data.holidays, today]
  );
  const past = useMemo(
    () => data.holidays.filter((h) => h.date < today).sort((a, b) => (a.date > b.date ? -1 : 1)),
    [data.holidays, today]
  );

  const submit = () => {
    if (!name.trim()) {
      setError("Give the holiday a name — it shows up on everyone's attendance.");
      return;
    }
    if (data.holidays.some((h) => h.date === date)) {
      setError("There's already a holiday on that date.");
      return;
    }
    addHoliday(date, name);
    toast({ title: "Holiday added", body: `${name.trim()} on ${fmtDateFull(date)}.` });
    setName("");
    setError(null);
  };

  return (
    <section className="card card-pad stack g20" style={{ maxWidth: 560 }}>
      <div className="stack g4">
        <h2 className="h-section">Company holidays</h2>
        <p className="meta">
          Nobody's expected to check in on these days — attendance and payroll both skip them,
          the same way weekends do.
        </p>
      </div>

      {error && (
        <p className="form-error" role="alert">
          <IconAlert size={16} />
          <span>{error}</span>
        </p>
      )}

      <div className="row g12 wrap" style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ maxWidth: 180 }}>
          <label className="label" htmlFor="holiday-date">
            Date
          </label>
          <input
            id="holiday-date"
            className="input"
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setError(null);
            }}
          />
        </div>
        <div className="field grow">
          <label className="label" htmlFor="holiday-name">
            Name
          </label>
          <input
            id="holiday-name"
            className="input"
            placeholder="e.g. Founders' Day"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
          />
        </div>
        <button className="btn btn-primary" onClick={submit}>
          <IconPlus size={15} />
          Add
        </button>
      </div>

      {upcoming.length === 0 && past.length === 0 ? (
        <EmptyState title="No holidays on the calendar" body="Add one above — a national holiday, or a day off the company gives everyone." />
      ) : (
        <div className="stack g16">
          {upcoming.length > 0 && (
            <div className="stack g4">
              <p className="eyebrow">Upcoming</p>
              <ul>
                {upcoming.map((h) => (
                  <li key={h.id} className="holiday-row">
                    <span className="mono text-slate">{fmtDateFull(h.date)}</span>
                    <span style={{ fontWeight: 600 }}>{h.name}</span>
                    <button
                      className="icon-btn"
                      aria-label={`Remove ${h.name}`}
                      onClick={() => removeHoliday(h.id)}
                    >
                      <IconX size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {past.length > 0 && (
            <div className="stack g4">
              <p className="eyebrow">Past</p>
              <ul>
                {past.slice(0, 6).map((h) => (
                  <li key={h.id} className="holiday-row">
                    <span className="mono text-slate">{fmtDateFull(h.date)}</span>
                    <span className="text-slate">{h.name}</span>
                    <button
                      className="icon-btn"
                      aria-label={`Remove ${h.name}`}
                      onClick={() => removeHoliday(h.id)}
                    >
                      <IconX size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
