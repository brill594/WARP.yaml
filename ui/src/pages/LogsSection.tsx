import { Copy, Trash2 } from "lucide-react";
import { copyToClipboard } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/panels";
import { pageClass } from "@/components/layout-classes";
import { Empty, PageHead, StatusBadge } from "@/components/shared";
import { toast } from "@/components/toast";
import { cn } from "@/lib/utils";

export interface LogEntry {
  id: number;
  ts: number;
  level: "info" | "ok" | "warn" | "err";
  msg: string;
}

const LEVEL_TONE = {
  info: ["INFO", "gray"],
  ok: ["OK", "green"],
  warn: ["WARN", "amber"],
  err: ["ERR", "red"],
} as const;

function fmtClock(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function LogsSection({
  logs,
  onClear,
}: {
  logs: LogEntry[];
  onClear: () => void;
}) {
  const handleCopy = async () => {
    const text = logs.map((l) => `[${fmtClock(l.ts)}] [${LEVEL_TONE[l.level][0]}] ${l.msg}`).join("\n");
    if (!text) return;
    const ok = await copyToClipboard(text);
    toast(ok ? "日志已复制。" : "复制失败。");
  };

  return (
    <div className={pageClass}>
      <PageHead
        title="运行日志"
        actions={
          <>
            <Button variant="secondary" size="compact" leadingIcon={Copy} disabled={logs.length === 0} onClick={handleCopy}>
              复制日志
            </Button>
            <Button variant="ghost" size="compact" leadingIcon={Trash2} disabled={logs.length === 0} onClick={onClear}>
              清空
            </Button>
          </>
        }
      />

      <Panel title={`控制台活动记录（${logs.length} 条）`} flush>
        {logs.length === 0 ? (
          <Empty text="暂无运行日志。" />
        ) : (
          <div className="max-h-[540px] divide-y divide-border overflow-y-auto border-t border-border font-mono text-xs">
            {logs.map((entry) => {
              const [label, tone] = LEVEL_TONE[entry.level];
              return (
                <div key={entry.id} className="flex items-start gap-3 px-4 py-2.5">
                  <span className="shrink-0 tabular-nums text-muted-foreground">{fmtClock(entry.ts)}</span>
                  <StatusBadge tone={tone} dot={false}>
                    {label}
                  </StatusBadge>
                  <span className={cn("min-w-0 flex-1 break-words text-ink-2")}>{entry.msg}</span>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
