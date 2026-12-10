"use client";

// 거절·정지처럼 사유를 남기는 확인 창. 확인을 누를 때까지 아무것도 보내지 않는다.

import { useState } from "react";

import { AppButton } from "@/components/app-button";
import { AppField } from "@/components/app-field";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const MAX_REASON = 500;

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  initial = "",
  confirmLabel,
  danger = false,
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  initial?: string;
  confirmLabel: string;
  danger?: boolean;
  busy: boolean;
  onConfirm: (reason: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* 열 때마다 새로 그려 지난번에 쓴 사유가 남지 않게 한다. */}
        {open ? (
          <ReasonForm
            title={title}
            description={description}
            label={label}
            placeholder={placeholder}
            initial={initial}
            confirmLabel={confirmLabel}
            danger={danger}
            busy={busy}
            onConfirm={onConfirm}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ReasonForm({
  title,
  description,
  label,
  placeholder,
  initial,
  confirmLabel,
  danger,
  busy,
  onConfirm,
}: {
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  initial: string;
  confirmLabel: string;
  danger: boolean;
  busy: boolean;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState(initial);
  const ready = reason.trim().length > 0;

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !busy) onConfirm(reason.trim());
      }}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>
      <AppField label={label} htmlFor="admin-reason">
        <textarea
          id="admin-reason"
          className="w-full rounded-md border border-input bg-card px-3.5 py-2.5 text-base outline-none hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          rows={3}
          maxLength={MAX_REASON}
          placeholder={placeholder}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </AppField>
      <DialogFooter>
        <DialogClose render={<AppButton variant="outline">취소</AppButton>} />
        <AppButton
          type="submit"
          className={danger ? "bg-destructive hover:bg-destructive/90" : undefined}
          disabled={!ready || busy}
        >
          {confirmLabel}
        </AppButton>
      </DialogFooter>
    </form>
  );
}
