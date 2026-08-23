"use client";

import { ActionModal } from "@/components/ui/action-modal";

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  loading = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ActionModal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      tone={danger ? "warning" : "info"}
      showCloseButton={false}
      actions={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={loading}>Hủy</button>
          <button type="button" className={`btn ${danger ? "btn-danger-solid" : "btn-primary"}`} onClick={onConfirm} disabled={loading}>
            {loading ? "Đang xử lý..." : confirmLabel}
          </button>
        </>
      }
    />
  );
}
