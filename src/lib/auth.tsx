import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Employee } from "./types";
import { findByLogin, useData } from "./store";

const SESSION_KEY = "dayflow:session:v2";

interface Session {
  userId: string | null;
  /** Set on the first render after a sign-in, so the landing page can play
      its one settle-in animation and nothing else. */
  justSignedIn: boolean;
}

const EMPTY: Session = { userId: null, justSignedIn: false };

function readSession(): Session {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<Session>;
    return { userId: parsed.userId ?? null, justSignedIn: false };
  } catch {
    return EMPTY;
  }
}

function writeSession(session: Session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: session.userId }));
  } catch {
    // Session simply won't survive a reload.
  }
}

export type SignInResult =
  | { ok: true; employee: Employee }
  | { ok: false; reason: "credentials" | "inactive" };

interface AuthValue {
  user: Employee | null;
  justSignedIn: boolean;
  signIn: (login: string, password: string) => SignInResult;
  signOut: () => void;
  adoptSession: (employeeId: string) => void;
  consumeSignInFlag: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const data = useData();
  const [session, setSession] = useState<Session>(readSession);

  const update = useCallback((next: Session) => {
    writeSession(next);
    setSession(next);
  }, []);

  const user = useMemo(
    () => data.employees.find((e) => e.id === session.userId) ?? null,
    [data.employees, session.userId]
  );

  const signIn = useCallback<AuthValue["signIn"]>(
    (login, password) => {
      const employee = findByLogin(login);
      if (!employee || employee.password !== password) {
        return { ok: false, reason: "credentials" };
      }
      if (!employee.active) return { ok: false, reason: "inactive" };

      update({ userId: employee.id, justSignedIn: true });
      return { ok: true, employee };
    },
    [update]
  );

  const signOut = useCallback(() => {
    update({ ...EMPTY });
  }, [update]);

  /** Used right after registering a new company, to land the founding admin
      straight into the product without a second sign-in step. */
  const adoptSession = useCallback(
    (employeeId: string) => update({ userId: employeeId, justSignedIn: true }),
    [update]
  );

  const consumeSignInFlag = useCallback(() => {
    setSession((s) => (s.justSignedIn ? { ...s, justSignedIn: false } : s));
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ user, justSignedIn: session.justSignedIn, signIn, signOut, adoptSession, consumeSignInFlag }),
    [user, session.justSignedIn, signIn, signOut, adoptSession, consumeSignInFlag]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
