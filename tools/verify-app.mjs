#!/usr/bin/env node
/**
 * End-to-end headless Chrome verification gate for the Svelte 5 + SvelteKit production build.
 * Boots `vp preview`, visits `/`, `/progress`, and `/pattern/transition.preloader-tiles-become-hero`
 * across desktop (1440x900), tablet (768x1024), and mobile (390x844), under both normal motion
 * and `prefers-reduced-motion: reduce`, exercises search/filter/pagination/inline-play/dialog/nav,
 * and fails closed on ANY console error, page error, HTTP >= 400 response, horizontal overflow,
 * or stuck `opacity: 0` element.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("./node_modules/playwright");

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROME_APP = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(url, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await sleep(200);
  }
  throw new Error(`Preview server at ${url} did not respond within ${timeoutMs} ms`);
}

async function auditViewport(page, label, url, viewport, reducedMotion) {
  await page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : "no-preference" });
  await page.setViewportSize(viewport);
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  const onConsole = (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  };
  const onPageError = (err) => pageErrors.push(String(err));
  const onResponse = (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("response", onResponse);

  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 25_000 });
    await page.waitForTimeout(700);

    const metrics = await page.evaluate(() => {
      const docEl = document.documentElement;
      const overflowPx = Math.max(0, docEl.scrollWidth - window.innerWidth);
      const revealEls = [...document.querySelectorAll("[data-reveal]")];
      const stuckHidden = revealEls.filter(
        (el) => Number(getComputedStyle(el).opacity) < 0.9,
      ).length;
      const h1Text = document.querySelector("h1")?.textContent?.trim() ?? "";
      return {
        scrollWidth: docEl.scrollWidth,
        innerWidth: window.innerWidth,
        overflowPx,
        revealCount: revealEls.length,
        stuckHidden,
        h1Text,
      };
    });

    const ok =
      consoleErrors.length === 0 &&
      pageErrors.length === 0 &&
      failedRequests.length === 0 &&
      metrics.overflowPx === 0 &&
      metrics.stuckHidden === 0;

    return {
      label,
      url,
      viewport: `${viewport.width}x${viewport.height}`,
      reducedMotion,
      ok,
      consoleErrors,
      pageErrors,
      failedRequests,
      ...metrics,
    };
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("response", onResponse);
  }
}

async function main() {
  const server = spawn(
    "vp",
    ["preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    {
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    },
  );

  let browser;
  try {
    await waitForServer(`${BASE_URL}/`);

    browser = await chromium.launch({
      headless: true,
      executablePath: fs.existsSync(CHROME_APP) ? CHROME_APP : undefined,
    });

    const context = await browser.newContext();
    const page = await context.newPage();

    const checks = [
      ["Home Desktop (normal)", `${BASE_URL}/`, { width: 1440, height: 900 }, false],
      ["Home Desktop (reduced-motion)", `${BASE_URL}/`, { width: 1440, height: 900 }, true],
      ["Home Tablet (normal)", `${BASE_URL}/`, { width: 768, height: 1024 }, false],
      ["Home Mobile (normal)", `${BASE_URL}/`, { width: 390, height: 844 }, false],
      ["Home Mobile (reduced-motion)", `${BASE_URL}/`, { width: 390, height: 844 }, true],
      ["Progress Desktop (normal)", `${BASE_URL}/progress`, { width: 1440, height: 900 }, false],
      ["Progress Mobile (normal)", `${BASE_URL}/progress`, { width: 390, height: 844 }, false],
      [
        "Pattern Inspector Desktop",
        `${BASE_URL}/pattern/transition.preloader-tiles-become-hero`,
        { width: 1440, height: 900 },
        false,
      ],
      [
        "Pattern Inspector Mobile",
        `${BASE_URL}/pattern/transition.preloader-tiles-become-hero`,
        { width: 390, height: 844 },
        false,
      ],
    ];

    const results = [];
    for (const [label, url, viewport, reduced] of checks) {
      const res = await auditViewport(page, label, url, viewport, reduced);
      results.push(res);
      const status = res.ok ? "PASS" : "FAIL";
      console.log(
        `[${status}] ${res.label} (${res.viewport}, rm=${res.reducedMotion}) overflow=${res.overflowPx}px stuck=${res.stuckHidden} consoleErr=${res.consoleErrors.length} pageErr=${res.pageErrors.length} httpErr=${res.failedRequests.length}`,
      );
      if (!res.ok) {
        console.error("  details:", JSON.stringify(res, null, 2));
      }
    }

    // Interactive end-to-end flow on Desktop 1440x900
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width: 1440, height: 900 });
    const flowErrors = [];
    page.on("console", (m) => {
      if (m.type() === "error") flowErrors.push(`console: ${m.text()}`);
    });
    page.on("pageerror", (e) => flowErrors.push(`pageerror: ${e}`));
    page.on("response", (r) => {
      if (r.status() >= 400) flowErrors.push(`http ${r.status()}: ${r.url()}`);
    });

    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    // Wait for full catalog hydration (dynamically read from catalog.json so it tracks growth)
    const catalogEntries = JSON.parse(fs.readFileSync(path.resolve("catalog.json"), "utf8"));
    const expectedCount = Array.isArray(catalogEntries) ? catalogEntries.length : 5000;
    const expectedFormatted = expectedCount.toLocaleString("en-US");
    await page.waitForFunction(
      (label) => document.body.textContent?.includes(label),
      expectedFormatted,
      { timeout: 15_000 },
    );

    // Search for the pattern we fixed in Phase 1
    const searchInput = page.locator('input[type="search"]').first();
    await searchInput.fill("preloader-tiles-become-hero");
    await page.waitForTimeout(200);
    const matchingCards = await page.locator("article.card").count();
    if (matchingCards !== 1) {
      throw new Error(
        `Expected 1 card for search 'preloader-tiles-become-hero', got ${matchingCards}`,
      );
    }

    // Open native <dialog> Stage 1280x720 viewer
    await page.locator("article.card button", { hasText: "Stage 1280×720" }).click();
    await page.waitForTimeout(500);
    const dialogOpen = await page.evaluate(() => {
      const dlg = document.querySelector("dialog.stage-dialog");
      return Boolean(dlg && dlg.open && dlg.querySelector("iframe"));
    });
    if (!dialogOpen) throw new Error("Native <dialog> Stage Viewer failed to open with iframe");

    // Close via Escape key
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    const dialogClosed = await page.evaluate(() => {
      const dlg = document.querySelector("dialog.stage-dialog");
      return Boolean(dlg && !dlg.open);
    });
    if (!dialogClosed) throw new Error("Native <dialog> Stage Viewer did not close on Escape");

    // Reset filters, test inline Play live / Stop live, and test Next page
    await page.locator("button.reset-btn").click();
    await page.waitForTimeout(200);
    const firstCard = page.locator("article.card").first();
    await firstCard.locator("button.action-primary").click();
    await page.waitForTimeout(400);
    const hasLiveIframe = (await firstCard.locator("iframe").count()) === 1;
    if (!hasLiveIframe) {
      // Some cards open in full-size dialog if marked fullSizeOnly; close dialog if so
      const dlgStillOpen = await page.evaluate(
        () => document.querySelector("dialog.stage-dialog")?.open ?? false,
      );
      if (dlgStillOpen) {
        await page.keyboard.press("Escape");
      } else {
        throw new Error("Play button neither mounted inline iframe nor opened Stage dialog");
      }
    } else {
      await firstCard.locator("button.action-primary").click();
      await page.waitForTimeout(150);
    }

    await page.locator('nav[aria-label="Pagination top"] button', { hasText: "Next →" }).click();
    await page.waitForTimeout(250);
    const page2Text = await page.locator('nav[aria-label="Pagination top"]').textContent();
    if (!page2Text?.includes("Page 2")) {
      throw new Error(`Pagination did not advance to Page 2: ${page2Text}`);
    }

    // Capture a screenshot of the home page for visual inspection
    await page.locator('nav[aria-label="Pagination top"] button', { hasText: "First" }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.resolve("build", "verify-home-desktop.png") });

    console.log(
      `[PASS] Interactive flow: hydration=${expectedCount} search=1 dialog=open/esc inlinePlay=ok pagination=page2 flowErrors=${flowErrors.length}`,
    );

    if (flowErrors.length > 0 || results.some((r) => !r.ok)) {
      console.error("Flow errors:", flowErrors);
      process.exitCode = 1;
    }
  } finally {
    await browser?.close();
    if (server.pid) {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch {
        server.kill("SIGTERM");
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
