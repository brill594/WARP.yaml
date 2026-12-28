import { cloneElement, isValidElement, useId, useState, type ReactNode } from "react";
import { Check, Copy, Inbox } from "lucide-react";
import { Badge as FluidBadge } from "@/components/ui/badge";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card, CardGroup } from "@/components/ui/card";
import { Dialog as FluidDialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field as FluidField, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Tooltip } from "@/components/ui/tooltip";
import { fontWeights } from "@/lib/font-weight";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";
import { copyToClipboard } from "@/lib/api";
import { actionsClass, headingRowClass, headingTextClass, statsGridClass } from "./layout-classes";

export type Tone = "gray" | "green" | "blue" | "red" | "amber" | "accent";

export function StatusBadge({ tone = "gray", dot = true, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <FluidBadge color={tone} variant={dot ? "dot" : "ghost"} size="compact">
      {children}
    </FluidBadge>
  );
}

export function Notice({ status, children, className }: { status: "info" | "success" | "warning" | "error"; children: ReactNode; className?: string }) {
  return (
    <Banner status={status} contrast="low">
      <div className={cn("col-start-2 row-start-1 min-w-0", typeClass("body"), className)}>{children}</div>
    </Banner>
  );
}

export function PageHead({ title, meta, actions }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <div className={headingRowClass}>
      <div className={headingTextClass}>
        <h1 className={cn("wrap-anywhere", typeClass("display"))} style={{ fontVariationSettings: fontWeights.bold }}>
          {title}
        </h1>
        {meta && <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className={cn("max-[600px]:ms-auto", actionsClass)}>{actions}</div>}
    </div>
  );
}

export function Stats({ items }: { items: { label: string; value: ReactNode; sub?: ReactNode; text?: boolean }[] }) {
  return (
    <CardGroup className={statsGridClass} columns={4} border="outlined" separated>
      {items.map((s) => (
        <Card key={s.label} className="gap-1 rounded-xl border border-border px-4 py-3.5">
          <div className={cn("text-muted-foreground", typeClass("caption"))}>{s.label}</div>
          <strong
            className={cn("tabular-nums", typeClass(s.text ? "title" : "display"))}
            style={{ fontVariationSettings: s.text ? fontWeights.semibold : fontWeights.bold }}
          >
            {s.value}
          </strong>
          {s.sub && <small className={cn("text-muted-foreground", typeClass("caption"))}>{s.sub}</small>}
        </Card>
      ))}
    </CardGroup>
  );
}

export function DL({ items, cols }: { items: [string, ReactNode, boolean?][]; cols?: 2 | 3 }) {
  return (
    <dl
      className={cn(
        "m-0 grid grid-cols-1 gap-x-6 gap-y-4 min-[601px]:grid-cols-2",
        cols === 3 && "min-[1201px]:grid-cols-3",
      )}
    >
      {items.map(([k, v, wide]) => (
        <div key={k} className={cn("min-w-0", wide && "col-span-full")}>
          <dt className="mb-1 text-[11.5px] text-muted-foreground">{k}</dt>
          <dd className="m-0 wrap-anywhere text-[13px] text-ink-2">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ icon, text, children }: { icon?: ReactNode; text: string; children?: ReactNode }) {
  return (
    <div data-slot="empty" className="px-4 py-10 text-center text-muted-foreground">
      <div
        className="mx-auto mb-3 grid size-11 place-items-center rounded-full border border-border bg-secondary [&>svg]:size-5"
        aria-hidden="true"
      >
        {icon ?? <Inbox />}
      </div>
      <p className={typeClass("body")}>{text}</p>
      {children}
    </div>
  );
}

export function Field({
  label,
  error,
  optional,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string | null;
  optional?: boolean;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const control = isValidElement<{ id?: string; "aria-invalid"?: boolean }>(children) ? children : null;
  const controlId = control?.props.id ?? `${id}-control`;
  return (
    <FluidField className={cn("mb-3.5 min-w-0", className)} data-invalid={!!error || undefined}>
      <FieldLabel id={id} htmlFor={control ? controlId : undefined}>
        {label}
        {optional && <span className={cn("ml-1.5 text-muted-foreground", typeClass("caption"))}>选填</span>}
      </FieldLabel>
      {control ? cloneElement(control, { id: controlId, "aria-invalid": !!error || control.props["aria-invalid"] }) : children}
      {hint && !error && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </FluidField>
  );
}

export function CopyIconButton({ text, label = "复制" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };
  return (
    <Tooltip content={copied ? "已复制" : label}>
      <Button type="button" variant="ghost" size="icon-compact" aria-label={copied ? "已复制" : label} onClick={onCopy}>
        {copied ? <Check /> : <Copy />}
      </Button>
    </Tooltip>
  );
}

export function ConfirmDialog({
  open,
  title,
  lines,
  confirmLabel,
  danger,
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: ReactNode;
  lines: string[];
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <FluidDialog open onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
      <DialogContent size="sm" showCloseButton={!busy} aria-describedby={undefined}>
        <DialogHeader className="pr-8">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5 text-[13px] text-ink-2">
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            取消
          </Button>
          <Button variant={danger ? "destructive" : "primary"} onClick={onConfirm} loading={busy}>
            {busy ? `${confirmLabel}中` : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </FluidDialog>
  );
}
