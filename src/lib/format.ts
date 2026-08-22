import type { LeaveType, Role } from "./types";

const money0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const money2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const fmtMoney = (n: number) => money0.format(Math.round(n));
export const fmtMoneyExact = (n: number) => money2.format(n);
export const fmtNumber = (n: number) => new Intl.NumberFormat("en-US").format(n);

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "··";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Avatars are initials on a brand gradient, rotated per person — no stock
 * photography, no illustrated faces.
 */
export function avatarGradient(seed: string): string {
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = 110 + (hash % 7) * 15;
  const mix = 0.18 + ((hash >> 3) % 65) / 100;
  const from = mixHex("#6D4BB0", "#B0568C", Math.max(0, mix - 0.18));
  const to = mixHex("#6D4BB0", "#B0568C", Math.min(1, mix + 0.3));
  return `linear-gradient(${angle}deg, ${from}, ${to})`;
}

function mixHex(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export const LEAVE_LABEL: Record<LeaveType, string> = {
  paid: "Paid Time Off",
  sick: "Sick Leave",
  unpaid: "Unpaid Leaves",
};

export const ROLE_LABEL: Record<Role, string> = {
  employee: "Employee",
  hr: "HR Officer",
};

/** Where each role lands after signing in — HR gets the directory, an
    employee lands on their own profile since they have no reason to browse
    everyone else's. */
export const homeRoute = (role: Role): string => (role === "hr" ? "/employees" : "/profile");

export const ATTENDANCE_LABEL: Record<string, string> = {
  present: "Present",
  absent: "Absent",
  "half-day": "Half-day",
  leave: "On leave",
  weekend: "Weekend",
};
