import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = async (email, fresh) => {
    const p = await browser.newPage();
    p.setDefaultTimeout(25000);
    p.on("pageerror", console.error);
    await p.goto("http://127.0.0.1:5177/", { waitUntil: "domcontentloaded" });
    await p.locator("#login:enabled").waitFor();
    assert(await p.locator("main").isHidden());
    if (fresh) await p.click("#signup");
    const [popup] = await Promise.all([
      p.waitForEvent("popup"),
      p.click("#login"),
    ]);
    await popup.waitForLoadState();
    if (fresh) {
      await popup.getByText("Add new account", { exact: false }).click();
      await popup.getByLabel("Email", { exact: true }).fill(email);
      await popup
        .getByRole("button", { name: "Sign in with Google.com" })
        .click();
    } else await popup.getByText(email, { exact: false }).first().click();
    await p.locator("#sync").getByText("Synced").waitFor({ state: "attached" });
    return p;
  };
  const email = "vault" + Date.now() + "@example.com";
  const a = await page(email, true);
  const phone = await page(email, false);
  await phone.setViewportSize({ width: 390, height: 844 });
  const b = await page("other" + email, true);
  await a.click('[data-page="Note"]');
  await a.click("#newNote");
  await a.fill("#noteForm textarea", "Meeting ideas\nPlan the next release");
  await a.click("#noteForm button");
  await phone.getByText("Meeting ideas", { exact: true }).click();
  await phone.click("#edit");
  await phone.fill("#noteForm input", "Release plan");
  await phone.fill("#noteForm textarea", "Edited on mobile");
  await phone.click("#noteForm button");
  await a.getByText("Release plan", { exact: true }).click();
  assert.equal(await a.innerText(".body"), "Edited on mobile");
  a.once("dialog", (d) => d.accept());
  await a.click("#delete");
  await phone.locator(".empty").waitFor();
  await a.click('[data-page="All memories"]');
  console.log("Notes creation, first-line title, mobile edit and sync passed");
  await a.click("#add");
  await a.fill("[name=title]", "Private article");
  await a.fill("textarea", "Article content");
  await a.fill("[type=url]", "https://example.com");
  await a.click("form button");
  await phone.getByText("Private article").waitFor();
  await phone.click(".star");
  await a.locator(".gold").waitFor();
  assert.equal(await b.locator(".card").count(), 0);
  await a.click(".open");
  a.on("dialog", (d) => d.accept());
  await a.click("#delete");
  await phone.locator(".empty").waitFor();
  await a.click("#add");
  await a.setInputFiles("[type=file]", {
    name: "large.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(710000, 65),
  });
  await a.click("form button");
  await phone.locator(".open").first().click();
  assert.equal((await phone.innerText(".body")).length, 710000);
  await phone.click("#close");
  console.log("Multi-part file transfer passed");
  await phone.click("#theme");
  const dark = await phone.locator("html").getAttribute("class");
  await phone.reload();
  await phone
    .locator("#sync")
    .getByText("Synced")
    .waitFor({ state: "attached" });
  assert.equal(await phone.locator("html").getAttribute("class"), dark);
  assert(await phone.evaluate(() => document.body.scrollWidth <= innerWidth));
  await phone.click("#account");
  await phone.click("#logout");
  await phone.locator("#login:enabled").waitFor();
  assert(await phone.locator("main").isHidden());
  assert.equal(await phone.locator(".card").count(), 0);
  console.log(
    "Account creation, sign-in, article sync, favorites, isolation, deletion, mobile layout, theme persistence and logout passed",
  );
} finally {
  await browser.close();
}
