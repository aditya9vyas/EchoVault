import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  await p.addInitScript(() =>
    navigator.serviceWorker?.addEventListener("message", (e) =>
      console.log(JSON.stringify(e.data)),
    ),
  );
  p.on("pageerror", console.error);
  p.on("console", (m) => console.log(m.text().slice(0, 180)));
  p.on("response", (r) => {
    if (r.status() > 399) console.log(r.status(), r.url());
  });
  await p.goto(process.env.VAULT_URL || "http://localhost:4173/EchoVault/", {
    waitUntil: "domcontentloaded",
  });
  await p.getByText("Local AI ready").waitFor({ timeout: 90000 });
  const q = p.locator("[type=search]");
  await q.fill("font families lettering");
  await p
    .getByText("The art of typography", { exact: true })
    .last()
    .waitFor({ timeout: 15000 });
  await q.fill("");
  const sample = await browser.newPage({
    viewport: { width: 660, height: 180 },
  });
  await sample.setContent(
    '<h1 style="font:54px Arial;margin:40px">OCEAN JOURNAL</h1>',
  );
  for (const [name, mimeType, buffer] of [
    ["scan.png", "image/png", await sample.screenshot()],
    ["reading.pdf", "application/pdf", await sample.pdf()],
  ]) {
    await p.click("#add");
    await p.setInputFiles("[type=file]", { name, mimeType, buffer });
    await p.click("form button");
    await p.waitForFunction(
      () =>
        !document.querySelector("dialog").open ||
        document.querySelector("#error")?.textContent,
    );
    if (await p.locator("dialog").isVisible())
      throw Error(await p.innerText("#error"));
    await p.locator(".open").filter({ hasText: name }).first().click();
    assert.match(await p.innerText(".body"), /OCEAN/i);
    await p.click("#close");
    console.log(name, "passed");
  }
  await p.click("#add");
  await p.fill("[name=title]", "Apricot research");
  await p.click("form button");
  await p.waitForSelector("dialog", { state: "hidden" });
  console.log(
    await p.evaluate(async () => [
      location.href,
      (await navigator.serviceWorker.getRegistration())?.active?.state,
      await caches.keys(),
    ]),
  );
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 90000,
  });
  await p.context().setOffline(true);
  await p.reload({ waitUntil: "domcontentloaded" });
  console.log("reloaded");
  await q.fill("apricot");
  await p.locator(".open").filter({ hasText: "Apricot" }).first().waitFor();
  await p.getByText("Local AI ready").waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  console.log("Offline reload, search, persistence and mobile width passed");
} finally {
  await browser.close();
}
