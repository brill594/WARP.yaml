export interface NodeStats {
  ok: boolean;
  AmneziaWG: number;
  MASQUE_H2: number;
  MASQUE_H3: number;
  total: number;
}

export interface WgSummary {
  deviceId: string;
  addressV4: string;
  source: string;
  ts: number;
  warpPlus?: boolean;
  accountType?: string;
}

export interface MasqueSummary {
  deviceId: string;
  serverV4: string;
  addressV4: string;
  ts: number;
  warpPlus?: boolean;
  accountType?: string;
}

export interface StatusResponse {
  ok: boolean;
  initialized: boolean;
  kv: boolean;
  admin: boolean;
  rawBase: string;
  subTokenMasked: string;
  subUrlMasked: string;
  wg: WgSummary | null;
  masque: MasqueSummary | null;
}

export interface WgFull {
  privateKey: string;
  publicKey: string;
  serverPublicKey?: string;
  addressV4?: string;
  addressV6?: string;
  reserved?: number[];
  deviceId: string;
  warpEnabled?: boolean;
  warpPlus?: boolean;
  accountType?: string;
  ts?: number;
}

export interface MasqueFull {
  privateKey: string;
  publicKey: string;
  serverV4?: string;
  ports?: number[];
  addressV4?: string;
  addressV6?: string;
  deviceId: string;
  keyType?: string;
  tunnelType?: string;
  warpPlus?: boolean;
  accountType?: string;
  ts?: number;
}

export interface KeysResponse {
  ok: boolean;
  wg: WgFull | null;
  masque: MasqueFull | null;
}

export interface SubTokenResponse {
  ok: boolean;
  token: string;
  subUrl: string;
}

export type ChainProtocol = "socks5" | "http" | "https";

export interface ChainNode {
  id: string;
  name: string;
  protocol: ChainProtocol;
  host: string;
  port: number;
  username?: string;
  password?: string;
  source?: "custom" | "cm";
  createdAt?: number;
}

export interface ChainCheckResult {
  success: boolean;
  ip: string | null;
  country: string | null;
  countryCode: string | null;
  city: string | null;
  responseTime: number;
  error: string | null;
  verifyToken?: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });
  let body: Record<string, unknown> | null = null;
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const msg =
      (body && typeof body.error === "string" && body.error) ||
      (res.status === 401 ? "未授权或会话已过期" : `请求失败（HTTP ${res.status}）`);
    throw new ApiError(res.status, msg, body && typeof body.code === "string" ? body.code : undefined);
  }
  return body as T;
}

export const api = {
  version: () => request<{ Version: string }>("/version"),
  stats: () => request<NodeStats>("/stats"),
  login: (password: string) =>
    request<{ ok: boolean; key?: string }>("/api/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  logout: () => request<{ ok: boolean }>("/api/logout", { method: "POST" }),
  status: () => request<StatusResponse>("/api/status"),
  subtoken: () => request<SubTokenResponse>("/api/subtoken"),
  resetSubtoken: () => request<SubTokenResponse>("/api/subtoken/reset", { method: "POST" }),
  keys: () => request<KeysResponse>("/api/keys"),
  reg: (stage: "wg" | "masque" | "all") =>
    request<Record<string, unknown>>("/api/reg", {
      method: "POST",
      body: JSON.stringify({ stage }),
    }),
  chainList: () => request<{ ok: boolean; nodes: ChainNode[] }>("/api/chain"),
  chainCheck: (payload: {
    protocol: ChainProtocol;
    host: string;
    port: number;
    username?: string;
    password?: string;
  }) =>
    request<ChainCheckResult>("/api/check", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  chainAdd: (payload: {
    source: "custom" | "cm";
    name?: string;
    baseName?: string;
    protocol: ChainProtocol;
    host: string;
    port: number;
    username?: string;
    password?: string;
    verifyToken?: string;
  }) =>
    request<{ ok: boolean; node: ChainNode }>("/api/chain", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  chainDelete: (id: string) =>
    request<{ ok: boolean }>(`/api/chain?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
  chainReorder: (order: string[]) =>
    request<{ ok: boolean; nodes: ChainNode[] }>("/api/chain", {
      method: "PATCH",
      body: JSON.stringify({ order }),
    }),
};

export interface PoolProxyItem {
  protocol: ChainProtocol;
  host: string;
  port: number;
  username: string;
  password: string;
  countryCode: string;
  countryName: string;
  continent: string;
  key: string;
}

const POOL_SOURCES: Record<ChainProtocol, string> = {
  socks5: "https://raw.githubusercontent.com/EDT-Pages/Proxy-List/main/data/socks5.json",
  http: "https://raw.githubusercontent.com/EDT-Pages/Proxy-List/main/data/http.json",
  https: "https://raw.githubusercontent.com/EDT-Pages/Proxy-List/main/data/https.json",
};

function parseProxyUrl(raw: string, fallbackProtocol: ChainProtocol) {
  const text = raw.trim();
  if (!text) return null;
  let protocol: ChainProtocol = fallbackProtocol;
  let rest = text;
  const protoMatch = /^([a-z0-9+.-]+):\/\//i.exec(rest);
  if (protoMatch) {
    const p = protoMatch[1].toLowerCase();
    if (p === "socks5" || p === "http" || p === "https") protocol = p;
    rest = rest.slice(protoMatch[0].length);
  }
  const slash = rest.indexOf("/");
  if (slash >= 0) rest = rest.slice(0, slash);
  let username = "";
  let password = "";
  const at = rest.lastIndexOf("@");
  if (at >= 0) {
    const auth = rest.slice(0, at);
    rest = rest.slice(at + 1);
    const colon = auth.indexOf(":");
    if (colon >= 0) {
      username = decodeURIComponent(auth.slice(0, colon));
      password = decodeURIComponent(auth.slice(colon + 1));
    } else {
      username = decodeURIComponent(auth);
    }
  }
  let host = "";
  let portStr = "";
  if (rest.startsWith("[")) {
    const end = rest.indexOf("]");
    if (end < 0) return null;
    host = rest.slice(1, end);
    if (rest[end + 1] === ":") portStr = rest.slice(end + 2);
  } else {
    const lastColon = rest.lastIndexOf(":");
    if (lastColon < 0) return null;
    host = rest.slice(0, lastColon);
    portStr = rest.slice(lastColon + 1);
  }
  const port = Number(portStr);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { protocol, host, port, username, password };
}

export async function fetchPublicProxyPool(): Promise<PoolProxyItem[]> {
  const protocols: ChainProtocol[] = ["socks5", "http", "https"];
  const results = await Promise.allSettled(
    protocols.map(async (proto) => {
      const res = await fetch(POOL_SOURCES[proto], { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rows = Array.isArray(data) ? data : Array.isArray(data?.proxies) ? data.proxies : [];
      const items: PoolProxyItem[] = [];
      for (const row of rows) {
        const parsed =
          typeof row?.proxy === "string"
            ? parseProxyUrl(row.proxy, proto)
            : row?.ip && row?.port
              ? {
                  protocol: proto,
                  host: String(row.ip).trim(),
                  port: Number(row.port),
                  username: String(row.username || ""),
                  password: String(row.password || ""),
                }
              : null;
        if (!parsed) continue;
        const cc = String(row.country_code || row.countryCode || row.cc || "XX").toUpperCase();
        const cn = String(row.country_cn || row.country || row.countryName || cc);
        const continent = String(row.continent || "OTHER").toUpperCase();
        items.push({
          ...parsed,
          countryCode: cc,
          countryName: cn,
          continent,
          key: `${parsed.protocol}://${parsed.host}:${parsed.port}`,
        });
      }
      return items;
    }),
  );

  const seen = new Set<string>();
  const merged: PoolProxyItem[] = [];
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      if (seen.has(item.key)) continue;
      seen.add(item.key);
      merged.push(item);
    }
  }
  if (merged.length === 0) {
    throw new Error("公开代理列表拉取失败，请检查网络是否可访问 raw.githubusercontent.com");
  }
  return merged;
}

export function shortVersion(raw?: string): string {
  if (!raw) return "v1.0.0";
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(raw);
  if (!m || m[3].length < 8) return `v${raw}`;
  return `v${m[1]}.${m[2]}.${m[3].slice(0, 8)}`;
}

export function formatTime(ts?: number): string {
  if (!ts) return "—";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    try {
      ta.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      ta.remove();
    }
  }
}
