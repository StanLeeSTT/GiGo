import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FREE_IMAGE_MODEL, FREE_IMAGE_STEPS, IMAGE_GENERATION_RESERVATION_NEURONS,
  IMAGE_GENERATION_DAILY_BUDGET_NEURONS, FLUX2_KLEIN_4B_MODEL,
  MAX_GENERATED_IMAGE_BYTES, parseCreativeGenerationInput, estimateFlux2Klein4bNeurons,
  decodeGeneratedJpeg, creativeImageObjectKey
} from "../src/creative/generation.ts";

test("free image generation uses a fixed model and bounded daily reservation", () => {
  assert.equal(FREE_IMAGE_MODEL, "@cf/black-forest-labs/flux-1-schnell");
  assert.equal(FREE_IMAGE_STEPS, 4);
  assert.equal(IMAGE_GENERATION_RESERVATION_NEURONS, 400);
  assert.equal(IMAGE_GENERATION_DAILY_BUDGET_NEURONS, 8000);
  assert.equal(FLUX2_KLEIN_4B_MODEL, "@cf/black-forest-labs/flux-2-klein-4b");
  assert.equal(MAX_GENERATED_IMAGE_BYTES, 5 * 1024 * 1024);
});

test("generation input is bounded and classifies supported studios", () => {
  assert.deepEqual(parseCreativeGenerationInput({title:"Product visual",prompt:"A clean product photo"}), {title:"Product visual",prompt:"A clean product photo",studio:"general"});
  assert.deepEqual(parseCreativeGenerationInput({prompt:"Real estate ad",studio:"ad"}), {title:"Generated image",prompt:"Real estate ad",studio:"ad"});
  assert.deepEqual(parseCreativeGenerationInput({prompt:"Course cover",studio:"course_cover"}), {title:"Generated image",prompt:"Course cover",studio:"course_cover"});
  assert.equal(parseCreativeGenerationInput({prompt:"x".repeat(2049)}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"Valid prompt",title:"x".repeat(201)}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"Valid prompt",external_url:"https://example.com"}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"Valid prompt",studio:"unknown"}), null);
  assert.equal(parseCreativeGenerationInput({prompt:"   "}), null);
});

test("FLUX2 Klein 4B estimate follows per-megapixel pricing and minimum output charge", () => {
  assert.equal(estimateFlux2Klein4bNeurons([], {width:512,height:512}), 105);
  assert.equal(estimateFlux2Klein4bNeurons([{width:511,height:511}], {width:512,height:512}), 110);
  assert.equal(estimateFlux2Klein4bNeurons([{width:511,height:511}], {width:1024,height:1024}), 110);
  assert.throws(() => estimateFlux2Klein4bNeurons([{width:512,height:512}], {width:1024,height:1024}), /INVALID_FLUX2_IMAGE_DIMENSIONS/);
  assert.throws(() => estimateFlux2Klein4bNeurons([{width:513,height:300}], {width:1024,height:1024}), /INVALID_FLUX2_IMAGE_DIMENSIONS/);
  assert.throws(() => estimateFlux2Klein4bNeurons([{width:511,height:511}], {width:2048,height:1024}), /INVALID_FLUX2_IMAGE_DIMENSIONS/);
  assert.throws(() => estimateFlux2Klein4bNeurons(new Array(5).fill({width:512,height:512}), {width:512,height:512}), /INVALID_FLUX2_IMAGE_DIMENSIONS/);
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
  const studioSql=readFileSync(new URL("../supabase/migrations/0081_creative_studio_asset_lineage.sql",import.meta.url),"utf8");
  const html=readFileSync(new URL("../public/creative.html",import.meta.url),"utf8");
  assert.ok(source.includes("env.AI.run(FREE_IMAGE_MODEL"));
  assert.ok(source.includes("gigo_reserve_creative_generation"));
  assert.ok(source.includes("studio: parsed.studio"));
  assert.ok(source.includes("gigo-creative-private"));
  assert.ok(sql.includes("DAILY_IMAGE_QUOTA_EXCEEDED"));
  assert.ok(sql.includes("reserved_neurons + excluded.reserved_neurons <= 8000"));
  assert.ok(studioSql.includes("parent_asset_id"));
  assert.ok(html.includes("Free-only image generation"));
});
