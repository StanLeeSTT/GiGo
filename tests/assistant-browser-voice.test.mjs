import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../public/assistant.html", import.meta.url), "utf8");
const client = readFileSync(new URL("../public/assistant.js", import.meta.url), "utf8");

test("browser voice input exposes explicit start, cancel and transcript review controls", () => {
  assert.match(page, /id="voice-button"/);
  assert.match(page, /id="voice-cancel"/);
  assert.match(page, /id="assistant-input"/);
  assert.match(client, /Transcript ready\. Review or edit it, then tap Send\./);
  assert.match(client, /recognition\.abort\(\)/);
  assert.match(client, /if\(sendButton\)sendButton\.disabled=true/);
});

test("voice recognition never auto-sends an unreviewed transcript", () => {
  assert.doesNotMatch(client, /send\(spoken\)/);
  assert.match(client, /recognition\.onend=\(\)=>\{/);
  assert.match(client, /Review or edit it, then tap Send/);
});

test("spoken replies can be stopped and disabled without leaving audio playing", () => {
  assert.match(page, /id="stop-speech"/);
  assert.match(client, /speechSynthesis\?\.cancel\(\)/);
  assert.match(client, /speakToggle\.addEventListener\("change"/);
  assert.match(client, /utterance\.onend=/);
});

test("voice UI accurately explains browser and foreground limitations", () => {
  assert.match(page, /shown for review before you send it/);
  assert.match(page, /voice is unavailable when this page is closed/);
});
