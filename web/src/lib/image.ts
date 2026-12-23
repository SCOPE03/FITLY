import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { uploadsDir } from "./db";
import { deltaE, rgbToHex } from "./color";

export const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "gif", "avif", "heif", "tiff"]);

export type PaletteEntry = { hex: string; share: number };

export type ProcessedImage = {
  fullFile: string;
  thumbFile: string;
  hash: string;
  palette: PaletteEntry[];
  width: number;
  height: number;
  processor: "rust" | "sharp";
};

export class ImageError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = "image_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function resolveUpload(relPath: string): string {
  const root = path.resolve(uploadsDir());
  const full = path.resolve(root, relPath);
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw new ImageError(400, "Invalid image path.");
  }
  return full;
}

export function readUpload(relPath: string): Buffer | null {
  try {
    const p = resolveUpload(relPath);
    if (!fs.existsSync(p)) return null;
    return fs.readFileSync(p);
  } catch {
    return null;
  }
}

export function deleteUpload(relPath: string | null | undefined): void {
  if (!relPath) return;
  try {
    const p = resolveUpload(relPath);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch {
    // ignore cleanup errors
  }
}

export function deleteItemImages(userId: string, itemId: string): void {
  deleteUpload(`${userId}/${itemId}-full.webp`);
  deleteUpload(`${userId}/${itemId}-thumb.webp`);
}

// ---------- colour palette extraction (sharp fallback) ----------

function extractPalette(data: Buffer, width: number, height: number): PaletteEntry[] {
  const px: [number, number, number][] = [];
  for (let i = 0; i < width * height; i++) {
    px.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]);
  }
  // Estimate the backdrop from the edges. If it is uniform, ignore those pixels
  // so the garment colours dominate the palette.
  const edgeIdx = [
    0, width - 1, (height - 1) * width, width * height - 1,
    Math.floor(width / 2), (height - 1) * width + Math.floor(width / 2),
    Math.floor(height / 2) * width, Math.floor(height / 2) * width + width - 1,
  ];
  const edge = edgeIdx.map((i) => px[i]).filter(Boolean);
  const bg = edge.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0]).map((v) => v / edge.length);
  const spread = Math.max(...edge.flatMap((p) => [Math.abs(p[0] - bg[0]), Math.abs(p[1] - bg[1]), Math.abs(p[2] - bg[2])]));
  const uniformBg = spread < 26;

  const candidates = uniformBg
    ? px.filter((p) => Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]) > 46)
    : px;
  const sample = candidates.length >= 40 ? candidates : px;

  const K = Math.min(5, sample.length);
  const mean = sample.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]], [0, 0, 0]).map((v) => v / sample.length);
  // Deterministic k-means++ style seeding: mean, then farthest points.
  const centers: [number, number, number][] = [mean as [number, number, number]];
  while (centers.length < K) {
    let best = sample[0];
    let bestD = -1;
    for (const p of sample) {
      const d = Math.min(...centers.map((c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    centers.push([best[0], best[1], best[2]]);
  }

  const assign = new Array<number>(sample.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    let moved = false;
    for (let i = 0; i < sample.length; i++) {
      const p = sample[i];
      let bi = 0;
      let bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = (p[0] - centers[c][0]) ** 2 + (p[1] - centers[c][1]) ** 2 + (p[2] - centers[c][2]) ** 2;
        if (d < bd) {
          bd = d;
          bi = c;
        }
      }
      if (assign[i] !== bi) {
        assign[i] = bi;
        moved = true;
      }
    }
    if (!moved) break;
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < sample.length; i++) {
      const s = sums[assign[i]];
      s[0] += sample[i][0];
      s[1] += sample[i][1];
      s[2] += sample[i][2];
      s[3] += 1;
    }
    for (let c = 0; c < centers.length; c++) {
      if (sums[c][3] > 0) centers[c] = [sums[c][0] / sums[c][3], sums[c][1] / sums[c][3], sums[c][2] / sums[c][3]];
    }
  }

  const counts = centers.map(() => 0);
  for (const a of assign) counts[a] += 1;
  const entries: PaletteEntry[] = centers.map((c, i) => ({ hex: rgbToHex({ r: c[0], g: c[1], b: c[2] }), share: counts[i] / sample.length }));
  entries.sort((a, b) => b.share - a.share);
  // Merge near-identical clusters.
  const merged: PaletteEntry[] = [];
  for (const e of entries) {
    const near = merged.find((m) => deltaE(m.hex, e.hex) < 9);
    if (near) near.share += e.share;
    else merged.push({ ...e });
  }
  return merged.filter((e) => e.share >= 0.04).slice(0, 5).map((e) => ({ hex: e.hex, share: Math.round(e.share * 1000) / 1000 }));
}

async function shaFromBuffer(buffer: Buffer): Promise<string> {
  // dHash of the image content: stable across re-encodes and metadata differences.
  const { data } = await sharp(buffer).rotate().resize(17, 16, { fit: "fill" }).grayscale().raw().toBuffer({ resolveWithObject: true });
  let bits = "";
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      bits += data[y * 17 + x] < data[y * 17 + x + 1] ? "1" : "0";
    }
  }
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

function writeItemImages(userId: string, itemId: string, full: Buffer, thumb: Buffer): { fullFile: string; thumbFile: string } {
  const dir = path.join(uploadsDir(), userId);
  fs.mkdirSync(dir, { recursive: true });
  const fullFile = `${userId}/${itemId}-full.webp`;
  const thumbFile = `${userId}/${itemId}-thumb.webp`;
  fs.writeFileSync(path.join(uploadsDir(), fullFile), full);
  fs.writeFileSync(path.join(uploadsDir(), thumbFile), thumb);
  return { fullFile, thumbFile };
}

async function tryRustProcessor(buffer: Buffer): Promise<null | {
  full: Buffer;
  thumb: Buffer;
  hash: string;
  palette: PaletteEntry[];
  width: number;
  height: number;
}> {
  const base = process.env.RUST_PROCESSOR_URL;
  if (!base) return null;
  try {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(buffer)], { type: "application/octet-stream" }), "upload.bin");
    const res = await fetch(`${base.replace(/\/$/, "")}/process`, { method: "POST", body: form, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const data = (await res.json()) as { full_b64: string; thumb_b64: string; hash: string; palette: PaletteEntry[]; width: number; height: number };
    if (!data.full_b64 || !data.thumb_b64) return null;
    return {
      full: Buffer.from(data.full_b64, "base64"),
      thumb: Buffer.from(data.thumb_b64, "base64"),
      hash: data.hash,
      palette: data.palette ?? [],
      width: data.width,
      height: data.height,
    };
  } catch {
    return null;
  }
}

/**
 * Full image pipeline: validate, strip metadata, build optimised previews, extract a palette and
 * a content hash for duplicate detection. Uses the Rust processor when it is running, else sharp.
 */
export async function processImage(buffer: Buffer, userId: string, itemId: string): Promise<ProcessedImage> {
  if (buffer.length === 0) throw new ImageError(400, "The file is empty.");
  if (buffer.length > MAX_IMAGE_BYTES) throw new ImageError(413, "This image is larger than 12 MB. Please choose a smaller photo.");

  let width = 0, height = 0;
  try {
    const meta = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata();
    if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
      throw new ImageError(415, "Unsupported file type. Upload a JPG, PNG, WebP, GIF or AVIF image.", "unsupported_type");
    }
    width = meta.width ?? 0;
    height = meta.height ?? 0;
    if (width < 80 || height < 80) throw new ImageError(422, "This image is too small. Use a photo of at least 80 × 80 pixels.", "too_small");
  } catch (e) {
    if (e instanceof ImageError) throw e;
    throw new ImageError(415, "This file could not be read as an image.", "bad_image");
  }

  const rust = await tryRustProcessor(buffer);
  if (rust && rust.palette.length) {
    const { fullFile, thumbFile } = writeItemImages(userId, itemId, rust.full, rust.thumb);
    return { fullFile, thumbFile, hash: rust.hash, palette: rust.palette, width: rust.width || width, height: rust.height || height, processor: "rust" };
  }

  let full: Buffer, thumb: Buffer, hash: string, palette: PaletteEntry[];
  try {
    full = await sharp(buffer).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    thumb = await sharp(buffer).rotate().resize({ width: 480, height: 600, fit: "cover", position: "centre" }).webp({ quality: 78 }).toBuffer();
    hash = await shaFromBuffer(buffer);
    const { data: raw, info } = await sharp(buffer).rotate().resize(48, 48, { fit: "cover" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    palette = extractPalette(raw, info.width, info.height);
  } catch {
    throw new ImageError(422, "FiTLY could not process this image. Try a different JPG or PNG photo.", "decode_failed");
  }
  const { fullFile, thumbFile } = writeItemImages(userId, itemId, full, thumb);
  return { fullFile, thumbFile, hash, palette, width, height, processor: "sharp" };
}
