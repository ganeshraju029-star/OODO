import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * Toasts are reserved for things that already happened and can't be quietly
 * undone — a leave request sent, a payroll run closed. Ordinary saves confirm
 * in place instead, so the corner of the screen stays quiet.
 */
export interface ToastSpec {
  title: string;
  body?: string;
  tone?: "default" | "approved" | "rejected" | "clock";
}

interface ToastItem extends ToastSpec {
  id: number;
}

const ToastContext = createContext<((spec: ToastSpec) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const push = useCallback((spec: ToastSpec) => {
    counter.current += 1;
    const id = counter.current;
    setItems((list) => [...list, { ...spec, id }]);
    window.setTimeout(() => {
      setItems((list) => list.filter((item) => item.id !== id));
    }, 5200);
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className="toast" data-tone={item.tone ?? "default"}>
            <span className="toast-bar" aria-hidden="true" />
            <span className="stack">
              <span className="toast-title">{item.title}</span>
              {item.body && <span className="toast-body">{item.body}</span>}
            </span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
