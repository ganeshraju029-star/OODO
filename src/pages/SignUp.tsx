import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import { IconAlert, IconCheck, IconUpload } from "../components/Icons";
import { useAuth } from "../lib/auth";
import { homeRoute } from "../lib/format";
import { registerCompany } from "../lib/store";

interface Rule {
  id: string;
  label: string;
  test: (value: string) => boolean;
}

const RULES: Rule[] = [
  { id: "length", label: "At least 10 characters", test: (v) => v.length >= 10 },
  { id: "case", label: "Upper and lower case", test: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
  { id: "number", label: "A number", test: (v) => /\d/.test(v) },
  { id: "symbol", label: "A symbol", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

/**
 * Registers the company itself — the one self-service entry point. Everyone
 * else is provisioned by this account's owner, who lands here as the first
 * HR officer with an auto-generated Login ID.
 */
export default function SignUp() {
  const { user, adoptSession } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [companyName, setCompanyName] = useState("");
  const [logo, setLogo] = useState<string | null>(null);
  const [adminName, setAdminName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [checking, setChecking] = useState(false);

  const met = useMemo(
    () => Object.fromEntries(RULES.map((rule) => [rule.id, rule.test(password)])),
    [password]
  );
  const allMet = RULES.every((rule) => met[rule.id]);

  if (user) return <Navigate to={homeRoute(user.role)} replace />;

  const pickLogo = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setErrors((e) => ({ ...e, logo: "Pick an image file for the logo." }));
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }).catch(() => null);
    if (dataUrl) {
      setLogo(dataUrl);
      setErrors((e) => ({ ...e, logo: undefined }));
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string | undefined> = {};

    if (!companyName.trim()) next.companyName = "Enter your company's name.";
    if (!adminName.trim()) next.adminName = "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = "Enter a valid work email.";
    if (!phone.trim()) next.phone = "Enter a phone number.";
    if (!allMet) next.password = "Your password still needs the unchecked items below.";
    if (password !== confirm) next.confirm = "The two passwords don't match.";

    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }

    const admin = registerCompany({
      companyName: companyName.trim(),
      logo,
      adminName: adminName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password,
    });

    adoptSession(admin.id);
    setChecking(true);
    window.setTimeout(() => {
      navigate(homeRoute(admin.role), { replace: true });
    }, 420);
  };

  return (
    <AuthLayout>
      <div className="stack g20">
        <div className="stack g6 auth-enter" style={{ animationDelay: "0ms" }}>
          <p className="eyebrow">Register your company</p>
          <h1 className="display-s">Set up Dayflow.</h1>
          <p className="meta">
            You'll be the first HR officer — everyone else is added from inside the product,
            with a Login ID and password the system generates for them.
          </p>
        </div>

        <form
          className="stack g16 auth-enter"
          style={{ animationDelay: "70ms" }}
          onSubmit={submit}
          noValidate
        >
          <div className="field">
            <label className="label" htmlFor="companyName">
              Company name
            </label>
            <div className="logo-upload">
              <button
                type="button"
                className="logo-upload-box"
                onClick={() => fileRef.current?.click()}
                aria-label="Upload company logo"
              >
                {logo ? <img src={logo} alt="" /> : <IconUpload size={17} />}
              </button>
              <input
                id="companyName"
                className="input"
                value={companyName}
                aria-invalid={!!errors.companyName}
                onChange={(event) => {
                  setCompanyName(event.target.value);
                  setErrors((e) => ({ ...e, companyName: undefined }));
                }}
              />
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
            {errors.companyName ? (
              <p className="field-error">
                <IconAlert size={14} />
                {errors.companyName}
              </p>
            ) : (
              <p className="hint">Used to build Login IDs — e.g. two letters plus a serial.</p>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="adminName">
              Your name
            </label>
            <input
              id="adminName"
              className="input"
              autoComplete="name"
              value={adminName}
              aria-invalid={!!errors.adminName}
              onChange={(event) => {
                setAdminName(event.target.value);
                setErrors((e) => ({ ...e, adminName: undefined }));
              }}
            />
            {errors.adminName && (
              <p className="field-error">
                <IconAlert size={14} />
                {errors.adminName}
              </p>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="signup-email">
              Email
            </label>
            <input
              id="signup-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              aria-invalid={!!errors.email}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((e) => ({ ...e, email: undefined }));
              }}
            />
            {errors.email && (
              <p className="field-error">
                <IconAlert size={14} />
                {errors.email}
              </p>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="phone">
              Phone
            </label>
            <input
              id="phone"
              className="input"
              type="tel"
              autoComplete="tel"
              value={phone}
              aria-invalid={!!errors.phone}
              onChange={(event) => {
                setPhone(event.target.value);
                setErrors((e) => ({ ...e, phone: undefined }));
              }}
            />
            {errors.phone && (
              <p className="field-error">
                <IconAlert size={14} />
                {errors.phone}
              </p>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="signup-password">
              Password
            </label>
            <input
              id="signup-password"
              className="input"
              type="password"
              autoComplete="new-password"
              value={password}
              aria-invalid={!!errors.password}
              aria-describedby="password-rules"
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((e) => ({ ...e, password: undefined }));
              }}
            />
            <ul className="pw-list" id="password-rules">
              {RULES.map((rule) => (
                <li key={rule.id} className="pw-item" data-met={met[rule.id]}>
                  <span className="pw-box" aria-hidden="true">
                    {met[rule.id] && <IconCheck size={10} style={{ color: "#fff" }} />}
                  </span>
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="field">
            <label className="label" htmlFor="confirm-password">
              Confirm password
            </label>
            <input
              id="confirm-password"
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              aria-invalid={!!errors.confirm}
              onChange={(event) => {
                setConfirm(event.target.value);
                setErrors((e) => ({ ...e, confirm: undefined }));
              }}
            />
            {errors.confirm && (
              <p className="field-error">
                <IconAlert size={14} />
                {errors.confirm}
              </p>
            )}
          </div>

          <button
            className="btn btn-primary btn-lg btn-block btn-shine"
            type="submit"
            disabled={checking}
          >
            {checking ? (
              <>
                <span className="btn-spinner" aria-hidden="true" />
                Setting up
              </>
            ) : (
              "Sign up"
            )}
          </button>
        </form>

        <p className="meta auth-enter" style={{ animationDelay: "140ms" }}>
          Already have an account? <Link to="/sign-in">Sign in</Link>.
        </p>
      </div>
    </AuthLayout>
  );
}
