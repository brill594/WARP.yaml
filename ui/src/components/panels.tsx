import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { fontWeights } from "@/lib/font-weight";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";
import { actionsClass } from "./layout-classes";

export function Panel({ title, actions, children, flush, id, className, style }: {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  id?: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Card
      id={id}
      style={style}
      className={cn(
        "gap-0 rounded-xl border border-border bg-card",
        flush
          ? "overflow-hidden p-0 pb-0 [&>[data-slot=panel-heading]+[data-slot=empty]]:border-t"
          : "px-4 py-[18px] min-[601px]:p-5",
        className,
      )}
    >
      {(title || actions) && (
        <div
          data-slot="panel-heading"
          className={cn("flex flex-wrap items-center justify-between", flush ? "min-h-11 gap-x-2 gap-y-1 px-3 py-2" : "mb-4 gap-x-4 gap-y-2")}
        >
          {title && <h2 className={cn("flex min-w-0 flex-wrap items-center gap-2", typeClass("title"))} style={{ fontVariationSettings: fontWeights.semibold }}>{title}</h2>}
          {actions && <div className={cn("ms-auto", actionsClass)}>{actions}</div>}
        </div>
      )}
      {children}
    </Card>
  );
}

export function TableViewport({ wide, className, ...props }: ComponentPropsWithoutRef<"div"> & { wide?: boolean }) {
  return (
    <div
      data-slot="table-viewport"
      className={cn(
        "@container max-w-full overflow-x-auto [--table-view-w:100cqw] [scrollbar-color:var(--input)_transparent] [scrollbar-width:thin] [&_th]:whitespace-nowrap [&_td]:align-middle [&_td_strong]:font-semibold [&_td_strong]:text-foreground [&_td_small]:mt-0.5 [&_td_small]:block [&_td_small]:text-[11px] [&_td_small]:text-muted-foreground",
        wide && "[&_table]:min-w-[720px]",
        className,
      )}
      {...props}
    />
  );
}
