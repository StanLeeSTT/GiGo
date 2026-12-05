import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FREE_IMAGE_MODEL, FREE_IMAGE_STEPS, IMAGE_GENERATION_RESERVATION_NEURONS,
  IMAGE_GENERATION_DAILY_BUDGET_NEURONS, MAX_GENERATED_IMAGE_BYTES,
  parseCreativeGenerationInput, decodeGeneratedJpeg, creativeImageObjectKey
} from "../src/creative/generation.ts";

test("free image generation uses a fixed model and bounded daily reservation", () => {
  assert.equal(FREE_IMAGE_MODEL, "@cf/black-forest-labs/flux-1-schnell");
  assert.equal(FREE_IMAGE_STEPS, 4);
  assert.equal(IMAGE_GENERATION_RESERVATION_NEURONS, 400);
  assert.equal(IMAGE_GENERATION_DAILY_BUDGET_NEURONS, 8000);
  assert.equal(MAX_GENERATED_IMAGE_BYTES, 5 * 1024 * 1024);
});

test("generation input is bounded and rejects unexpected fields", () => {
  assert.deepEqual(parseCreativeGenerationInput({title:"Product visual",prompt:"A clean product photo"}), {title:"Product visual",prompt:"A clean product photo"});
  assert.equal(parseCreativeGenerationInput({prompt:"x".repeat(2049)}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"Valid prompt",title:"x".repeat(201)}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"Valid prompt",external_url:"https://example.com"}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"   "}), null);
});

test("generated image base64 is validated before private storage", () => {
  assert.deepEqual(Array.from(decodeGeneratedJpeg("AQID")), [1,2,3]);
  assert.throws(() => decodeGeneratedJpeg("not base64!"), /INVALID_GENERATED_IMAGE/);
  assert.throws(() => decodeGeneratedJpeg(""), /INVALID_GENERATED_IMAGE/);
});

test("private object keys are owner-scoped UUID paths", () => {
  assert.equal(creativeImageObjectKey("11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222"),"11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg");
  assert.throws(() => creativeImageObjectKey("bad","bad"), /INVALID_CREATIVE_ASSET_REFERENCE/);
});

test("API route uses Workers AI and private Supabase Storage only", () => {
  const source=readFileSync(new URL("../src/index.ts",import.meta.url),"utf8");
  const sql=readFileSync(new URL("../supabase/migrations/0054_creative_image_generation.sql",import.meta.url),"utf8");
  const html=readFileSync(new URL("../public/creative.html",import.meta.url),"utf8");
  assert.ok(source.includes("env.AI.run(FREE_IMAGE_MODEL"));
  assert.ok(source.includes("gigo_reserve_creative_generation"));
  assert.ok(source.includes("gigo-creative-private"));
  assert.ok(sql.includes("DAILY_IMAGE_QUOTA_EXCEEDED"));
  assert.ok(sql.includes("reserved_neurons + excluded.reserved_neurons <= 8000"));
  assert.ok(html.includes("free-only image generation"));
});
