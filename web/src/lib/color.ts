import { COLOR_VOCAB, NEUTRAL_COLORS } from "./catalog";

export type RGB = { r: number; g: number; b: number };

export function normalizeHex(hex: string): string | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1].toLowerCase();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return `#${h}`;
}

export function hexToRgb(hex: string): RGB | null {
  const h = normalizeHex(hex);
  if (!h) return null;
  return {
    r: parseInt(h.slice(1, 3), 16),
    g: parseInt(h.slice(3, 5), 16),
    b: parseInt(h.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function rgbToHsl({ r, g, b }: RGB): { h: number; s: number; l: number } {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = ((gn - bn) / d + (gn < bn ? 6 : 0)); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4;
    }
    h *= 60;
  }
  return { h, s, l };
}

// sRGB -> CIE Lab (D65) for perceptual colour distance.
export function rgbToLab({ r, g, b }: RGB): { L: number; a: number; b: number } {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const R = lin(r), G = lin(g), B = lin(b);
  let x = (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) / 0.95047;
  let y = R * 0.2126729 + G * 0.7151522 + B * 0.072175;
  let z = (R * 0.0193339 + G * 0.119192 + B * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return { L: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

export function hexToLab(hex: string): { L: number; a: number; b: number } {
  const rgb = hexToRgb(hex);
  if (!rgb) return { L: 50, a: 0, b: 0 };
  return rgbToLab(rgb);
}

export function deltaE(hexA: string, hexB: string): number {
  const a = hexToLab(hexA), b = hexToLab(hexB);
  return Math.sqrt((a.L - b.L) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2);
}

export function nearestColorName(hex: string): { name: string; hex: string } {
  const lab = hexToLab(hex);
  let best = COLOR_VOCAB[0];
  let bestD = Infinity;
  for (const c of COLOR_VOCAB) {
    const cl = hexToLab(c.hex);
    const d = (lab.L - cl.L) ** 2 + (lab.a - cl.a) ** 2 + (lab.b - cl.b) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return { name: best.name, hex: best.hex };
}

export function colorHexForName(name: string): string {
  const found = COLOR_VOCAB.find((c) => c.name === name.toLowerCase());
  return found?.hex ?? "#8a8f98";
}

export function isNeutralColor(name: string, hex?: string): boolean {
  if (NEUTRAL_COLORS.has(name.toLowerCase())) return true;
  if (!hex) return false;
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const { s, l } = rgbToHsl(rgb);
  return s < 0.16 || l > 0.92 || l < 0.1;
}

export type ColorLike = { name: string; hex: string };

export type Harmony = {
  score: number; // 0..1
  label: string;
  kind: "neutral" | "monochrome" | "analogous" | "related" | "complementary" | "clash";
};

/** Scores how well two garment colours work together. */
export function colorHarmony(a: ColorLike, b: ColorLike): Harmony {
  const neutralA = isNeutralColor(a.name, a.hex);
  const neutralB = isNeutralColor(b.name, b.hex);
  const ha = hexToHslSafe(a.hex);
  const hb = hexToHslSafe(b.hex);

  if (neutralA && neutralB) {
    if (a.name === b.name) {
      return { score: 0.86, label: "tonal neutral pairing", kind: "monochrome" };
    }
    const contrast = Math.abs(ha.l - hb.l);
    return { score: contrast > 0.15 ? 0.95 : 0.88, label: contrast > 0.15 ? "neutral contrast pairing" : "soft neutral pairing", kind: "neutral" };
  }
  if (neutralA || neutralB) {
    return { score: 0.9, label: "neutral anchors the colour", kind: "neutral" };
  }

  const raw = Math.abs(ha.h - hb.h);
  const diff = raw > 180 ? 360 - raw : raw;
  const muted = ha.s < 0.5 || hb.s < 0.5;
  if (diff <= 18) {
    const lightnessGap = Math.abs(ha.l - hb.l);
    return { score: lightnessGap > 0.12 ? 0.85 : 0.72, label: "tonal match", kind: "monochrome" };
  }
  if (diff <= 45) return { score: 0.84, label: "analogous harmony", kind: "analogous" };
  if (diff <= 90) return { score: 0.7, label: "related tones", kind: "related" };
  if (diff >= 140) {
    return { score: muted ? 0.78 : 0.6, label: "complementary contrast", kind: "complementary" };
  }
  return { score: muted ? 0.55 : 0.38, label: "competing hues", kind: "clash" };
}

function hexToHslSafe(hex: string): { h: number; s: number; l: number } {
  const rgb = hexToRgb(hex);
  if (!rgb) return { h: 0, s: 0, l: 0.5 };
  return rgbToHsl(rgb);
}

export function contrastText(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#111111";
  const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return lum > 0.6 ? "#111111" : "#ffffff";
}
