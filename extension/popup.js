const [save, auto] = document.querySelectorAll("button"),
  message = document.querySelector("p");
async function setup() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab.url.startsWith("https://") || tab.incognito) {
    save.disabled = true;
    message.textContent = "Use a regular HTTPS page.";
    return;
  }
  const site = new URL(tab.url).origin + "/*",
    id = "site-" + new URL(tab.url).hostname;
  save.onclick = async () => {
    try {
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["capture.js"],
      });
      message.textContent = r.result
        ? "Saved. Open the vault to import."
        : "Skipped protected page.";
    } catch {
      message.textContent = "Cannot save this page.";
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
