import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Globe, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import {
  api,
  fetchPublicProxyPool,
  type ChainCheckResult,
  type ChainNode,
  type ChainProtocol,
  type PoolProxyItem,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/PasswordInput";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsItem } from "@/components/ui/tabs";
import { Dialog as FluidDialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { Panel, TableViewport } from "@/components/panels";
import { pageClass } from "@/components/layout-classes";
import { ConfirmDialog, CopyIconButton, Empty, Field, Notice, PageHead, StatusBadge } from "@/components/shared";
import { toast } from "@/components/toast";
import { typeClass } from "@/lib/type-scale";
import { cn } from "@/lib/utils";

type TestState =
  | { status: "idle" }
  | { status: "testing" }
  | { status: "ok"; ms: number; ip: string | null; loc: string }
  | { status: "fail"; error: string };

const PROTOCOLS: { value: ChainProtocol; label: string }[] = [
  { value: "socks5", label: "SOCKS5" },
  { value: "http", label: "HTTP" },
  { value: "https", label: "HTTPS" },
];

function formatLocation(r: ChainCheckResult): string {
  const parts = [r.countryCode || r.country, r.city].filter(Boolean);
  return parts.join(" · ");
}

function AddChainDialog({
  open,
  existingKeys,
  onAdded,
  onClose,
  onLog,
}: {
  open: boolean;
  existingKeys: Set<string>;
  onAdded: () => void;
  onClose: () => void;
  onLog: (msg: string, level?: "info" | "ok" | "warn" | "err") => void;
}) {
  const [tab, setTab] = useState(0);

  // Custom proxy form state
  const [name, setName] = useState("");
  const [protocol, setProtocol] = useState<ChainProtocol>("socks5");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("1080");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [checkRes, setCheckRes] = useState<ChainCheckResult | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);

  // Public proxy pool state
  const [poolLoading, setPoolLoading] = useState(false);
  const [poolErr, setPoolErr] = useState<string | null>(null);
  const [pool, setPool] = useState<PoolProxyItem[]>([]);
  const [region, setRegion] = useState("");
  const [onlyUsable, setOnlyUsable] = useState(false);
  const [poolTests, setPoolTests] = useState<Record<string, { state: TestState; verifyToken?: string }>>({});
  const [addingKey, setAddingKey] = useState<string | null>(null);

  const loadPool = useCallback(async () => {
    setPoolLoading(true);
    setPoolErr(null);
    try {
      const items = await fetchPublicProxyPool();
      setPool(items);
      onLog(`已从 GitHub 直连拉取公开代理池（${items.length} 条）`, "ok");
    } catch (err) {
      setPoolErr(err instanceof Error ? err.message : "代理池拉取失败");
    } finally {
      setPoolLoading(false);
    }
  }, [onLog]);

  useEffect(() => {
    if (open && tab === 1 && pool.length === 0 && !poolLoading) {
      loadPool();
    }
  }, [open, tab, pool.length, poolLoading, loadPool]);

  const regions = useMemo(() => {
    const map = new Map<string, { code: string; name: string; count: number }>();
    for (const item of pool) {
      const cur = map.get(item.countryCode);
      if (cur) cur.count += 1;
      else map.set(item.countryCode, { code: item.countryCode, name: item.countryName, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [pool]);

  const visiblePool = useMemo(() => {
    if (!region) return [];
    const list = pool.filter((p) => p.countryCode === region);
    if (!onlyUsable) return list.slice(0, 60);
    return list.filter((p) => poolTests[p.key]?.state.status === "ok").slice(0, 60);
  }, [pool, region, onlyUsable, poolTests]);

  const testPoolItem = async (item: PoolProxyItem) => {
    setPoolTests((prev) => ({ ...prev, [item.key]: { state: { status: "testing" } } }));
    try {
      const res = await api.chainCheck({
        protocol: item.protocol,
        host: item.host,
        port: item.port,
        username: item.username || undefined,
        password: item.password || undefined,
      });
      if (res.success) {
        setPoolTests((prev) => ({
          ...prev,
          [item.key]: {
            state: { status: "ok", ms: res.responseTime, ip: res.ip, loc: formatLocation(res) },
            verifyToken: res.verifyToken,
          },
        }));
      } else {
        setPoolTests((prev) => ({
          ...prev,
          [item.key]: { state: { status: "fail", error: res.error || "不可用" } },
        }));
      }
    } catch (err) {
      setPoolTests((prev) => ({
        ...prev,
        [item.key]: { state: { status: "fail", error: err instanceof Error ? err.message : "测试失败" } },
      }));
    }
  };

  const addPoolItem = async (item: PoolProxyItem) => {
    setAddingKey(item.key);
    try {
      const tested = poolTests[item.key];
      await api.chainAdd({
        source: "cm",
        baseName: item.countryName || item.countryCode,
        protocol: item.protocol,
        host: item.host,
        port: item.port,
        username: item.username || undefined,
        password: item.password || undefined,
        verifyToken: tested?.verifyToken,
      });
      toast(`已添加 ${item.host}:${item.port}`);
      onLog(`已从代理池添加节点 ${item.protocol}://${item.host}:${item.port}`, "ok");
      onAdded();
    } catch (err) {
      toast(err instanceof Error ? err.message : "添加失败");
    } finally {
      setAddingKey(null);
    }
  };

  const validateCustom = () => {
    const p = Number(port);
    if (!name.trim()) return "请输入节点名称。";
    if (!host.trim()) return "请输入代理服务器地址。";
    if (!Number.isInteger(p) || p < 1 || p > 65535) return "端口必须是 1-65535 的整数。";
    if ((username.trim() && !password) || (!username.trim() && password)) {
      return "用户名和密码需同时填写或同时留空。";
    }
    return null;
  };

  const handleCheckCustom = async () => {
    const err = validateCustom();
    if (err) {
      setFormErr(err);
      return;
    }
    setFormErr(null);
    setChecking(true);
    setCheckRes(null);
    try {
      const res = await api.chainCheck({
        protocol,
        host: host.trim(),
        port: Number(port),
        username: username.trim() || undefined,
        password: password || undefined,
      });
      setCheckRes(res);
      if (res.success) {
        onLog(`链式代理验证通过：${host.trim()}:${port} (${res.responseTime}ms)`, "ok");
      } else {
        onLog(`链式代理验证失败：${res.error || "未知原因"}`, "warn");
      }
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : "验证请求失败");
    } finally {
      setChecking(false);
    }
  };

  const handleSaveCustom = async () => {
    const err = validateCustom();
    if (err) {
      setFormErr(err);
      return;
    }
    setFormErr(null);
    setSaving(true);
    try {
      await api.chainAdd({
        source: "custom",
        name: name.trim(),
        protocol,
        host: host.trim(),
        port: Number(port),
        username: username.trim() || undefined,
        password: password || undefined,
        verifyToken: checkRes?.success ? checkRes.verifyToken : undefined,
      });
      toast(`已添加节点「${name.trim()}」`);
      onLog(`已添加自定义链式节点「${name.trim()}」`, "ok");
      setName("");
      setHost("");
      setPort("1080");
      setUsername("");
      setPassword("");
      setCheckRes(null);
      onAdded();
      onClose();
    } catch (e) {
      setFormErr(e instanceof Error ? e.message : "添加失败");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <FluidDialog open onOpenChange={(next) => { if (!next && !saving) onClose(); }}>
      <DialogContent size="lg" className="max-h-[calc(100dvh-2rem)] overflow-y-auto" aria-describedby={undefined}>
        <DialogHeader className="pr-8">
          <DialogTitle>添加链式代理</DialogTitle>
        </DialogHeader>

        <div className="mb-4">
          <Tabs selectedIndex={tab} onSelect={setTab} size="compact" aria-label="添加方式">
            <TabsItem index={0} label="自定义代理" />
            <TabsItem index={1} label="公开代理池" />
          </Tabs>
        </div>

        {tab === 0 ? (
          <div className="flex flex-col gap-1">
            {formErr && (
              <div className="mb-3">
                <Notice status="error">{formErr}</Notice>
              </div>
            )}
            <Field label="节点名称" hint="用于订阅配置中区分该落地节点">
              <Input
                value={name}
                placeholder="例如：日本家宽-1"
                onChange={(e) => {
                  setName(e.target.value);
                  setFormErr(null);
                }}
              />
            </Field>
            <div className="grid gap-3 min-[560px]:grid-cols-[130px_minmax(0,1fr)_100px]">
              <Field label="协议">
                <Select
                  value={protocol}
                  onValueChange={(v) => {
                    setProtocol(v as ChainProtocol);
                    setCheckRes(null);
                  }}
                >
                  <SelectTrigger placeholder="协议" />
                  <SelectContent>
                    {PROTOCOLS.map((p, idx) => (
                      <SelectItem key={p.value} index={idx} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="服务器地址">
                <Input
                  value={host}
                  placeholder="IP 或域名"
                  onChange={(e) => {
                    setHost(e.target.value);
                    setCheckRes(null);
                  }}
                />
              </Field>
              <Field label="端口">
                <Input
                  type="number"
                  min={1}
                  max={65535}
                  value={port}
                  onChange={(e) => {
                    setPort(e.target.value);
                    setCheckRes(null);
                  }}
                />
              </Field>
            </div>
            <div className="grid gap-3 min-[560px]:grid-cols-2">
              <Field label="用户名" optional>
                <Input
                  value={username}
                  autoComplete="off"
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setCheckRes(null);
                  }}
                />
              </Field>
              <Field label="密码" optional>
                <PasswordInput
                  value={password}
                  autoComplete="new-password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setCheckRes(null);
                  }}
                />
              </Field>
            </div>

            {checkRes && (
              <div className="mb-2">
                <Notice status={checkRes.success ? "success" : "error"}>
                  {checkRes.success
                    ? `验证通过 · 出口 ${checkRes.ip || "—"} ${formatLocation(checkRes) ? `(${formatLocation(checkRes)})` : ""} · ${checkRes.responseTime} ms`
                    : `验证失败：${checkRes.error || "连接超时"}`}
                </Notice>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={onClose} disabled={saving}>
                取消
              </Button>
              <Button variant="secondary" leadingIcon={ShieldCheck} loading={checking} onClick={handleCheckCustom}>
                可用性验证
              </Button>
              <Button variant="primary" loading={saving} disabled={!checkRes?.success} onClick={handleSaveCustom}>
                添加节点
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[200px] flex-1">
                <Select value={region} onValueChange={setRegion} disabled={poolLoading || regions.length === 0}>
                  <SelectTrigger placeholder={poolLoading ? "正在从 GitHub 加载…" : "选择地区"} />
                  <SelectContent>
                    {regions.map((r, idx) => (
                      <SelectItem key={r.code} index={idx} value={r.code}>
                        {r.name} ({r.code}) · {r.count}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="secondary" size="compact" leadingIcon={RefreshCw} loading={poolLoading} onClick={loadPool}>
                重新加载
              </Button>
            </div>

            <Switch label="仅显示已验证可用" checked={onlyUsable} onToggle={() => setOnlyUsable((v) => !v)} size="compact" />

            {poolErr && <Notice status="error">{poolErr}</Notice>}

            {!region ? (
              <Empty icon={<Globe />} text="请先在上方选择地区；代理列表直接从 GitHub 拉取，不经过第三方镜像。" />
            ) : visiblePool.length === 0 ? (
              <Empty text="当前筛选条件下没有可显示的代理。" />
            ) : (
              <div className="max-h-[340px] divide-y divide-border overflow-y-auto rounded-lg border border-border">
                {visiblePool.map((item) => {
                  const t = poolTests[item.key]?.state ?? { status: "idle" };
                  const exists = existingKeys.has(item.key);
                  return (
                    <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <StatusBadge tone="gray" dot={false}>
                            {item.protocol.toUpperCase()}
                          </StatusBadge>
                          <span className="mono truncate text-foreground">
                            {item.host}:{item.port}
                          </span>
                        </div>
                        <div className="mt-1 text-muted-foreground">
                          {t.status === "testing" && "正在测试连通性…"}
                          {t.status === "ok" && (
                            <span className="green">
                              可用 · {t.ms} ms {t.loc ? `· ${t.loc}` : ""}
                            </span>
                          )}
                          {t.status === "fail" && <span className="red">不可用 · {t.error}</span>}
                          {t.status === "idle" && "点击右侧测试连通性后即可添加"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="compact"
                          loading={t.status === "testing"}
                          onClick={() => testPoolItem(item)}
                        >
                          测试
                        </Button>
                        <Button
                          variant="primary"
                          size="compact"
                          disabled={exists || t.status !== "ok"}
                          loading={addingKey === item.key}
                          onClick={() => addPoolItem(item)}
                        >
                          {exists ? "已添加" : "添加"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </FluidDialog>
  );
}

export function ChainSection({
  onLog,
}: {
  onLog: (msg: string, level?: "info" | "ok" | "warn" | "err") => void;
}) {
  const [nodes, setNodes] = useState<ChainNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingAll, setTestingAll] = useState(false);
  const [tests, setTests] = useState<Record<string, TestState>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [deleting, setDeleting] = useState<ChainNode | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadNodes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.chainList();
      setNodes(Array.isArray(res.nodes) ? res.nodes : []);
    } catch (err) {
      onLog(`读取链式节点失败：${err instanceof Error ? err.message : String(err)}`, "err");
    } finally {
      setLoading(false);
    }
  }, [onLog]);

  useEffect(() => {
    loadNodes();
  }, [loadNodes]);

  const existingKeys = useMemo(
    () => new Set(nodes.map((n) => `${n.protocol}://${n.host}:${n.port}`)),
    [nodes],
  );

  const testNode = async (node: ChainNode) => {
    setTests((prev) => ({ ...prev, [node.id]: { status: "testing" } }));
    try {
      const res = await api.chainCheck({
        protocol: node.protocol,
        host: node.host,
        port: node.port,
        username: node.username || undefined,
        password: node.password || undefined,
      });
      if (res.success) {
        setTests((prev) => ({
          ...prev,
          [node.id]: { status: "ok", ms: res.responseTime, ip: res.ip, loc: formatLocation(res) },
        }));
      } else {
        setTests((prev) => ({
          ...prev,
          [node.id]: { status: "fail", error: res.error || "连接失败" },
        }));
      }
    } catch (err) {
      setTests((prev) => ({
        ...prev,
        [node.id]: { status: "fail", error: err instanceof Error ? err.message : "请求失败" },
      }));
    }
  };

  const testAll = async () => {
    if (nodes.length === 0) return;
    setTestingAll(true);
    onLog(`开始批量测试 ${nodes.length} 个链式落地节点…`, "info");
    await Promise.all(nodes.map((n) => testNode(n)));
    setTestingAll(false);
    toast("全部链式节点测试完成。");
  };

  const moveNode = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= nodes.length) return;
    const next = nodes.slice();
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setNodes(next);
    try {
      await api.chainReorder(next.map((n) => n.id));
      toast("节点顺序已更新。");
    } catch (err) {
      toast(err instanceof Error ? err.message : "排序保存失败");
      loadNodes();
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.chainDelete(deleting.id);
      toast(`已删除节点「${deleting.name}」`);
      onLog(`已删除链式节点「${deleting.name}」`, "ok");
      setDeleting(null);
      loadNodes();
    } catch (err) {
      toast(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className={pageClass}>
      <PageHead
        title="链式代理"
        meta={<StatusBadge tone="gray" dot={false}>已配置 {nodes.length} 个落地节点</StatusBadge>}
        actions={
          <>
            <Button
              variant="secondary"
              size="compact"
              leadingIcon={RefreshCw}
              loading={testingAll}
              disabled={nodes.length === 0}
              onClick={testAll}
            >
              全部测试
            </Button>
            <Button variant="primary" size="compact" leadingIcon={Plus} onClick={() => setAddOpen(true)}>
              添加代理
            </Button>
          </>
        }
      />

      <Notice status="info">
        延迟为 Cloudflare 边缘节点到目标代理的探测耗时，仅用于判断节点是否可用，不代表终端实际带宽。订阅配置默认已附带 VPN Gate 住宅落地节点。
      </Notice>

      <Panel title="自定义落地节点" flush>
        <TableViewport wide className="border-t border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>协议与地址</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableEmpty columns={4} title="正在读取节点列表…" />
              ) : nodes.length === 0 ? (
                <TableEmpty columns={4} title="尚未添加自定义链式落地节点" />
              ) : (
                nodes.map((node, index) => {
                  const st = tests[node.id] ?? { status: "idle" };
                  return (
                    <TableRow index={index} key={node.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">{node.name}</span>
                          <StatusBadge tone="gray" dot={false}>
                            {node.source === "cm" ? "代理池" : "自定义"}
                          </StatusBadge>
                          {node.username && (
                            <Tooltip content="启用账密认证">
                              <KeyRound className="size-3.5 text-muted-foreground" />
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="tag">{node.protocol.toUpperCase()}</span>
                          <span className="mono">
                            {node.host}:{node.port}
                          </span>
                          <CopyIconButton text={`${node.host}:${node.port}`} label="复制地址" />
                        </div>
                      </TableCell>
                      <TableCell>
                        {st.status === "testing" && <StatusBadge tone="blue">测试中</StatusBadge>}
                        {st.status === "ok" && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge tone="green">{st.ms} ms</StatusBadge>
                            {st.loc && <span className={cn("text-muted-foreground", typeClass("caption"))}>{st.loc}</span>}
                          </div>
                        )}
                        {st.status === "fail" && (
                          <Tooltip content={st.error}>
                            <span>
                              <StatusBadge tone="red">不可用</StatusBadge>
                            </span>
                          </Tooltip>
                        )}
                        {st.status === "idle" && <StatusBadge tone="gray">未测试</StatusBadge>}
                      </TableCell>
                      <TableCell className="right nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Tooltip content="上移">
                            <span>
                              <Button
                                variant="ghost"
                                size="icon-compact"
                                aria-label="上移"
                                disabled={index === 0}
                                onClick={() => moveNode(index, -1)}
                              >
                                <ArrowUp />
                              </Button>
                            </span>
                          </Tooltip>
                          <Tooltip content="下移">
                            <span>
                              <Button
                                variant="ghost"
                                size="icon-compact"
                                aria-label="下移"
                                disabled={index === nodes.length - 1}
                                onClick={() => moveNode(index, 1)}
                              >
                                <ArrowDown />
                              </Button>
                            </span>
                          </Tooltip>
                          <Button
                            variant="ghost"
                            size="compact"
                            loading={st.status === "testing"}
                            onClick={() => testNode(node)}
                          >
                            测试
                          </Button>
                          <Tooltip content="删除节点">
                            <Button
                              variant="ghost"
                              size="icon-compact"
                              aria-label="删除节点"
                              onClick={() => setDeleting(node)}
                            >
                              <Trash2 />
                            </Button>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableViewport>
      </Panel>

      <AddChainDialog
        open={addOpen}
        existingKeys={existingKeys}
        onAdded={loadNodes}
        onClose={() => setAddOpen(false)}
        onLog={onLog}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`删除节点「${deleting?.name ?? ""}」？`}
        lines={["删除后会立即从订阅配置中移除该链式落地节点。"]}
        confirmLabel="删除"
        danger
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
