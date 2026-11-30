import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../src/assistant/runtime.ts", import.meta.url), "utf8");
const registry = readFileSync(new URL("../src/assistant/registry.ts", import.meta.url), "utf8");

function registryEntries() {
  return registry.split("\n").flatMap((line) => {
    const match = line.match(/id:"([^"]+)".*state:"(available|planned)"/);
    return match ? [{ id: match[1], state: match[2] }] : [];
  });
}

function runtimeToolNames() {
  const lines = runtime.split("\n").filter((line) => line.includes('function: { name: "'));
  return lines.map((line) => line.match(/function: \{ name: "([^"]+)"/)?.[1]).filter(Boolean);
}

test("every available assistant capability maps to one real runtime tool", () => {
  const entries = registryEntries();
  const available = entries.filter((entry) => entry.state === "available");
  const names = runtimeToolNames();
  const expected = available.map((entry) => entry.id.replaceAll(".", "_")).sort();

  assert.equal(new Set(entries.map((entry) => entry.id)).size, entries.length, "registry IDs must be unique");
  assert.deepEqual(expected, [...names].sort(), "available registry entries and model-exposed runtime tools must match exactly");

  const executeToolStart = runtime.indexOf("async function executeTool");
  const gateStart = runtime.indexOf("async function durableAutonomyGate");
  assert.ok(executeToolStart >= 0 && gateStart > executeToolStart, "tool execution dispatcher must exist");
  const dispatcher = runtime.slice(executeToolStart, gateStart);

  for (const name of names) {
    assert.ok(dispatcher.includes(`if (name === "${name}")`), `runtime tool ${name} must have an execution handler`);
  }
});

test("planned external capabilities are not advertised as callable runtime tools", () => {
  const planned = registryEntries().filter((entry) => entry.state === "planned");
  const names = new Set(runtimeToolNames());
  for (const entry of planned) {
    assert.equal(names.has(entry.id.replaceAll(".", "_")), false, `${entry.id} must remain clearly planned`);
  }
});

test("conversation creation capability description matches the implemented runtime", () => {
  const entry = registryEntries().find((item) => item.id === "conversations.create");
  assert.ok(entry, "conversation creation must be present in the capability registry");
  assert.ok(runtime.includes('name: "conversations_create"'));
  assert.ok(runtime.includes('if (name === "conversations_create")'));
  assert.doesNotMatch(registry, /conversations\.create[^\n]*not yet callable/i);
});
