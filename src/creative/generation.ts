export const FREE_IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
export const FREE_IMAGE_STEPS = 4;
export const IMAGE_GENERATION_RESERVATION_NEURONS = 400;
export const IMAGE_GENERATION_DAILY_BUDGET_NEURONS = 8000;
export const FLUX2_KLEIN_4B_MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
export const FLUX2_KLEIN_4B_INPUT_NEURONS_PER_MEGAPIXEL = 21.48;
export const FLUX2_KLEIN_4B_OUTPUT_NEURONS_PER_MEGAPIXEL = 104.2;
export const FLUX2_KLEIN_4B_MIN_OUTPUT_MEGAPIXELS = 1;
export const MAX_GENERATED_IMAGE_BYTES = 5 * 1024 * 1024;

export type CreativeStudio = "general" | "property" | "ad" | "shorts_thumbnail" | "course_cover" | "course_illustration";
const CREATIVE_STUDIOS = new Set<CreativeStudio>(["general","property","ad","shorts_thumbnail","course_cover","course_illustration"]);

export interface CreativeGenerationInput { title: string; prompt: string; studio: CreativeStudio; }

export function parseCreativeGenerationInput(value: unknown): CreativeGenerationInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const prompt = typeof input.prompt === "string" ? input.prompt.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "Generated image";
  const studio = input.studio === undefined ? "general" : input.studio;
  if (!prompt || prompt.length > 2048 || !title || title.length > 200
    || typeof studio !== "string" || !CREATIVE_STUDIOS.has(studio as CreativeStudio)) return null;
  for (const key of Object.keys(input)) if (!["title", "prompt", "studio"].includes(key)) return null;
  return { title, prompt, studio: studio as CreativeStudio };
}

export type ImageDimensions = { width: number; height: number };

/** Pricing-aligned FLUX.2 Klein 4B estimate. Output has a 1 MP minimum; input cost is proportional to input megapixels. */
export function estimateFlux2Klein4bNeurons(inputImages: ImageDimensions[], output: ImageDimensions): number {
  const validOutput = (d: ImageDimensions) => Number.isInteger(d.width) && Number.isInteger(d.height)
    && d.width >= 256 && d.height >= 256 && d.width <= 1920 && d.height <= 1920;
  const validReference = (d: ImageDimensions) => Number.isInteger(d.width) && Number.isInteger(d.height)
    && d.width >= 1 && d.height >= 1 && d.width < 512 && d.height < 512;
  if (!validOutput(output) || inputImages.length > 4 || inputImages.some(image => !validReference(image))) {
    throw new Error("INVALID_FLUX2_IMAGE_DIMENSIONS");
  }
  const megapixels = 1024 * 1024;
  const outputMp = Math.max(FLUX2_KLEIN_4B_MIN_OUTPUT_MEGAPIXELS, output.width * output.height / megapixels);
  const inputMp = inputImages.reduce((total, image) => total + image.width * image.height / megapixels, 0);
  return Math.ceil(outputMp * FLUX2_KLEIN_4B_OUTPUT_NEURONS_PER_MEGAPIXEL
    + inputMp * FLUX2_KLEIN_4B_INPUT_NEURONS_PER_MEGAPIXEL);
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
