import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import { IconAlert, IconInfo } from "../components/Icons";
import { useAuth } from "../lib/auth";
import { homeRoute } from "../lib/format";
import { DEMO_ACCOUNTS } from "../lib/seed";

export default function SignIn() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ login?: string; password?: string; form?: string }>({});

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
      navigate(homeRoute(result.employee.role), { replace: true });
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
        <div className="stack g6">
          <p className="eyebrow">Sign in</p>
          <h1 className="display-s">Welcome back.</h1>
        </div>

        <form className="stack g16" onSubmit={submit} noValidate>
          {errors.form && (
            <p className="form-error" role="alert">
              <IconAlert size={16} />
              <span>{errors.form}</span>
            </p>
          )}

          <div className="field">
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

          <div className="field">
            <label className="label" htmlFor="password">
              Password
            </label>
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

          <button className="btn btn-primary btn-lg btn-block" type="submit">
            Sign in
          </button>
        </form>

        <p className="meta">
          Registering a new company? <Link to="/sign-up">Sign up</Link>.
          <br />
          Joining an existing one? Ask your HR officer for your Login ID.
        </p>

        <div className="card card-pad-sm stack g12">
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
    </AuthLayout>
  );
}
