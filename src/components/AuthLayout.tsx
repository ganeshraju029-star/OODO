import type { ReactNode } from "react";
import BrandMark from "./BrandMark";

/**
 * A clean, centred card — matching the reference's plain two-box layout.
 * The one flourish is the brand mark; everything else is quiet typography
 * and generous spacing.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-card">
        <div className="auth-brand">
          <BrandMark size={30} />
          <div>
            <p className="auth-brand-name">Dayflow</p>
            <p className="auth-tagline">Human Resource Management System</p>
          </div>
        </div>
        <div className="auth-shell">{children}</div>
      </div>
    </div>
  );
}
