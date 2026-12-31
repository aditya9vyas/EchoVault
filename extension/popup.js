const [save, auto] = document.querySelectorAll("button"),
  message = document.querySelector("p");
let tracking;
async function showQueue() {
  const items = await chrome.storage.local.get(null);
  const count = Object.keys(items).filter((k) => k.startsWith("item:")).length;
  if (tracking && !items[tracking]) {
    message.textContent = "Saved to your EchoVault account.";
    tracking = null;
  } else if (count)
    message.textContent =
      count +
      " queued in Chrome. Open EchoVault in this profile and connect the extension to your account.";
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local") showQueue();
});
async function setup() {
  await showQueue();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.url?.startsWith("https://") || tab.incognito) {
    save.disabled = true;
    message.textContent = "Use a regular HTTPS page.";
    return;
  }
  const site = new URL(tab.url).origin + "/*",
    id = "site-" + new URL(tab.url).hostname;
  save.onclick = async () => {
    try {
      save.disabled = true;
      message.textContent = "Saving…";
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["capture.js"],
      });
      if (!r.result) {
        message.textContent = "Skipped protected page.";
        return;
      }
      tracking = r.result;
      await showQueue();
    } catch {
      message.textContent =
        "Unable to queue this page. Check page access and Chrome storage.";
    } finally {
      save.disabled = false;
    }
  };
  const enabled = (
    await chrome.scripting.getRegisteredContentScripts({ ids: [id] })
  ).length;
  auto.removeAttribute("hidden");
  auto.textContent = enabled
    ? "Stop auto-saving this site"
    : "Auto-save this site";
  auto.onclick = async () => {
    if (enabled) {
      await chrome.scripting.unregisterContentScripts({ ids: [id] });
      await chrome.permissions.remove({ origins: [site] });
    } else if (await chrome.permissions.request({ origins: [site] })) {
      await chrome.scripting.registerContentScripts([
        { id, matches: [site], js: ["capture.js"], runAt: "document_idle" },
      ]);
    }
    location.reload();
  };
}
setup();
