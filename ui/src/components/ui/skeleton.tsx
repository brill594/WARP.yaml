import { useState, type ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// HextaUI Skeleton, adapted to the existing Fluid tokens and Radix project.
// https://hextaui.com/r/skeleton.json
const skeletonVariants = cva(
  "relative overflow-hidden rounded-md bg-hover motion-safe:animate-in motion-safe:fade-in-0 motion-safe:animation-duration-300 motion-safe:fill-mode-backwards motion-safe:[animation-delay:var(--skeleton-delay,150ms)] rtl:[--skeleton-dir:-1]",
  {
    variants: {
      animation: {
        shimmer: "after:pointer-events-none after:absolute after:inset-0 after:[translate:-100%_0] after:bg-linear-to-r after:from-transparent after:via-foreground/8 after:to-transparent motion-safe:after:animate-skeleton-shimmer",
        pulse: "after:pointer-events-none after:absolute after:inset-0 after:bg-background after:opacity-0 motion-safe:after:animate-skeleton-pulse",
        none: "",
      },
    },
    defaultVariants: { animation: "shimmer" },
  },
);

type SkeletonAnimation = NonNullable<VariantProps<typeof skeletonVariants>["animation"]>;
type SkeletonProps = ComponentProps<"div"> & { animation?: SkeletonAnimation; loading?: boolean };

export function Skeleton({ className, animation = "shimmer", loading, children, ...props }: SkeletonProps) {
  const [previous, setPrevious] = useState(loading);
  const [revealed, setRevealed] = useState(false);
  if (loading !== previous) {
    setPrevious(loading);
    setRevealed(previous === true && loading === false);
  }
  const wraps = loading !== undefined;
  const placeholder = !wraps || loading;
  return (
    <div
      {...props}
      data-slot="skeleton"
      data-animation={placeholder ? animation : undefined}
      data-loading={wraps ? String(loading) : undefined}
      aria-hidden={wraps ? undefined : true}
      aria-busy={loading || undefined}
      className={cn(wraps && "w-fit max-w-full", placeholder && skeletonVariants({ animation }), !loading && revealed && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:animation-duration-200", className)}
    >
      {wraps ? <div className={cn("contents", loading && "invisible")} inert={loading || undefined} aria-hidden={loading || undefined}>{children}</div> : children}
    </div>
  );
}

export function SkeletonText({ className, lines = 3, animation, ...props }: ComponentProps<"div"> & { lines?: number; animation?: SkeletonAnimation }) {
  const count = Math.max(1, Math.min(50, Math.floor(lines) || 1));
  return (
    <div {...props} data-slot="skeleton-text" aria-hidden="true" className={cn("flex w-full flex-col", className)}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex h-[1lh] items-center">
          <Skeleton animation={animation} className={cn("h-[0.8em] rounded-sm", index === count - 1 ? "w-3/5" : "w-full")} />
        </div>
      ))}
    </div>
  );
}
