const pending = new Map();
async function sync() {
  for (const [key, item] of Object.entries(
    await chrome.storage.local.get(null),
  )) {
    if (!key.startsWith("item:")) continue;
    const id = crypto.randomUUID();
    pending.set(id, key);
    window.postMessage({ kind: "echo-item", id, item }, location.origin);
  }
}
window.addEventListener("message", async (e) => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.kind === "echo-ready") await sync();
  if (e.data?.kind === "echo-ack" && pending.has(e.data.id)) {
    await chrome.storage.local.remove(pending.get(e.data.id));
    pending.delete(e.data.id);
  }
});
