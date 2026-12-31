// Keep the original message protocol so already-installed extensions can drain their queues.
const post = (kind, id) => window.postMessage({ kind, id }, location.origin);
const linkedKey = "echovault-capture-account";
const banner = document.querySelector("#pending");
const label = banner.querySelector("span");
const button = banner.querySelector("button");
let owner, notify;
const writes = new Map();
export function linked(user) {
  return localStorage.getItem(linkedKey) === user.uid;
}
export function requestCaptures() {
  if (owner) post("echo-ready");
}
export function linkCaptures(active) {
  if (!owner) return;
  if (active) {
    localStorage.setItem(linkedKey, owner.user.uid);
    banner.hidden = true;
    requestCaptures();
  } else if (linked(owner.user)) {
    localStorage.removeItem(linkedKey);
  }
}
export function useCaptures(account, onNotice) {
  owner = account;
  notify = onNotice;
  banner.hidden = true;
  if (!owner) return;
  const old = "capture-" + owner.user.uid;
  if (localStorage.getItem(old)) {
    if (!localStorage.getItem(linkedKey))
      localStorage.setItem(linkedKey, owner.user.uid);
    localStorage.removeItem(old);
  }
  requestCaptures();
}
function offer(text, action) {
  label.textContent = text;
  button.textContent = action;
  button.onclick = () => linkCaptures(true);
  banner.hidden = false;
}
async function importPage(session, item) {
  const url = new URL(item.url);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !Number.isSafeInteger(item.time)
  )
    throw Error("Invalid capture");
  // Multiple open tabs and retries must target the same Firestore document.
  const bytes = new TextEncoder().encode(JSON.stringify([url.href, item.time]));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const id =
    "page-" +
    Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
  if (session !== owner || !linked(session.user))
    throw Error("Account changed");
  const key = session.user.uid + id;
  if (!writes.has(key)) {
    const write = session.save({
      id,
      type: "Website",
      title: String(item.title || url.hostname),
      body: String(item.body || ""),
      url: url.href,
      time: item.time,
    });
    writes.set(
      key,
      write.finally(() => writes.delete(key)),
    );
  }
  await writes.get(key);
}
window.addEventListener("message", async (e) => {
  if (
    e.origin !== location.origin ||
    e.source !== window ||
    e.data?.kind !== "echo-item" ||
    !owner
  )
    return;
  const { item, id } = e.data;
  const session = owner;
  if (!linked(session.user)) {
    offer(
      "Pages are waiting in this Chrome profile. Save them and future captures to " +
        session.user.email +
        "?",
      "Connect extension",
    );
    return;
  }
  try {
    await importPage(session, item);
    post("echo-ack", id);
    if (session === owner) {
      banner.hidden = true;
      notify("Page saved to your account");
    }
  } catch {
    if (session === owner)
      offer(
        "A page is still queued in Chrome. Check your connection and try again.",
        "Retry import",
      );
  }
});
window.addEventListener("online", requestCaptures);
window.addEventListener("focus", requestCaptures);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) requestCaptures();
});
