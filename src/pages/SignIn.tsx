import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import Modal from "../components/Modal";
import { IconAlert, IconCheck, IconInfo } from "../components/Icons";
import { useAuth } from "../lib/auth";
import { homeRoute } from "../lib/format";
import { requestPasswordReset } from "../lib/store";
import { DEMO_ACCOUNTS } from "../lib/seed";

export default function SignIn() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ login?: string; password?: string; form?: string }>({});
  const [forgotOpen, setForgotOpen] = useState(false);
  const [checking, setChecking] = useState(false);

  if (user) return <Navigate to={homeRoute(user.role)} replace />;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};

    if (!login.trim()) next.login = "Enter your Login ID or work email.";
    if (!password) next.password = "Enter your password.";

    if (next.login || next.password) {
      setErrors(next);
      return;
    }

    const result = signIn(login, password);
    if (result.ok) {
      // A beat of "checking" before the handoff — a blank instant swap reads
      // as broken; a brief, deliberate pause reads as considered.
      setChecking(true);
      window.setTimeout(() => {
        navigate(homeRoute(result.employee.role), { replace: true });
      }, 420);
      return;
    }

    if (result.reason === "inactive") {
      setErrors({ form: "This account has been deactivated. Ask HR to reopen it." });
      return;
    }

    // The one line that matters: say what went wrong, in plain words.
    setErrors({ form: "That Login ID (or email) and password don't match our records." });
  };

  const fillDemo = (account: { email: string; password: string }) => {
    setLogin(account.email);
    setPassword(account.password);
    setErrors({});
  };

  return (
    <AuthLayout>
      <div className="stack g20">
        <div className="stack g6 auth-enter" style={{ animationDelay: "0ms" }}>
          <p className="eyebrow">Sign in</p>
          <h1 className="display-s">Welcome back.</h1>
        </div>

        <form className="stack g16" onSubmit={submit} noValidate>
          {errors.form && (
            <p className="form-error auth-enter" role="alert" style={{ animationDelay: "0ms" }}>
              <IconAlert size={16} />
              <span>{errors.form}</span>
            </p>
          )}

          <div className="field auth-enter" style={{ animationDelay: "60ms" }}>
            <label className="label" htmlFor="login">
              Login ID / Email
            </label>
            <input
              id="login"
              className="input"
              autoComplete="username"
              value={login}
              aria-invalid={!!errors.login}
              aria-describedby={errors.login ? "login-error" : undefined}
              onChange={(event) => {
                setLogin(event.target.value);
                setErrors((e) => ({ ...e, login: undefined, form: undefined }));
              }}
            />
            {errors.login && (
              <p className="field-error" id="login-error">
                {errors.login}
              </p>
            )}
          </div>

          <div className="field auth-enter" style={{ animationDelay: "120ms" }}>
            <div className="row between">
              <label className="label" htmlFor="password">
                Password
              </label>
              <button
                type="button"
                className="link-quiet"
                style={{ fontSize: 12.5, border: "none" }}
                onClick={() => setForgotOpen(true)}
              >
                Forgot your password?
              </button>
            </div>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-error" : undefined}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((e) => ({ ...e, password: undefined, form: undefined }));
              }}
            />
            {errors.password && (
              <p className="field-error" id="password-error">
                {errors.password}
              </p>
            )}
          </div>

          <div className="auth-enter" style={{ animationDelay: "180ms" }}>
            <button
              className="btn btn-primary btn-lg btn-block btn-shine"
              type="submit"
              disabled={checking}
            >
              {checking ? (
                <>
                  <span className="btn-spinner" aria-hidden="true" />
                  Signing in
                </>
              ) : (
                "Sign in"
              )}
            </button>
          </div>
        </form>

        <p className="meta auth-enter" style={{ animationDelay: "220ms" }}>
          Registering a new company? <Link to="/sign-up">Sign up</Link>.
          <br />
          Joining an existing one? Ask your HR officer for your Login ID.
        </p>

        <div className="card card-pad-sm stack g12 auth-enter" style={{ animationDelay: "260ms" }}>
          <p className="row g8 meta" style={{ color: "var(--ink-70)" }}>
            <IconInfo size={15} />
            <span>Two accounts are set up for you to try.</span>
          </p>
          <div className="row g8 wrap">
            <button className="btn btn-secondary btn-sm" onClick={() => fillDemo(DEMO_ACCOUNTS.hr)}>
              Sign in as HR Officer
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo(DEMO_ACCOUNTS.employee)}
            >
              Sign in as Employee
            </button>
          </div>
          <p className="mono" style={{ color: "var(--slate)" }}>
            {DEMO_ACCOUNTS.hr.email} · {DEMO_ACCOUNTS.hr.password}
          </p>
        </div>
      </div>

      {forgotOpen && <ForgotPasswordModal onClose={() => setForgotOpen(false)} />}
    </AuthLayout>
  );
}

function ForgotPasswordModal({ onClose }: { onClose: () => void }) {
  const [login, setLogin] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!login.trim()) {
      setError("Enter the Login ID or email on your account.");
      return;
    }
    const found = requestPasswordReset(login);
    if (!found) {
      setError("That doesn't match an account we have. Check with HR for your exact Login ID.");
      return;
    }
    setSent(true);
  };

  if (sent) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Request sent"
        footer={
          <button className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <p className="form-note">
          <IconCheck size={16} />
          <span>
            HR has been notified. They'll share a new temporary password with you directly —
            there's no email link, the same way your first password arrived.
          </span>
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Forgot your password?"
      description="There's no self-service reset — HR issues a new temporary password, just like your first one."
      footer={
        <>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={submit}>
            Send request
          </button>
        </>
      }
    >
      <div className="field">
        <label className="label" htmlFor="forgot-login">
          Login ID or email
        </label>
        <input
          id="forgot-login"
          className="input"
          autoFocus
          value={login}
          aria-invalid={!!error}
          onChange={(event) => {
            setLogin(event.target.value);
            setError(null);
          }}
        />
        {error && (
          <p className="field-error">
            <IconAlert size={14} />
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
