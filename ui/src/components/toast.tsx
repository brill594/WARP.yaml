import { CircleCheck } from "lucide-react";
import { Toaster, toast as notify } from "sonner";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";

export function toast(text: string) {
  notify.success(text);
}

export function Toasts() {
  const { container } = useShape();
  return (
    <Toaster
      position="top-center"
      containerAriaLabel="通知"
      offset={16}
      mobileOffset={{ left: 12, right: 12, top: "max(12px, env(safe-area-inset-top))" }}
      gap={8}
      style={{ zIndex: "calc(var(--z-tooltip) + 10)", fontFamily: "var(--font-sans)" }}
      icons={{ success: <CircleCheck size={16} strokeWidth={1.75} aria-hidden="true" /> }}
      toastOptions={{
        unstyled: true,
        style: { fontVariationSettings: fontWeights.normal },
        classNames: {
          toast: cn("flex w-full items-start gap-2 bg-surface-4 px-3 py-2.5 text-foreground shadow-surface-4", container, typeClass("body")),
          icon: "mt-0.5 flex size-4 shrink-0 items-center justify-center text-[color:color-mix(in_oklab,var(--success)_75%,var(--foreground))]",
          content: "min-w-0 flex-1",
          title: "[overflow-wrap:anywhere]",
        },
      }}
    />
  );
}
