import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { Employee } from "./types";
import { useAuth } from "./auth";
import { useData } from "./store";

/** Pages that can be pointed at somebody else's record. */
export const SWITCHABLE = ["/profile", "/attendance", "/time-off", "/payroll"];

/**
 * Whose record is on screen. An employee always sees their own; HR can point
 * a page at anyone by way of `?employee=EMP-1042`, which keeps the view
 * linkable and survives a refresh.
 */
export function useViewedEmployee() {
  const { user } = useAuth();
  const data = useData();
  const [params, setParams] = useSearchParams();
  const requested = params.get("employee");

  const employee = useMemo<Employee | null>(() => {
    if (!user) return null;
    if (user.role !== "hr" || !requested) return user;
    return data.employees.find((e) => e.id === requested) ?? user;
  }, [user, data.employees, requested]);

  const setEmployee = useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(params);
      if (!id || id === user?.id) next.delete("employee");
      else next.set("employee", id);
      setParams(next, { replace: false });
    },
    [params, setParams, user?.id]
  );

  const isOther = !!employee && !!user && employee.id !== user.id;

  return { employee, isOther, setEmployee, viewer: user };
}
