import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// STORAGE_DIR is chosen at runtime, so the build mustn't trace it (turbopackIgnore).
const root = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR ?? "./.data/files");

function resolveKey(key: string): string {
  if (!/^[0-9a-f-]{36}\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|heic|pdf)$/.test(key)) throw new Error("bad storage key");
  return path.join(/*turbopackIgnore: true*/ root(), key);
}

export async function putFile(householdId: string, ext: string, bytes: Uint8Array): Promise<string> {
  const month = new Date().toISOString().slice(0, 7);
  const key = `${householdId}/${month}/${randomUUID()}.${ext}`;
  const file = resolveKey(key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ file, bytes);
  return key;
}

export async function fileStream(key: string) {
  const file = resolveKey(key);
  const s = await stat(/*turbopackIgnore: true*/ file);
  return { stream: createReadStream(/*turbopackIgnore: true*/ file), size: s.size };
}

export async function readFileBytes(key: string) {
  return readFile(/*turbopackIgnore: true*/ resolveKey(key));
}

export async function deleteFile(key: string) {
  await unlink(/*turbopackIgnore: true*/ resolveKey(key)).catch(() => {});
}

// Everything a household has uploaded. The id is checked so this can only ever be its own folder.
export async function deleteHouseholdFiles(householdId: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(householdId)) throw new Error("bad household id");
  await rm(/*turbopackIgnore: true*/ path.join(root(), householdId), { recursive: true, force: true });
}

// Checked by first bytes, not the file name.
export function sniffImage(b: Uint8Array): { ext: "jpg" | "png" | "webp" | "heic"; mime: string } | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", mime: "image/png" };
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP")
    return { ext: "webp", mime: "image/webp" };
  if (b.length > 12 && String.fromCharCode(...b.slice(4, 8)) === "ftyp" && /^(heic|heix|mif1|msf1)$/.test(String.fromCharCode(...b.slice(8, 12))))
    return { ext: "heic", mime: "image/heic" };
  return null;
}
