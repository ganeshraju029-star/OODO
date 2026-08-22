import { useMemo, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import Avatar from "./Avatar";
import BrandMark from "./BrandMark";
import { useToast } from "./Toast";
import {
  IconBell,
  IconChevronDown,
  IconClock,
  IconLogout,
  IconReport,
  IconSettings,
  IconSunrise,
  IconSunset,
  IconUser,
  IconUsers,
  IconWallet,
} from "./Icons";
import { useAuth } from "../lib/auth";
import { useClickOutside } from "../lib/hooks";
import { ROLE_LABEL, homeRoute } from "../lib/format";
import {
  attendanceFor,
  checkIn as doCheckIn,
  checkOut as doCheckOut,
  markNotificationsRead,
  useData,
} from "../lib/store";
import { fmtClock, relativeFrom, todayISO } from "../lib/time";

interface NavEntry {
  to: string;
  label: string;
  short: string;
  icon: typeof IconUser;
  hrOnly?: boolean;
}

const NAV: NavEntry[] = [
  { to: "/employees", label: "Employees", short: "People", icon: IconUsers, hrOnly: true },
  { to: "/attendance", label: "Attendance", short: "Time", icon: IconClock },
  { to: "/time-off", label: "Time Off", short: "Leave", icon: IconSunrise },
  { to: "/payroll", label: "Payroll", short: "Pay", icon: IconWallet },
  { to: "/reports", label: "Reports", short: "Reports", icon: IconReport, hrOnly: true },
];

export default function AppShell() {
  const { user, signOut } = useAuth();
  const data = useData();
  const toast = useToast();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [clockOpen, setClockOpen] = useState(false);

  const menuRef = useClickOutside<HTMLDivElement>(() => setMenuOpen(false), menuOpen);
  const bellRef = useClickOutside<HTMLDivElement>(() => setBellOpen(false), bellOpen);
  const clockRef = useClickOutside<HTMLDivElement>(() => setClockOpen(false), clockOpen);

  const isHR = user?.role === "hr";
  const today = attendanceFor(user?.id ?? "", todayISO());
  const checkedIn = today?.checkIn != null && today.checkOut == null;

  const notifications = useMemo(() => {
    if (!user) return [];
    return data.notifications
      .filter((n) =>
        user.role === "hr" ? n.employeeId === null || n.employeeId === user.id : n.employeeId === user.id
      )
      .slice(0, 12);
  }, [user, data.notifications]);
  const unread = notifications.filter((n) => !n.read).length;

  if (!user) return null;

  const tabs = NAV.filter((t) => !t.hrOnly || isHR);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="appbar">
        <NavLink to={homeRoute(user.role)} className="brand">
          <BrandMark size={26} label={data.company.prefix} logo={data.company.logo} />
          <span className="brand-name">{data.company.name}</span>
        </NavLink>

        <nav className="appbar-tabs" aria-label="Main">
          {tabs.map((entry) => (
            <NavLink key={entry.to} to={entry.to} className="appbar-tab">
              {entry.label}
            </NavLink>
          ))}
        </nav>

        <div className="appbar-right">
          <div ref={clockRef} style={{ position: "relative" }}>
            <button
              className="presence-btn"
              aria-expanded={clockOpen}
              onClick={() => setClockOpen((v) => !v)}
            >
              <span className="presence-ring" data-on={checkedIn} aria-hidden="true" />
              <span className="presence-label">{checkedIn ? "Checked in" : "Not checked in"}</span>
            </button>

            {clockOpen && (
              <div className="popover checkin-panel">
                <p className="eyebrow" style={{ marginBottom: 10 }}>
                  Today
                </p>
                {today?.checkIn == null ? (
                  <button
                    className="btn btn-primary btn-block"
                    onClick={() => {
                      const rec = doCheckIn(user.id);
                      toast({ title: "Checked in", body: `Since ${fmtClock(rec.checkIn)}.` });
                      setClockOpen(false);
                    }}
                  >
                    <IconSunrise size={16} />
                    Check In
                  </button>
                ) : today.checkOut == null ? (
                  <div className="stack g10">
                    <p className="checkin-since">Since {fmtClock(today.checkIn)}</p>
                    <button
                      className="btn btn-secondary btn-block"
                      onClick={() => {
                        const rec = doCheckOut(user.id);
                        if (rec) {
                          toast({
                            title: "Checked out",
                            body: `${fmtClock(rec.checkIn)} to ${fmtClock(rec.checkOut)}.`,
                          });
                        }
                        setClockOpen(false);
                      }}
                    >
                      <IconSunset size={16} />
                      Check Out
                    </button>
                  </div>
                ) : (
                  <p className="meta">
                    {fmtClock(today.checkIn)} to {fmtClock(today.checkOut)} — day complete.
                  </p>
                )}
              </div>
            )}
          </div>

          <div ref={bellRef} style={{ position: "relative" }}>
            <button
              className="icon-btn"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
              aria-expanded={bellOpen}
              onClick={() => {
                setBellOpen((v) => !v);
                if (!bellOpen && unread) {
                  markNotificationsRead(notifications.filter((n) => !n.read).map((n) => n.id));
                }
              }}
            >
              <IconBell size={18} />
              {unread > 0 && <span className="notif-dot">{unread > 9 ? "9+" : unread}</span>}
            </button>

            {bellOpen && (
              <div className="popover" style={{ width: 320 }}>
                <div className="card-head" style={{ padding: "12px 14px" }}>
                  <span className="eyebrow">Notifications</span>
                </div>
                <div style={{ maxHeight: 320, overflowY: "auto" }}>
                  {notifications.length === 0 ? (
                    <p className="meta" style={{ padding: "16px 14px" }}>
                      Nothing new. When something needs you, it'll appear here.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        className="menu-item"
                        style={{ alignItems: "flex-start", flexDirection: "column", gap: 2 }}
                        onClick={() => {
                          setBellOpen(false);
                          if (n.href) navigate(n.href);
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{n.title}</span>
                        <span className="meta" style={{ fontSize: 12.5 }}>
                          {n.body}
                        </span>
                        <span className="mono" style={{ color: "var(--slate-light)" }}>
                          {relativeFrom(n.at)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div ref={menuRef} style={{ position: "relative" }}>
            <button
              className="avatar-btn"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <Avatar name={user.name} seed={user.id} photo={user.photo} size="md" />
              <span className="stack">
                <span className="avatar-btn-name">{user.name}</span>
                <span className="avatar-btn-role">{ROLE_LABEL[user.role]}</span>
              </span>
              <IconChevronDown size={15} />
            </button>

            {menuOpen && (
              <div className="popover" role="menu">
                <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--hairline)" }}>
                  <p style={{ fontWeight: 600, fontSize: 13.5 }}>{user.name}</p>
                  <p className="mono" style={{ color: "var(--slate)" }}>
                    {user.id}
                  </p>
                </div>
                <button
                  role="menuitem"
                  className="menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate("/profile");
                  }}
                >
                  <IconUser size={16} /> My Profile
                </button>
                {isHR && (
                  <button
                    role="menuitem"
                    className="menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/settings");
                    }}
                  >
                    <IconSettings size={16} /> Settings
                  </button>
                )}
                <button
                  role="menuitem"
                  className="menu-item"
                  style={{ borderTop: "1px solid var(--hairline)", color: "var(--rust)" }}
                  onClick={() => {
                    setMenuOpen(false);
                    signOut();
                    navigate("/sign-in");
                  }}
                >
                  <IconLogout size={16} /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="content">
        <div className="content-inner">
          <Outlet />
        </div>
      </main>

      <nav className="tabbar" aria-label="Main">
        {tabs.map((entry) => (
          <NavLink key={entry.to} to={entry.to} className="tab-item">
            <span className="tab-rule" aria-hidden="true" />
            <entry.icon size={19} />
            <span>{entry.short}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
