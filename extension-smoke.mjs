import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "vault-test-"));
cpSync("extension", dir, { recursive: true });
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json")));
const site = "http://127.0.0.1:5177/";
manifest.content_scripts[0].matches = [site + "*"];
manifest.content_scripts.push({
  matches: ["https://example.org/*"],
  js: ["capture.js"],
});
manifest.background = { service_worker: "fixture.js" };
writeFileSync(join(dir, "fixture.js"), "// Synthetic queue fixture");
writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
const context = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
context.setDefaultTimeout(20000);
const phoneBrowser = await chromium.launch({ channel: "chromium" });
const email = "ext" + Date.now() + "@example.com";
async function login(p, first) {
  await p.goto(site, { waitUntil: "domcontentloaded" });
  await p.locator("#login:enabled").waitFor();
  const [popup] = await Promise.all([
    p.waitForEvent("popup"),
    p.click("#login"),
  ]);
  await popup.waitForLoadState();
  if (first) {
    await popup.getByText("Add new account", { exact: false }).click();
    await popup.getByLabel("Email", { exact: true }).fill(email);
    await popup
      .getByRole("button", { name: "Sign in with Google.com" })
      .click();
  } else await popup.getByText(email, { exact: false }).first().click();
  await p.locator("#sync").getByText("Synced").waitFor({ state: "attached" });
}
try {
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  const seed = () =>
    worker.evaluate(() =>
      chrome.storage.local.set({
        "item:https://example.org/one": {
          url: "https://example.org/one",
          title: "Legacy article",
          body: "Imported text",
          time: 1680000000000,
        },
      }),
    );
  const count = () =>
    worker.evaluate(
      async () => Object.keys(await chrome.storage.local.get(null)).length,
    );
  await seed();
  const a = context.pages()[0];
  await login(a, true);
  await a.locator("#pending button").waitFor();
  assert.equal(await count(), 1);
  assert.equal(await a.locator(".card").count(), 0);
  await a.click("#pending button");
  await a.getByText("Legacy article", { exact: true }).waitFor();
  await a.getByText("Page saved to your account").waitFor();
  const phone = await phoneBrowser.newPage();
  await login(phone, false);
  await phone.getByText("Legacy article", { exact: true }).waitFor();
  assert.equal(await count(), 0);
  await seed();
  const article = await context.newPage();
  await article.route("https://example.org/**", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<title>New article</title><p>Automatic capture test</p>",
    }),
  );
  await article.goto("https://example.org/two");
  await phone.getByText("New article", { exact: true }).waitFor();
  assert.equal(await phone.locator(".card").count(), 2);
  for (let i = 0; i < 30 && (await count()); i++)
    await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(await count(), 0);
  console.log(
    "Legacy queue, consent, retry, live Chrome capture, Firestore acknowledgement and second profile passed",
  );
} finally {
  await context.close();
  await phoneBrowser.close();
}
