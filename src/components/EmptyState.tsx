import type { ReactNode } from "react";

/** Empty states are invitations, never "No data". */
export default function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Glyph />
      <p className="empty-title">{title}</p>
      {body && <p className="empty-body">{body}</p>}
      {action}
    </div>
  );
}

function Glyph() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r="15" fill="none" stroke="var(--hairline-strong)" strokeWidth="1.6" />
      <path d="M12 17h10M17 12v10" stroke="var(--hairline-strong)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
