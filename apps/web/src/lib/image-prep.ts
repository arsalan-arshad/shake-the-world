"use client";

import { CONFIG } from "@stw/shared";

/** Resize long edge ≤ max, redraw to strip EXIF, return JPEG/PNG/WebP blob. */
export async function prepareScreenshot(file: File): Promise<{
  blob: Blob;
  contentType: "image/jpeg" | "image/png" | "image/webp";
  sha256: string;
  phash: string;
}> {
  const bitmap = await createImageBitmap(file);
  const max = CONFIG.proof.maxImageEdge;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, w, h);

  const contentType: "image/jpeg" | "image/png" | "image/webp" =
    file.type === "image/png"
      ? "image/png"
      : file.type === "image/webp"
        ? "image/webp"
        : "image/jpeg";

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Encode failed"))),
      contentType,
      contentType === "image/jpeg" ? 0.88 : undefined,
    );
  });

  const sha256 = await sha256Hex(blob);
  const phash = await roughPhashFromCanvas(canvas);
  return { blob, contentType, sha256, phash };
}

async function sha256Hex(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function roughPhashFromCanvas(canvas: HTMLCanvasElement): Promise<string> {
  const small = document.createElement("canvas");
  small.width = 8;
  small.height = 8;
  const ctx = small.getContext("2d");
  if (!ctx) return "0000000000000000";
  ctx.drawImage(canvas, 0, 0, 8, 8);
  const data = ctx.getImageData(0, 0, 8, 8).data;
  const grays: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    grays.push((data[i]! + data[i + 1]! + data[i + 2]!) / 3);
  }
  const avg = grays.reduce((a, b) => a + b, 0) / grays.length;
  let bits = "";
  for (const g of grays) bits += g >= avg ? "1" : "0";
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}
