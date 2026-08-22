import type { AttendanceStatus, LeaveStatus, LeaveType } from "../lib/types";
import { IconPlane } from "./Icons";

/* Colour is never the only signal. Each chip pairs its colour with a written
   label and a glyph that differs in shape, so the states stay distinguishable
   in greyscale and to anyone who can't separate the hues. */

type Shape = "dot" | "cross" | "half" | "ring" | "clock" | "plane";

function Glyph({ shape }: { shape: Shape }) {
  const common = { width: 10, height: 10, viewBox: "0 0 10 10", "aria-hidden": true } as const;
  switch (shape) {
    case "dot":
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4" fill="currentColor" />
        </svg>
      );
    case "cross":
      return (
        <svg {...common}>
          <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case "half":
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M5 1a4 4 0 0 1 0 8z" fill="currentColor" />
        </svg>
      );
    case "ring":
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );
    case "clock":
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5 2.6V5l1.8 1.1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case "plane":
      return <IconPlane size={10} />;
  }
}

const ATTENDANCE: Record<AttendanceStatus, { label: string; className: string; shape: Shape }> = {
  present: { label: "Present", className: "chip-present", shape: "dot" },
  absent: { label: "Absent", className: "chip-amber", shape: "dot" },
  "half-day": { label: "Half-day", className: "chip-half", shape: "half" },
  leave: { label: "On leave", className: "chip-leave", shape: "plane" },
  weekend: { label: "Weekend", className: "chip-neutral", shape: "ring" },
};

export function AttendanceChip({ status }: { status: AttendanceStatus }) {
  const spec = ATTENDANCE[status];
  return (
    <span className={`chip ${spec.className}`}>
      <Glyph shape={spec.shape} />
      {spec.label}
    </span>
  );
}

const LEAVE: Record<LeaveStatus, { label: string; className: string; shape: Shape }> = {
  submitted: { label: "Submitted", className: "chip-pending", shape: "clock" },
  "under-review": { label: "Under review", className: "chip-pending", shape: "clock" },
  approved: { label: "Approved", className: "chip-present", shape: "dot" },
  rejected: { label: "Not approved", className: "chip-rust", shape: "cross" },
};

export function LeaveStatusChip({ status }: { status: LeaveStatus }) {
  const spec = LEAVE[status];
  return (
    <span className={`chip ${spec.className}`}>
      <Glyph shape={spec.shape} />
      {spec.label}
    </span>
  );
}

const TYPE_LABEL: Record<LeaveType, string> = {
  paid: "Paid",
  sick: "Sick",
  unpaid: "Unpaid",
};

export function LeaveTypeChip({ type }: { type: LeaveType }) {
  return <span className="chip chip-neutral">{TYPE_LABEL[type]}</span>;
}

/**
 * The small badge on an employee card's corner — exactly three states, per
 * the reference: a solid green dot (present), a plane (on leave), or a
 * solid amber dot (absent with no time off filed).
 */
export function PresenceDot({ status }: { status: AttendanceStatus | "not-in" }) {
  if (status === "leave") {
    return (
      <span className="presence-dot presence-plane" title="On leave" aria-label="On leave">
        <IconPlane size={11} />
      </span>
    );
  }
  if (status === "present" || status === "half-day") {
    return <span className="presence-dot presence-green" title="Present" aria-label="Present" />;
  }
  return <span className="presence-dot presence-amber" title="Absent" aria-label="Absent" />;
}
