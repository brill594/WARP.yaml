import { useCallback, useEffect, useState } from "react";
import { Gauge, KeyRound, Link2, LogOut, Moon, ScrollText, Sun, type LucideIcon } from "lucide-react";
import { api, ApiError, type KeysResponse, type NodeStats, type StatusResponse } from "@/lib/api";
import { useTheme } from "@/lib/theme";
import { LoginPage } from "@/pages/LoginPage";
import { OverviewSection } from "@/pages/OverviewSection";
import { CredentialsSection } from "@/pages/CredentialsSection";
import { ChainSection } from "@/pages/ChainSection";
import { LogsSection, type LogEntry } from "@/pages/LogsSection";
import { Toasts, toast } from "@/components/toast";
import { SidebarInsetTopbar } from "@/components/sidebar-app/inset-topbar";
import { SidebarUserFooter } from "@/components/sidebar-app/user-footer";
import { SidebarWorkspaceHeader, WorkspaceTile } from "@/components/sidebar-app/workspace-header";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from "@/components/ui/breadcrumb";
import { DropdownSeparator } from "@/components/ui/dropdown";
import { MenuItem } from "@/components/ui/menu-item";
import { Skeleton } from "@/components/ui/skeleton";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";

type SectionId = "overview" | "credentials" | "chain" | "logs";

const NAV_ITEMS: { id: SectionId; label: string; icon: LucideIcon }[] = [
  { id: "overview", label: "概览与订阅", icon: Gauge },
  { id: "credentials", label: "WARP 凭证", icon: KeyRound },
  { id: "chain", label: "链式代理", icon: Link2 },
  { id: "logs", label: "运行日志", icon: ScrollText },
];

function ConsoleSidebar({
  active,
  onSelect,
  theme,
  onToggleTheme,
  onLogout,
}: {
  active: SectionId;
  onSelect: (id: SectionId) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  const { setOpenMobile } = useSidebar();
  const pick = (id: SectionId) => {
    onSelect(id);
    setOpenMobile(false);
  };

  return (
    <Sidebar variant="inset">
      <SidebarHeader>
        <SidebarWorkspaceHeader name="WARP.yaml" tile={<WorkspaceTile>W</WorkspaceTile>} />
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="主要导航" className="flex h-full flex-col justify-between gap-4">
          <SidebarGroup>
            <SidebarGroupLabel>控制台</SidebarGroupLabel>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    icon={item.icon}
                    isActive={active === item.id}
                    onClick={() => pick(item.id)}
                  >
                    {item.label}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </nav>
      </SidebarContent>
      <SidebarFooter>
        <SidebarUserFooter
          name="管理员"
          avatar={
            <span
              aria-hidden="true"
              className={cn(
                "grid size-5 place-items-center rounded-full bg-foreground text-background",
                typeClass("micro", "compact"),
              )}
            >
              A
            </span>
          }
          menu={
            <>
              <MenuItem
                index={0}
                icon={theme === "dark" ? Sun : Moon}
                label={theme === "dark" ? "切换到日间模式" : "切换到夜间模式"}
                onSelect={() => {
                  onToggleTheme();
                  setOpenMobile(false);
                }}
              />
              <DropdownSeparator />
              <MenuItem
                index={1}
                icon={LogOut}
                label="退出登录"
                onSelect={() => {
                  setOpenMobile(false);
                  onLogout();
                }}
              />
            </>
          }
        />
      </SidebarFooter>
    </Sidebar>
  );
}

export function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const [auth, setAuth] = useState<"checking" | "unauth" | "authed">("checking");
  const [section, setSection] = useState<SectionId>("overview");
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [stats, setStats] = useState<NodeStats | null>(null);
  const [keys, setKeys] = useState<KeysResponse | null>(null);
  const [version, setVersion] = useState("");
  const [subUrl, setSubUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const addLog = useCallback((msg: string, level: LogEntry["level"] = "info") => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), ts: Date.now(), level, msg }, ...prev].slice(0, 300));
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const st = await api.status();
      setStatus(st);
      setAuth("authed");
      if (window.location.pathname === "/" || window.location.pathname === "/index.html") {
        window.history.replaceState(null, "", "/admin/");
      }

      const [subRes, keysRes, statsRes, verRes] = await Promise.allSettled([
        api.subtoken(),
        api.keys(),
        api.stats(),
        api.version(),
      ]);

      if (subRes.status === "fulfilled") setSubUrl(subRes.value.subUrl);
      if (keysRes.status === "fulfilled") setKeys(keysRes.value);
      if (statsRes.status === "fulfilled") setStats(statsRes.value);
      if (verRes.status === "fulfilled") setVersion(verRes.value.Version);

      addLog("已刷新实例状态与凭证信息", "ok");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuth("unauth");
        if (window.location.pathname.startsWith("/admin")) {
          window.history.replaceState(null, "", "/");
        }
      } else {
        addLog(`加载状态失败：${err instanceof Error ? err.message : String(err)}`, "err");
      }
    } finally {
      setLoading(false);
    }
  }, [addLog]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      /* ignore */
    }
    setAuth("unauth");
    setStatus(null);
    setKeys(null);
    setSubUrl("");
    window.history.replaceState(null, "", "/");
    toast("已退出登录。");
  };

  if (auth === "checking") {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background p-6">
        <div className="flex w-full max-w-sm flex-col gap-3">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-24 w-full" />
        </div>
        <Toasts />
      </div>
    );
  }

  if (auth === "unauth") {
    return (
      <>
        <LoginPage
          theme={theme}
          onToggleTheme={toggleTheme}
          onSuccess={() => {
            addLog("管理员登录成功", "ok");
            loadDashboard();
          }}
        />
        <Toasts />
      </>
    );
  }

  const activeNav = NAV_ITEMS.find((i) => i.id === section) ?? NAV_ITEMS[0];

  return (
    <>
      <SidebarProvider peek="hover" persist={false} className="bg-background">
        <ConsoleSidebar
          active={section}
          onSelect={setSection}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLogout={handleLogout}
        />
        <SidebarInset>
          <SidebarInsetTopbar>
            <Breadcrumb aria-label="当前位置" className="min-w-0 flex-1">
              <BreadcrumbList className="m-0 list-none p-0">
                <BreadcrumbItem>
                  <BreadcrumbPage>{activeNav.label}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </SidebarInsetTopbar>

          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 min-[601px]:px-6 min-[901px]:px-8 min-[901px]:py-7">
            {section === "overview" && (
              <OverviewSection
                status={status}
                stats={stats}
                version={version}
                subUrl={subUrl}
                loading={loading}
                onRefresh={loadDashboard}
                onSubUrlChange={setSubUrl}
                onLog={addLog}
              />
            )}
            {section === "credentials" && (
              <CredentialsSection keys={keys} loading={loading} onRefresh={loadDashboard} onLog={addLog} />
            )}
            {section === "chain" && <ChainSection onLog={addLog} />}
            {section === "logs" && <LogsSection logs={logs} onClear={() => setLogs([])} />}
          </main>
        </SidebarInset>
      </SidebarProvider>
      <Toasts />
    </>
  );
}
