import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Adapted from https://reui.io/components/input/c-input-19
export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, "type">>(
  ({ className, disabled, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const label = visible ? "隐藏密码" : "显示密码";
    const Icon = visible ? EyeOff : Eye;
    return (
      <div className="relative min-w-0">
        <Input {...props} ref={ref} disabled={disabled} type={visible ? "text" : "password"} className={cn("pe-10", className)} />
        <Tooltip content={label}>
          <Button
            type="button"
            variant="ghost"
            size="icon-compact"
            aria-label={label}
            aria-controls={props.id}
            disabled={disabled}
            className="absolute end-1 top-1/2 -translate-y-1/2"
            onClick={() => setVisible((value) => !value)}
          >
            <Icon aria-hidden="true" />
          </Button>
        </Tooltip>
      </div>
    );
  },
);
PasswordInput.displayName = "PasswordInput";
