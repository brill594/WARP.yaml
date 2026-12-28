import { useMemo, useState } from "react";
import { Download, QrCode, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";
import { api, shortVersion, type NodeStats, type StatusResponse } from "@/lib/api";
import { renderQrSvg } from "@/lib/qr";
import { Button } from "@/components/ui/button";
import { InputCopy } from "@/components/ui/input-copy";
import { Panel } from "@/components/panels";
import { actionsClass, pageClass, twoColumnClass } from "@/components/layout-classes";
import { ConfirmDialog, Notice, PageHead, Stats, StatusBadge } from "@/components/shared";
import { toast } from "@/components/toast";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";

export function OverviewSection({
  status,
  stats,
  version,
  subUrl,
  loading,
  onRefresh,
  onSubUrlChange,
  onLog,
}: {
  status: StatusResponse | null;
  stats: NodeStats | null;
  version: string;
  subUrl: string;
  loading: boolean;
  onRefresh: () => void;
  onSubUrlChange: (url: string) => void;
  onLog: (msg: string, level?: "info" | "ok" | "warn" | "err") => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const readyCount = (status?.wg ? 1 : 0) + (status?.masque ? 1 : 0);
  const hasWarpPlus = Boolean(status?.wg?.warpPlus || status?.masque?.warpPlus);
  const qrSvg = useMemo(() => (subUrl ? renderQrSvg(subUrl, 196) : ""), [subUrl]);

  const handleImportClash = () => {
    if (!subUrl) return;
    window.location.href = `clash://install-config?url=${encodeURIComponent(subUrl)}&name=${encodeURIComponent("WARP.yaml")}`;
    onLog("已触发 Clash / mihomo 订阅导入", "info");
  };

  const handleImportShadowrocket = () => {
    if (!subUrl) return;
    window.location.href = `shadowrocket://add/sub://${window.btoa(subUrl)}`;
    onLog("已触发 Shadowrocket 订阅导入", "info");
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await api.resetSubtoken();
      onSubUrlChange(res.subUrl);
      toast("订阅链接已重置，旧链接已失效。");
      onLog("已重置订阅 Token，生成新的订阅地址", "ok");
      setConfirmReset(false);
      onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "重置失败";
      toast(msg);
      onLog(`重置订阅链接失败：${msg}`, "err");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className={pageClass}>
      <PageHead
        title="概览与订阅"
        meta={
          <>
            <StatusBadge tone={status?.initialized ? "green" : "amber"}>
              {status?.initialized ? "凭证就绪" : "待初始化"}
            </StatusBadge>
            {hasWarpPlus && (
              <StatusBadge tone="blue" dot={false}>
                WARP+ Unlimited
              </StatusBadge>
            )}
          </>
        }
        actions={
          <Button variant="secondary" size="compact" leadingIcon={RefreshCw} loading={loading} onClick={onRefresh}>
            刷新状态
          </Button>
        }
      />

      <Stats
        items={[
          {
            label: "凭证状态",
            value: `${readyCount} / 2`,
            sub: `${status?.wg ? "WG 已就绪" : "WG 缺失"} · ${status?.masque ? "MASQUE 已就绪" : "MASQUE 缺失"}`,
          },
          {
            label: "订阅状态",
            value: status?.initialized ? "可用" : "未就绪",
            sub: status?.subTokenMasked ? `token ${status.subTokenMasked}` : "等待凭证就绪",
            text: true,
          },
          {
            label: "节点规模",
            value: stats ? stats.total : "—",
            sub: stats ? `AWG ${stats.AmneziaWG} · H2 ${stats.MASQUE_H2} · H3 ${stats.MASQUE_H3}` : "读取节点统计…",
          },
          {
            label: "实例版本",
            value: shortVersion(version),
            sub: status?.kv ? "KV 存储正常" : "KV 未绑定",
            text: true,
          },
        ]}
      />

      <div className={twoColumnClass}>
        <Panel
          title="订阅分发"
          actions={
            <StatusBadge tone={subUrl && status?.initialized ? "green" : "gray"}>
              {subUrl && status?.initialized ? "可导入" : "不可用"}
            </StatusBadge>
          }
        >
          <div className="flex flex-col gap-4">
            <InputCopy
              label="订阅地址（自动按客户端 UA 返回 mihomo YAML 或 Shadowrocket 格式）"
              value={subUrl || "尚未生成订阅链接"}
              variant="button"
              wrap
            />

            <div className={actionsClass}>
              <Button variant="primary" leadingIcon={Download} disabled={!subUrl || !status?.initialized} onClick={handleImportClash}>
                导入 Clash / mihomo
              </Button>
              <Button variant="secondary" leadingIcon={Download} disabled={!subUrl || !status?.initialized} onClick={handleImportShadowrocket}>
                导入小火箭
              </Button>
            </div>

            <Notice status="info">
              订阅链接包含访问凭据，请勿公开分享。如果链接泄露，可以随时重置使旧链接立即失效。
            </Notice>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="min-w-0">
                <div className="font-medium text-foreground">重置订阅链接</div>
                <p className={cn("text-muted-foreground", typeClass("caption"))}>
                  生成全新 Token，旧订阅链接会立即返回 404。
                </p>
              </div>
              <Button
                variant="destructive"
                size="compact"
                leadingIcon={RotateCcw}
                disabled={!status?.kv}
                onClick={() => setConfirmReset(true)}
              >
                重置链接
              </Button>
            </div>
          </div>
        </Panel>

        <Panel title="扫码导入">
          <div className="flex flex-col items-center justify-center gap-3 py-2">
            {qrSvg && status?.initialized ? (
              <div
                className="rounded-xl border border-border bg-white p-3 shadow-xs"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <div className="grid size-[220px] place-items-center rounded-xl border border-dashed border-border bg-secondary text-muted-foreground">
                <div className="flex flex-col items-center gap-2">
                  <QrCode className="size-6" />
                  <span className={typeClass("caption")}>凭证就绪后显示二维码</span>
                </div>
              </div>
            )}
            <p className={cn("flex items-center gap-1.5 text-center text-muted-foreground", typeClass("caption"))}>
              <ShieldCheck className="size-3.5" />
              本地纯前端生成二维码，不经过任何外部服务
            </p>
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="确认重置订阅链接？"
        lines={[
          "重置后旧订阅链接会立即失效。",
          "所有已导入的 Clash / mihomo / Shadowrocket 客户端都需要重新导入新链接。",
        ]}
        confirmLabel="重置链接"
        danger
        busy={resetting}
        onConfirm={handleReset}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
