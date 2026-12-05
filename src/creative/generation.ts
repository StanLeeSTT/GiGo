export const FREE_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const FREE_IMAGE_STEPS = 4;
export const IMAGE_GENERATION_RESERVATION_NEURONS = 400;
export const IMAGE_GENERATION_DAILY_BUDGET_NEURONS = 8000;
export const MAX_GENERATED_IMAGE_BYTES = 5 * 1024 * 1024;

export interface CreativeGenerationInput { title: string; prompt: string; }

export function parseCreativeGenerationInput(value: unknown): CreativeGenerationInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "Generated image";
  if (!prompt || prompt.length > 2048 || !title || title.length > 200) return null;
  for (const key of Object.keys(input)) if (!["title", "prompt"].includes(key)) return null;
  return { title, prompt };
}

export function decodeGeneratedJpeg(base64: string): Uint8Array {
  if (!base64 || base64.length > Math.ceil(MAX_GENERATED_IMAGE_BYTES * 4 / 3) + 8
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new Error("INVALID_GENERATED_IMAGE");
  let binary: string;
  try { binary = atob(base64); } catch { throw new Error("INVALID_GENERATED_IMAGE"); }
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  if (!bytes.byteLength || bytes.byteLength > MAX_GENERATED_IMAGE_BYTES) throw new Error("GENERATED_IMAGE_SIZE_LIMIT");
  return bytes;
}

export function creativeImageObjectKey(ownerId: string, assetId: string): string {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(ownerId) || !uuid.test(assetId)) throw new Error("INVALID_CREATIVE_ASSET_REFERENCE");
  return ownerId + "/" + assetId + ".jpg";
}
