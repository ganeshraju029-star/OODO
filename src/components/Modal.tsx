import { useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useEscape, useFocusTrap, useScrollLock } from "../lib/hooks";
import { IconX } from "./Icons";

export default function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const titleId = useId();
  const descId = useId();
  const ref = useFocusTrap<HTMLDivElement>(open);

  useEscape(onClose, open);
  useScrollLock(open);

  if (!open) return null;

  return createPortal(
    <div
      className="scrim"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        style={width ? { width: `min(${width}px, 100%)` } : undefined}
      >
        <div className="modal-head">
          <div className="stack g4">
            <h2 id={titleId} className="h-section">
              {title}
            </h2>
            {description && (
              <p id={descId} className="meta">
                {description}
              </p>
            )}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <IconX size={17} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
