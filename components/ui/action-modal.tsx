"use client";

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

type ModalTone = "success" | "error" | "warning" | "info";

export function ActionModal({
  open,
  title,
  description,
  tone = "info",
  onClose,
  children,
  actions,
  closeLabel = "Đóng",
  showCloseButton = true,
}: {
  open: boolean;
  title: string;
  description?: string;
  tone?: ModalTone;
  onClose: () => void;
  children?: ReactNode;
  actions?: ReactNode;
  closeLabel?: string;
  showCloseButton?: boolean;
}) {
  if (!open) return null;

  const Icon = tone === "success" ? CheckCircle2 : tone === "error" ? XCircle : tone === "warning" ? AlertTriangle : Info;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="action-modal" role="dialog" aria-modal="true" aria-labelledby="action-modal-title">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
          <X size={20} />
        </button>
        <div className={`modal-icon modal-icon-${tone}`}><Icon size={34} strokeWidth={2.4} /></div>
        <h2 id="action-modal-title" className="modal-title">{title}</h2>
        {description ? <p className="modal-description">{description}</p> : null}
        {children ? <div className="modal-content">{children}</div> : null}
        <div className="modal-actions">
          {actions}
          {showCloseButton ? <button type="button" className="btn btn-primary modal-primary" onClick={onClose}>{closeLabel}</button> : null}
        </div>
      </section>
    </div>
  );
}
