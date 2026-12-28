import { useState } from "react";
import { Eye, EyeOff, KeyRound, RefreshCw, Shield } from "lucide-react";
import { api, formatTime, type KeysResponse, type MasqueFull, type WgFull } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { InputCopy } from "@/components/ui/input-copy";
import { Panel } from "@/components/panels";
import { pageClass } from "@/components/layout-classes";
import { ConfirmDialog, CopyIconButton, DL, Empty, Notice, PageHead, StatusBadge } from "@/components/shared";
import { toast } from "@/components/toast";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";

function SecretKeyRow({ label, value }: { label: string; value?: string }) {
  const [revealed, setRevealed] = useState(false);
  if (!value) {
    return (
      <div className="grid gap-1">
        <span className={cn("text-muted-foreground", typeClass("caption"))}>{label}</span>
        <div className="rounded-lg border border-border bg-secondary px-3 py-2 font-mono text-xs text-muted-foreground">
          未注册
        </div>
      </div>
    );
  }
  const masked = `${value.slice(0, 8)}${"•".repeat(20)}${value.slice(-6)}`;
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={cn("text-muted-foreground", typeClass("caption"))}>{label}</span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-compact"
            aria-label={revealed ? "隐藏私钥" : "显示私钥"}
            onClick={() => setRevealed((v) => !v)}
          >
            {revealed ? <EyeOff /> : <Eye />}
          </Button>
          <CopyIconButton text={value} label={`复制${label}`} />
        </div>
      </div>
      <div className="break-all rounded-lg border border-border bg-secondary px-3 py-2 font-mono text-xs text-ink-2">
        {revealed ? value : masked}
      </div>
    </div>
  );
}

function WgCard({ wg }: { wg: WgFull | null }) {
  return (
    <Panel
      title="WireGuard (AmneziaWG)"
      actions={
        <div className="flex items-center gap-1.5">
          {wg?.warpPlus && (
            <StatusBadge tone="blue" dot={false}>
              WARP+ {wg.accountType === "unlimited" ? "Unlimited" : ""}
            </StatusBadge>
          )}
          <StatusBadge tone={wg ? "green" : "amber"}>{wg ? "已注册" : "未注册"}</StatusBadge>
        </div>
      }
    >
      {!wg ? (
        <Empty icon={<KeyRound />} text="尚未写入 WireGuard 凭证。" />
      ) : (
        <div className="flex flex-col gap-4">
          <DL
            cols={2}
            items={[
              ["设备 ID", <span className="mono">{wg.deviceId}</span>, true],
              ["内网 IPv4", <span className="mono">{wg.addressV4 || "—"}</span>],
              ["内网 IPv6", <span className="mono">{wg.addressV6 || "—"}</span>],
              ["Reserved", <span className="mono">{Array.isArray(wg.reserved) ? `[${wg.reserved.join(", ")}]` : "—"}</span>],
              ["注册时间", formatTime(wg.ts)],
            ]}
          />
          <div className="grid gap-3 border-t border-border pt-4">
            <InputCopy label="公钥 (Public Key)" value={wg.publicKey} variant="button" wrap />
            <SecretKeyRow label="私钥 (Private Key)" value={wg.privateKey} />
          </div>
        </div>
      )}
    </Panel>
  );
}

function MasqueCard({ masque }: { masque: MasqueFull | null }) {
  return (
    <Panel
      title="MASQUE (H2 / H3)"
      actions={
        <div className="flex items-center gap-1.5">
          {masque?.warpPlus && (
            <StatusBadge tone="blue" dot={false}>
              WARP+ {masque.accountType === "unlimited" ? "Unlimited" : ""}
            </StatusBadge>
          )}
          <StatusBadge tone={masque ? "green" : "amber"}>{masque ? "已注册" : "未注册"}</StatusBadge>
        </div>
      }
    >
      {!masque ? (
        <Empty icon={<Shield />} text="尚未写入 MASQUE 凭证。" />
      ) : (
        <div className="flex flex-col gap-4">
          <DL
            cols={2}
            items={[
              ["设备 ID", <span className="mono">{masque.deviceId}</span>, true],
              ["内网 IPv4", <span className="mono">{masque.addressV4 || "—"}</span>],
              ["内网 IPv6", <span className="mono">{masque.addressV6 || "—"}</span>],
              ["边缘节点", <span className="mono">{masque.serverV4 || "—"}</span>],
              ["注册时间", formatTime(masque.ts)],
            ]}
          />
          <div className="grid gap-3 border-t border-border pt-4">
            <InputCopy label="服务端公钥 (Peer Public Key)" value={masque.publicKey} variant="button" wrap />
            <SecretKeyRow label="私钥 (P-256 SEC1)" value={masque.privateKey} />
          </div>
        </div>
      )}
    </Panel>
  );
}

export function CredentialsSection({
  keys,
  loading,
  onRefresh,
  onLog,
}: {
  keys: KeysResponse | null;
  loading: boolean;
  onRefresh: () => void;
  onLog: (msg: string, level?: "info" | "ok" | "warn" | "err") => void;
}) {
  const [confirmInit, setConfirmInit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const handleReinit = async () => {
    setBusy(true);
    setRegError(null);
    try {
      onLog("开始通过已配置的 REG_PROXIES 重新注册凭证…", "info");
      await api.reg("wg");
      await api.reg("masque");
      toast("凭证已重新注册并写入 KV。");
      onLog("WireGuard 与 MASQUE 凭证重新注册成功", "ok");
      setConfirmInit(false);
      onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "注册失败";
      setRegError(msg);
      onLog(`重新注册失败：${msg}`, "err");
      setConfirmInit(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={pageClass}>
      <PageHead
        title="WARP 凭证"
        actions={
          <Button variant="secondary" size="compact" leadingIcon={RefreshCw} loading={loading} onClick={onRefresh}>
            刷新凭证
          </Button>
        }
      />

      {regError && (
        <Notice status="error">
          <div>{regError}</div>
        </Notice>
      )}

      <div className="grid gap-[22px] min-[1100px]:grid-cols-2">
        <WgCard wg={keys?.wg ?? null} />
        <MasqueCard masque={keys?.masque ?? null} />
      </div>

      <Panel title="凭证维护说明">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className={cn("max-w-2xl text-muted-foreground", typeClass("body"))}>
            本实例已禁用内置第三方注册反代，凭证通过本机直连 Cloudflare 官方接口注册并写入你自己的 KV 存储。
            如需在线重新注册，请先在 Worker 环境变量中配置自己的 <code className="mono">REG_PROXIES</code>。
          </p>
          <Button variant="secondary" size="compact" onClick={() => setConfirmInit(true)}>
            在线重新注册
          </Button>
        </div>
      </Panel>

      <ConfirmDialog
        open={confirmInit}
        title="确认在线重新注册 WARP 凭证？"
        lines={[
          "此操作会覆盖当前 KV 中的 WireGuard 与 MASQUE 设备凭证（会丢失现有 WARP+ 绑定，需要重新绑定 License Key）。",
          "需要你已为 Worker 配置了自定义的 REG_PROXIES 环境变量，否则会提示未配置注册反代。",
        ]}
        confirmLabel="继续注册"
        danger
        busy={busy}
        onConfirm={handleReinit}
        onClose={() => setConfirmInit(false)}
      />
    </div>
  );
}
