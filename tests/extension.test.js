import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const source = (name) =>
  readFileSync(
    new URL("../extension/" + name + ".js", import.meta.url),
    "utf8",
  );
function fixture() {
  const queue = {};
  const location = new URL(
    "https://example.org/articles/search?token=private#fragment",
  );
  const document = {
    title: "Search design",
    body: { innerText: "Saved page" },
    querySelector: () => null,
  };
  const chrome = {
    storage: {
      onChanged: { addListener: (fn) => (chrome.changed = fn) },
      local: {
        set: async (data) => Object.assign(queue, data),
        get: async () => queue,
        remove: async (key) => delete queue[key],
      },
    },
  };
  return { chrome, queue, location, document, crypto };
}
test("capture strips query parameters and skips login forms", async () => {
  const context = fixture();
  const key = await vm.runInNewContext(source("capture"), context);
  assert.match(key, /^item:/);
  assert.equal(context.queue[key].url, "https://example.org/articles/search");
  context.document.querySelector = () => true;
  assert.equal(await vm.runInNewContext(source("capture"), context), false);
});
test("capture remains queued until the vault acknowledges import", async () => {
  const context = fixture();
  await vm.runInNewContext(source("capture"), context);
  const sent = [];
  let receive;
  const window = {
    postMessage: (data) => sent.push(data),
    addEventListener: (_, fn) => (receive = fn),
  };
  const origin = "https://aditya9vyas.github.io";
  vm.runInNewContext(source("bridge"), {
    ...context,
    location: { origin },
    window,
    crypto,
  });
  await receive({
    source: window,
    origin: "https://example.org",
    data: { kind: "echo-ready" },
  });
  assert.equal(sent.length, 0);
  await receive({ source: window, origin, data: { kind: "echo-ready" } });
  assert.equal(sent[0].item.body, "Saved page");
  assert.equal(Object.keys(context.queue).length, 1);
  await receive({
    source: window,
    origin,
    data: { kind: "echo-ack", id: sent[0].id },
  });
  assert.equal(Object.keys(context.queue).length, 0);
  const key = await vm.runInNewContext(source("capture"), context);
  context.chrome.changed({ [key]: { newValue: context.queue[key] } }, "local");
  assert.equal(sent.length, 2);
  await receive({
    source: window,
    origin,
    data: { kind: "echo-ack", id: sent[0].id },
  });
  assert.ok(context.queue[key]);
});
