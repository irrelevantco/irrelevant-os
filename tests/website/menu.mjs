import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.goto("http://127.0.0.1:3431/#about");
  await page.click("#menuOpen");
  await page.evaluate(() => {
    document
      .querySelectorAll("#menuGroups details")
      .forEach((d) => (d.open = true));
  });
  for (const width of [320, 360, 390, 430, 600, 768, 800, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 640 });
    const failures = await page.evaluate(() => {
      const failed = [];
      const menu = document.querySelector("#siteMenu");
      if (
        menu.scrollWidth > menu.clientWidth ||
        menu.getBoundingClientRect().right > innerWidth
      )
        failed.push("dialog");
      for (const node of menu.querySelectorAll("summary, #menuGroups button")) {
        const css = getComputedStyle(node);
        if (
          node.scrollWidth > node.clientWidth ||
          node.scrollHeight > node.clientHeight ||
          node.getBoundingClientRect().height < 44 ||
          parseFloat(css.paddingLeft) < 10 ||
          parseFloat(css.paddingRight) < 10
        )
          failed.push(node.textContent);
      }
      return failed;
    });
    assert.deepEqual(failures, [], String(width));
  }
  for (const group of [0, 1]) {
    const button = page.locator("#menuGroups summary button").nth(group);
    await button.click();
    await page.click("#menuOpen");
    assert.equal(await button.getAttribute("aria-current"), "page");
  }
  for (const links of await page
    .locator(".owner-contact")
    .evaluateAll((groups) =>
      groups.map((g) => [...g.querySelectorAll("a")].map((a) => a.href)),
    )) {
    assert.deepEqual(links, [
      "tel:+18145047100",
      "mailto:contact.irrelevantcollective@gmail.com",
      "https://instagram.com/irrelevantcollective",
    ]);
  }
  console.log("Menu and contact links passed at 10 widths");
} finally {
  await browser.close();
}
