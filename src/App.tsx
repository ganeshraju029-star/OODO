import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import Attendance from "./pages/Attendance";
import Employees from "./pages/Employees";
import NotFound from "./pages/NotFound";
import Payroll from "./pages/Payroll";
import Profile from "./pages/Profile";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import TimeOff from "./pages/TimeOff";
import { useAuth } from "./lib/auth";
import { homeRoute } from "./lib/format";
import type { ReactNode } from "react";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/sign-in" replace />;
  return <>{children}</>;
}

/** Employees never reach the admin-only pages, even by typing the URL. */
function RequireHR({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/sign-in" replace />;
  if (user.role !== "hr") return <Navigate to={homeRoute(user.role)} replace />;
  return <>{children}</>;
}

/** "/" always resolves to wherever this person's role actually lands. */
function Home() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/sign-in" replace />;
  return <Navigate to={homeRoute(user.role)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/sign-in" element={<SignIn />} />
      <Route path="/sign-up" element={<SignUp />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route
          path="/employees"
          element={
            <RequireHR>
              <Employees />
            </RequireHR>
          }
        />
        <Route path="/profile" element={<Profile />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/time-off" element={<TimeOff />} />
        <Route path="/payroll" element={<Payroll />} />
        <Route
          path="/reports"
          element={
            <RequireHR>
              <Reports />
            </RequireHR>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireHR>
              <Settings />
            </RequireHR>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route path="/" element={<Home />} />
    </Routes>
  );
}
