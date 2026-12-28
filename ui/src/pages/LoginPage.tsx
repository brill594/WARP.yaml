import { useEffect, useId, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { api, ApiError, type NodeStats } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/PasswordInput";
import { Notice } from "@/components/shared";
import { type ThemeMode } from "@/lib/theme";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";

export function LoginPage({
  onSuccess,
  theme,
  onToggleTheme,
}: {
  onSuccess: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}) {
  const passwordId = useId();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<NodeStats | null>(null);

  useEffect(() => {
    api.stats().then(setStats).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError("请输入管理员密码。");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      onSuccess();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("密码错误，请重新输入。");
      } else {
        setError(err instanceof Error ? err.message : "登录失败，请稍后重试。");
      }
      setBusy(false);
    }
  };

  const brand = (
    <span className="flex min-w-0 items-center gap-x-2.5 text-foreground">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground font-mono text-sm font-semibold text-background"
      >
        W
      </span>
      <span className="min-w-0">
        <strong className={cn("block truncate font-semibold", typeClass("body"))}>WARP.yaml</strong>
        <small className={cn("block truncate text-muted-foreground", typeClass("caption"))}>订阅控制台</small>
      </span>
    </span>
  );

  return (
    <div className="auth">
      <aside className="auth-intro">
        <div className="flex items-center justify-between gap-3">
          {brand}
          <Button
            type="button"
            variant="ghost"
            size="icon-compact"
            aria-label={theme === "dark" ? "切换到日间模式" : "切换到夜间模式"}
            onClick={onToggleTheme}
          >
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </div>

        <div className="story">
          <div className={cn("eyebrow", typeClass("caption"))}>
            <span className="dot on" />
            Cloudflare Workers · Mihomo
          </div>
          <h1>WARP 订阅控制台</h1>
          <p className="lead">
            统一管理 WireGuard 与 MASQUE 凭证、订阅链接分发与链式落地代理。所有凭据仅存储于你自己的 Cloudflare KV。
          </p>
          <dl className="auth-facts">
            <div>
              <dt>节点规模</dt>
              <dd className="tabular-nums">{stats ? `${stats.total} 个节点` : "加载中…"}</dd>
            </div>
            <div>
              <dt>协议支持</dt>
              <dd>
                <ul className="auth-topics">
                  <li className="border border-border text-xs">
                    AmneziaWG {stats ? `· ${stats.AmneziaWG}` : ""}
                  </li>
                  <li className="border border-border text-xs">
                    MASQUE H2 {stats ? `· ${stats.MASQUE_H2}` : ""}
                  </li>
                  <li className="border border-border text-xs">
                    MASQUE H3 {stats ? `· ${stats.MASQUE_H3}` : ""}
                  </li>
                </ul>
              </dd>
            </div>
            <div>
              <dt>客户端</dt>
              <dd>mihomo / Clash Meta / Shadowrocket</dd>
            </div>
          </dl>
        </div>

        <div className={cn("foot", typeClass("caption"))}>私有实例 · 仅限管理员访问</div>
      </aside>

      <div className="auth-side">
        <div className="auth-card">
          <div className="mobile-brand flex items-center justify-between gap-3">
            {brand}
            <Button
              type="button"
              variant="ghost"
              size="icon-compact"
              aria-label={theme === "dark" ? "切换到日间模式" : "切换到夜间模式"}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? <Sun /> : <Moon />}
            </Button>
          </div>
          <h2>管理员登录</h2>
          {error && (
            <Notice status="error">
              <div>{error}</div>
            </Notice>
          )}
          <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
            <div className="grid gap-1.5 text-sm">
              <label htmlFor={passwordId} className="font-medium">
                管理员密码
              </label>
              <PasswordInput
                id={passwordId}
                autoFocus
                value={password}
                disabled={busy}
                placeholder="请输入管理员密码"
                autoComplete="current-password"
                aria-invalid={!!error}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
              />
            </div>
            <Button type="submit" variant="primary" className="mt-1 w-full" loading={busy}>
              {busy ? "正在验证…" : "登录并进入面板"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
