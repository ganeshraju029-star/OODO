import type { LeaveStatus } from "../lib/types";
import { relativeFrom } from "../lib/time";

/**
 * Numbered markers appear only where a real sequence exists. A leave request
 * genuinely moves 01 -> 02 -> 03, so it earns them; dashboard cards do not.
 */
export interface Step {
  label: string;
  note?: string;
}

export default function Sequence({
  steps,
  current,
  tone,
}: {
  steps: Step[];
  /** Index of the step the item is sitting on. */
  current: number;
  tone?: "approved" | "rejected";
}) {
  return (
    <ol className="seq">
      {steps.map((step, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        return (
          <li
            key={step.label}
            className="seq-step"
            data-state={state}
            data-tone={state === "current" ? tone : undefined}
            aria-current={state === "current" ? "step" : undefined}
          >
            <span className="seq-num">{String(i + 1).padStart(2, "0")}</span>
            <span className="seq-label">{step.label}</span>
            {step.note && <span className="seq-note">{step.note}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function LeaveSequence({
  status,
  submittedAt,
  decidedAt,
  decidedByName,
}: {
  status: LeaveStatus;
  submittedAt: string;
  decidedAt?: string;
  decidedByName?: string;
}) {
  const decided = status === "approved" || status === "rejected";
  const current = decided ? 2 : status === "under-review" ? 1 : 0;

  const steps: Step[] = [
    { label: "Submitted", note: relativeFrom(submittedAt) },
    {
      label: "Under review",
      note: decided
        ? decidedByName
          ? `by ${decidedByName}`
          : undefined
        : status === "under-review"
          ? "HR has it open"
          : "waiting to be picked up",
    },
    {
      label: "Decided",
      note: decided
        ? `${status === "approved" ? "Approved" : "Not approved"}${
            decidedAt ? ` · ${relativeFrom(decidedAt)}` : ""
          }`
        : "not yet",
    },
  ];

  return (
    <Sequence
      steps={steps}
      current={current}
      tone={status === "approved" ? "approved" : status === "rejected" ? "rejected" : undefined}
    />
  );
}
