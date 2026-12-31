import { useCaptures, linked, linkCaptures, requestCaptures } from "./captures";
import "@fontsource-variable/manrope";
import "./style.css";
import "./wave";
import {
  createElement,
  Layers,
  Clock3,
  Star,
  Globe,
  Image,
  FileText,
  NotebookPen,
  Settings,
  Plus,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Menu,
  X,
  ShieldCheck,
  ArrowUpRight,
  Download,
  Trash2,
  Moon,
  Sun,
  CircleUserRound,
} from "lucide";
import { transaction, embed } from "./store";
import { extract } from "./files";
import { examples, poster } from "./examples";
import { rank } from "./search";
const $ = (s) => document.querySelector(s);
const icon = (i) => createElement(i).outerHTML;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const modal = $("dialog"),
  input = $("#search input"),
  results = $("#results");
const types = { Website: Globe, Image, PDF: FileText, Note: NotebookPen };
let items = [],
  page = "All memories",
  list = false,
  timer,
  delay,
  vector,
  revision = 0;
const ui = {
  add: Plus,
  menu: Menu,
  filters: SlidersHorizontal,
  settings: Settings,
  search: Search,
  grid: LayoutGrid,
  list: List,
};
for (const [key, i] of Object.entries(ui))
  $("#" + key).insertAdjacentHTML("afterbegin", icon(i));
function notify(text) {
  clearTimeout(timer);
  $("#toast").hidden = false;
  $("#toast").textContent = text;
  timer = setTimeout(() => ($("#toast").hidden = true), 4200);
}
window.onunhandledrejection = (e) => {
  console.error(e.reason);
  notify("Could not complete this action. " + e.reason.message);
};
function dialog(content) {
  modal.innerHTML = `<button id="close" aria-label="Close">${icon(X)}</button>${content}`;
  $("#close").onclick = () => modal.close();
  if (!modal.open) modal.showModal();
}
const urls = new Map();
function fileURL(x) {
  if (!urls.has(x.id)) urls.set(x.id, URL.createObjectURL(x.file));
  return urls.get(x.id);
}
function preview(x) {
  if (x.art) return `<div class="cover ${x.art}">${poster(x.art)}</div>`;
  if (x.type === "Image")
    return `<img class="cover" src="${fileURL(x)}" alt="">`;
  return `<div class="cover text ${x.type}"><div>${icon(types[x.type])} ${esc(x.body.slice(0, 165) || x.url || x.title)}</div></div>`;
}
const date = (x) =>
  new Date(x.time).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
function age(x) {
  const n = Math.floor((Date.now() - x.time) / 60000);
  return n < 1
    ? "Just now"
    : n < 60
      ? n + "m ago"
      : n < 1440
        ? Math.floor(n / 60) + "h ago"
        : date(x);
}
function render() {
  $("#newNote").hidden = page !== "Note";
  $("#page").textContent = page in types ? page + "s" : page;
  const nav = (key, i, count) =>
    `<button class="${key === page ? "active" : ""}" data-page="${key}">${icon(i)}${key in types ? key + "s" : key} <small>${count ?? ""}</small></button>`;
  $("nav").innerHTML =
    nav("All memories", Layers, items.length) +
    nav("Favorites", Star, items.filter((x) => x.star).length) +
    nav("Timeline", Clock3) +
    "<h4>Sources</h4>" +
    Object.entries(types)
      .map(([key, i]) =>
        nav(key, i, items.filter((x) => x.type === key).length),
      )
      .join("");
  const a = $("#from").value,
    b = $("#to").value;
  const sort = $("select").selectedIndex;
  $("#filters").classList.toggle("active", !!(a || b || sort));
  const all = rank(
    items.filter(
      (x) =>
        (page in types ? x.type === page : page !== "Favorites" || x.star) &&
        (!a || x.time >= +new Date(a + "T00:00")) &&
        (!b || x.time <= +new Date(b + "T23:59:59.999")),
    ),
    input.value,
    vector,
  );
  const timeline = page === "Timeline";
  if (timeline) all.sort((a, b) => b.time - a.time);
  else if (sort === 1) all.sort((a, b) => a.time - b.time);
  else if (sort === 2) all.sort((a, b) => a.title.localeCompare(b.title));
  $("h2").textContent = input.value
    ? "Search results"
    : page === "All memories" && !sort
      ? "Recent memories"
      : $("#page").textContent;
  $("#grid").classList.toggle("selected", !list);
  $("#list").classList.toggle("selected", list);
  results.className = list ? "rows" : "";
  let previous = "";
  results.innerHTML =
    all
      .map((x) => {
        const group =
          timeline && previous !== date(x) ? `<h3>${date(x)}</h3>` : "";
        previous = date(x);
        return `${group}<div class="card"><button class="open" data-open="${x.id}">${preview(x)}<div class="info"><small>${icon(types[x.type])}${x.type} · ${age(x)}</small><b>${esc(x.title)}</b><small>${esc(x.url ? new URL(x.url).hostname : x.art ? "Example" : x.file?.name || (account ? "Note" : "Local note"))}</small></div></button><button class="star ${x.star ? "gold" : ""}" data-star="${x.id}" aria-label="Toggle favorite" aria-pressed="${!!x.star}">${icon(Star)}</button></div>`;
      })
      .join("") ||
    '<div class="empty">No memories here yet. Try another search or add a memory.</div>';
}
function persist(x) {
  return transaction((s) => s.put(x));
}
async function save(x, starOnly = false) {
  if (account) return account.save(x, starOnly);
  const session = mode;
  await persist(x);
  if (mode !== session) return;
  items = [x, ...items.filter((t) => t.id !== x.id)];
  render();
  index();
}
async function remove(targets) {
  if (account) {
    await Promise.all(targets.map(account.remove));
    modal.close();
    return;
  }
  await transaction((s) => targets.forEach((t) => s.delete(t.id)));
  items = items.filter((t) => !targets.includes(t));
  for (const t of targets) {
    if (urls.has(t.id)) URL.revokeObjectURL(urls.get(t.id));
    urls.delete(t.id);
  }
  render();
  modal.close();
}
let busy = false;
async function index() {
  if (busy) return;
  busy = true;
  const state = $("#state");
  try {
    let x;
    while ((x = items.find((t) => !t.vector))) {
      state.textContent = "Indexing locally…";
      const v = await embed(x.title + " " + x.body);
      if (items.includes(x)) {
        x.vector = v;
        if (!account) await persist(x);
      }
    }
    state.innerHTML = icon(ShieldCheck) + " Local AI ready";
    if (input.value) search();
  } catch (e) {
    console.warn(e);
    state.textContent = "Keyword search only";
  } finally {
    busy = false;
  }
}
function search() {
  const n = ++revision;
  vector = null;
  clearTimeout(delay);
  render();
  if (input.value.trim())
    delay = setTimeout(async () => {
      try {
        const v = await embed(input.value);
        if (n === revision) {
          vector = v;
          render();
        }
      } catch {}
    }, 240);
}
input.oninput = search;
document.onkeydown = (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    input.focus();
  }
};
$("#menu").onclick = () => document.body.classList.toggle("show");
$("nav").onclick = (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  page = btn.dataset.page;
  document.body.classList.remove("show");
  input.value = "";
  search();
};
$("#filters").onclick = () => ($("#panel").hidden = !$("#panel").hidden);
$("#panel").onchange = render;
$("#reset").onclick = () => {
  $("#from").value = $("#to").value = "";
  $("select").selectedIndex = 0;
  render();
};
$("#grid").onclick = () => {
  list = false;
  render();
};
$("#list").onclick = () => {
  list = true;
  render();
};
results.onclick = async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const x = items.find((t) => t.id === (btn.dataset.star || btn.dataset.open));
  if (!x) return;
  if (btn.dataset.star) {
    await save({ ...x, star: !x.star }, true);
    return;
  }
  dialog(
    `<small>${x.type} · ${date(x)} ${x.art ? "· Example" : ""}</small><h2>${esc(x.title)}</h2>${x.type === "Image" ? preview(x) : ""}<p class="body">${esc(x.body)}</p><div class="actions">${x.url ? `<a target="_blank" rel="noreferrer" href="${esc(x.url)}">Open source ${icon(ArrowUpRight)}</a>` : ""}${x.file ? `<a href="${fileURL(x)}" download="${esc(x.file.name)}">Original ${icon(Download)}</a>` : ""}${!x.file ? '<button id="edit">Edit</button>' : ""}<button id="delete">${icon(Trash2)} Delete</button></div>`,
  );
  if ($("#edit"))
    $("#edit").onclick = () => (x.type === "Note" ? noteEditor(x) : editor(x));
  $("#delete").onclick = () => {
    if (confirm("Delete this memory?")) remove([x]);
  };
};
$("#newNote").onclick = () => noteEditor();
function noteEditor(x = {}) {
  const owner = account;
  dialog(`<h2>${x.id ? "Edit note" : "New note"}</h2>
 <form id="noteForm">
 <label>Title (optional)<input name="title" placeholder="Use the first line as the title" value="${esc(x.title || "")}"></label>
 <label>Note<textarea rows="10" placeholder="Start writing…" required></textarea></label>
 <p id="error" role="alert"></p>
 <button class="primary">Save note</button>
 </form>`);
  const form = $("#noteForm"),
    body = form.querySelector("textarea"),
    title = form.elements.namedItem("title"),
    button = form.querySelector("button"),
    error = $("#error");
  body.value = x.body || "";
  title.focus();
  form.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!button.disabled) form.requestSubmit();
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (button.disabled || owner !== account) return;
    const text = body.value;
    if (!text.trim()) {
      error.textContent = "Write something before saving.";
      body.focus();
      return;
    }
    button.disabled = true;
    button.textContent = "Saving…";
    try {
      await save({
        id: x.art ? crypto.randomUUID() : x.id || crypto.randomUUID(),
        time: x.time || Date.now(),
        type: "Note",
        title: title.value.trim() || text.trim().split(/\r?\n/)[0].slice(0, 80),
        body: text,
        star: x.star,
      });
      if (account !== owner || !form.isConnected) return;
      if (!x.id) {
        input.value = "";
        $("#reset").click();
        search();
      }
      modal.close();
      notify("Note saved");
    } catch (err) {
      error.textContent = err.message;
      button.disabled = false;
      button.textContent = "Save note";
    }
  };
}
function editor(x = {}) {
  const owner = account;
  dialog(`<h2>${x.id ? "Edit" : "Add"} memory</h2><form>
 ${x.id ? "" : '<label>Import an image, PDF or text file<input type="file" accept="image/png,image/jpeg,image/webp,.pdf,.txt,.md"></label>'}
 <label>Title<input name="title" placeholder="Give your memory a name" value="${esc(x.title || "")}"></label>
 <label>Website URL (optional)<input type="url" placeholder="https://" value="${esc(x.url || "")}"></label>
 <label>Notes or copied page text<textarea rows="5">${esc(x.body || "")}</textarea></label>
 <p id="error"></p><button class="primary">Save memory</button></form>`);
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const button = $("form button");
    try {
      const file = $("[type=file]")?.files[0],
        url = $("[type=url]").value.trim(),
        title = $("[name=title]").value.trim() || file?.name || url;
      if (!title) throw Error("Enter a title or select a file.");
      if (url && !/^https?:\/\//i.test(url))
        throw Error("Use an HTTP or HTTPS URL.");
      button.disabled = true;
      button.textContent = "Processing…";
      const data = file
        ? await extract(file)
        : { type: url ? "Website" : "Note", body: "" };
      const body = [$("textarea").value, data.body].filter(Boolean).join("\n");
      if (account !== owner) throw Error("Account changed");
      await save({
        id: x.art ? crypto.randomUUID() : x.id || crypto.randomUUID(),
        time: x.time || Date.now(),
        star: x.star,
        title,
        url,
        file,
        body,
        type: data.type,
      });
      modal.close();
      notify("Memory saved");
    } catch (err) {
      $("#error").textContent = err.message;
      button.disabled = false;
      button.textContent = "Save memory";
    }
  };
}
$("#add").onclick = () => editor();
$("#settings").onclick = () => {
  document.body.classList.remove("show");
  dialog(
    `<h2>Settings</h2><button id="backup">Export text and links</button><h3>Library</h3>${account ? "<p>Cloud memories belong to your Google account. Sign out on shared devices.</p>" : `<p>Memories stay in this browser profile. Clearing site data deletes them. Anyone using this profile can read them.</p><button id="examples">Remove examples</button>`}<h3>Browser extension</h3><p>Unzip the download. In Chrome Extensions enable Developer mode and choose Load unpacked. Select the extracted folder. Open the hosted vault to import saved pages.</p><a href="./echovault.zip" download>${icon(Download)} Download extension</a>`,
  );
  $("#backup").onclick = () => {
    const data = items
      .filter((x) => !x.art)
      .map(({ title, body, url, time, star, type }) => ({
        title,
        body,
        url,
        time,
        star,
        type,
      }));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.download = "echovault-library.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  if ($("#examples"))
    $("#examples").onclick = () => remove(items.filter((x) => x.art));
};
let account = null,
  cloud,
  mode = 0;
const media = matchMedia("(prefers-color-scheme: dark)");
function paint() {
  const dark = localStorage.theme
    ? localStorage.theme === "dark"
    : media.matches;
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").innerHTML = icon(dark ? Sun : Moon);
  $("#theme").title = dark ? "Light mode" : "Dark mode";
}
paint();
media.onchange = paint;
$("#theme").onclick = () => {
  localStorage.theme = document.documentElement.classList.contains("dark")
    ? "light"
    : "dark";
  paint();
};
function status(text, error = false) {
  $("#sync").classList.toggle("error", error);
  $("#sync").textContent = text;
  if ($("#cloudState")) $("#cloudState").textContent = text;
}
async function switchLibrary(next, records) {
  if (next && account === next) {
    for (const id of urls.keys())
      if (!records.some((x) => x.id === id)) {
        URL.revokeObjectURL(urls.get(id));
        urls.delete(id);
      }
    items = records;
    render();
    index();
    return;
  }
  const locked = !next && !localDemo;
  $("main").hidden = $("aside").hidden = locked;
  $("#welcome").hidden = !locked;
  $("#login").disabled = false;
  $("#authStatus").textContent = "";
  $("#add").disabled = false;
  $("#account").disabled = false;
  const current = ++mode;
  account = next;
  useCaptures(account, notify);
  modal.close();
  document.body.classList.remove("show");
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  items = [];
  input.value = "";
  page = "All memories";
  $("#reset").click();
  search();
  $("#account").innerHTML =
    icon(CircleUserRound) +
    "<span>" +
    esc(account ? account.user.displayName || account.user.email : "Account") +
    "</span>";
  if (locked) {
    results.replaceChildren();
    return;
  }
  if (!account) {
    const local = await transaction((s) => s.getAll());
    if (mode !== current) return;
    if (!local.length && !localStorage.started) {
      await transaction((s) => examples.forEach((x) => s.put(x)));
      local.push(...examples);
    }
    if (mode !== current) return;
    localStorage.started = "1";
    items = local;
    status("On this device");
  } else items = records;
  render();
  index();
}
$("#account").onclick = () => {
  const owner = account;

  dialog(
    owner
      ? `<h2>My account</h2><b>${esc(owner.user.email)}</b><p id="cloudState">${esc($("#sync").textContent)}</p><p>Changes sync across devices signed in with this Google account. Each file can be up to 8.4 MB.</p>
 <button id="import">Copy local memories to cloud</button>
 <label><input id="capture" type="checkbox" ${linked(owner.user) ? "checked" : ""}> Import extension captures to this account</label><button id="retryCapture">Check for queued pages</button>
 <button id="logout">Sign out</button><p id="feedback"></p>`
      : "<h2>Local demo</h2><p>This test build uses browser storage.</p>",
  );
  const action = (id, fn) => {
    const button = $(id);
    if (!button) return;
    const feedback = $("#feedback");
    button.onclick = async () => {
      button.disabled = true;
      try {
        await fn(feedback);
      } catch (e) {
        feedback.textContent = e.message;
      } finally {
        button.disabled = false;
      }
    };
  };

  action("#logout", () => cloud.logout());
  action("#import", async (feedback) => {
    const local = (await transaction((s) => s.getAll())).filter(
      (x) => !x.art && !items.some((y) => y.id === x.id),
    );
    if (!local.length) {
      feedback.textContent = "No new local memories.";
      return;
    }
    if (
      !confirm(
        "Copy " +
          local.length +
          " memories, including files, to " +
          owner.user.email +
          "?",
      )
    )
      return;
    let count = 0;
    for (const x of local) {
      await owner.save(x);
      feedback.textContent = ++count + " copied. Local copies kept.";
    }
  });
  if (owner) {
    $("#capture").onchange = (e) => linkCaptures(e.target.checked);
    $("#retryCapture").onclick = () => {
      modal.close();
      requestCaptures();
    };
  }
};
const emulate = import.meta.env.DEV && import.meta.env.VITE_EMULATE === "true";
const config = emulate
  ? {
      projectId: "demo-echovault",
      apiKey: "demo",
      authDomain: "demo-echovault.firebaseapp.com",
    }
  : JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG || "null");
const localDemo = !config && import.meta.env.VITE_LOCAL_DEMO === "true";
function chooseSignup(signup) {
  $("#signin").setAttribute("aria-pressed", String(!signup));
  $("#signup").setAttribute("aria-pressed", String(signup));
  $("#greeting").textContent = signup ? "Create your account" : "Welcome back";
  $("#intro").textContent = signup
    ? "Save articles, notes and files in one private library across your devices."
    : "Log in to search your private library.";
  $("#login span").textContent = signup
    ? "Sign up with Google"
    : "Log in with Google";
}
$("#signin").onclick = () => chooseSignup(false);
$("#signup").onclick = () => chooseSignup(true);
$("#login").onclick = async () => {
  $("#login").disabled = true;
  $("#authStatus").textContent = "Continue in the Google window.";
  try {
    await cloud.login();
  } catch (err) {
    $("#authStatus").textContent =
      err.code === "auth/popup-blocked"
        ? "Allow pop-ups for EchoVault and try again."
        : err.code === "auth/popup-closed-by-user"
          ? "Window closed. You can try again."
          : "Could not connect to Google. Check your connection and try again.";
  } finally {
    $("#login").disabled = false;
  }
};
if (config) {
  try {
    const { connect } = await import("./cloud");
    cloud = connect(config, switchLibrary, status, emulate);
  } catch {
    $("#authStatus").textContent = "Sign-in unavailable. Reconnect and reload.";
  }
} else if (localDemo) await switchLibrary(null);
else $("#authStatus").textContent = "Sign-in unavailable. Please reload later.";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
