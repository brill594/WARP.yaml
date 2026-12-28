import "./qr-core.js";

interface WarpQrApi {
  toSvg: (text: string, opts?: { pixelSize?: number; margin?: number; dark?: string; light?: string }) => string;
}

export function renderQrSvg(text: string, size = 180): string {
  const api = (globalThis as unknown as { WarpQR?: WarpQrApi }).WarpQR;
  if (!api || !text) return "";
  try {
    return api.toSvg(text, {
      pixelSize: size,
      margin: 2,
      dark: "#171717",
      light: "#ffffff",
    });
  } catch {
    return "";
  }
}
