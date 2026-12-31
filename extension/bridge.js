const pending = new Map();
function send(key, item) {
  if (!key.startsWith("item:") || !item) return;
  const id = crypto.randomUUID();
  pending.set(key, { id, time: item.time });
  window.postMessage({ kind: "echo-item", id, item }, location.origin);
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  for (const [key, { newValue }] of Object.entries(changes)) {
    if (newValue) send(key, newValue);
    else pending.delete(key);
  }
});
window.addEventListener("message", async (e) => {
  if (e.source !== window || e.origin !== location.origin) return;
  if (e.data?.kind === "echo-ready") {
    const all = await chrome.storage.local.get(null);
    for (const [key, item] of Object.entries(all)) send(key, item);
  }
  if (e.data?.kind === "echo-ack") {
    for (const [key, entry] of pending) {
      if (entry.id !== e.data.id) continue;
      const current = (await chrome.storage.local.get(key))[key];
      if (current?.time === entry.time && pending.get(key) === entry) {
        await chrome.storage.local.remove(key);
        pending.delete(key);
      }
      break;
    }
  }
});
