/* 首页验收：两个区（应用 / 墨墨）、两个游戏（墨潮 / 稿子大亨）、三条下载。
 * 2026-12-01 · 站点只留两款游戏之后重写：原来「12 台逐台开合 + 4 列 3 行」的断言全部作废。
 *
 * 用法：
 *   npm run preview                       # 5274
 *   node scripts/qa-hall.mjs              # 或 QA_BASE=https://…/ node scripts/qa-hall.mjs
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASE = process.env.QA_BASE || 'http://localhost:5274/';
const OUT = path.resolve('.qa');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const report = { base: BASE, generatedAt: new Date().toISOString(), cases: [] };

async function openPage(width, height, userAgent, isMobile = false) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    userAgent,
    isMobile,
    hasTouch: isMobile,
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return { context, page, errors };
}

/* 墨潮的 Esc 是分层的（先关局内面板，再关机台），循环按到真的关掉 */
async function exitMachine(page) {
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);
    const on = await page.evaluate(() => !!document.querySelector('#modal')?.classList.contains('is-on'));
    if (!on) return true;
  }
  await page.click('#modal .m-close');
  await page.waitForTimeout(200);
  return page.evaluate(() => !document.querySelector('#modal')?.classList.contains('is-on'));
}

async function probeDownload(href) {
  const url = new URL(href, BASE).href;
  try {
    const raw = execFileSync('curl.exe', ['-sS', '-I', '-L', '--max-time', '30', url], {
      encoding: 'utf8',
      windowsHide: true,
    });
    const blocks = raw.split(/\r?\n\r?\n/).filter((b) => b.trim());
    const last = blocks[blocks.length - 1] || '';
    const status = Number((/HTTP\/[\d.]+ (\d+)/.exec(last) || [])[1] || 0);
    const type = (/content-type:\s*([^\r\n]+)/i.exec(last) || [])[1]?.trim() || '';
    const length = (/content-length:\s*(\d+)/i.exec(last) || [])[1] || '';
    return { href, status, type, length };
  } catch {
    return { href, status: 0, type: '', length: '' };
  }
}

const zoneState = (page) => page.evaluate(() => ['download', 'momo'].map((k) => {
  const el = document.getElementById(k);
  return { key: k, visible: !!el && el.offsetParent !== null };
}));

/* ---------------- 桌面 1440×900 ---------------- */
{
  const { context, page, errors } = await openPage(1440, 900);

  const base = await page.evaluate(() => ({
    title: document.title,
    tabs: Array.from(document.querySelectorAll('[data-tab]')).map((t) => ({
      key: t.dataset.tab,
      text: t.textContent.replace(/\s+/g, ' ').trim(),
      on: t.classList.contains('is-on'),
      sel: t.getAttribute('aria-selected'),
    })),
    zones: {
      download: !!document.querySelector('#download'),
      momo: !!document.querySelector('#momo'),
      games: !!document.querySelector('#games'),
    },
    apps: Array.from(document.querySelectorAll('#download .app-card')).map((c) => ({
      name: c.querySelector('.app-name')?.textContent.trim(),
      kicker: c.querySelector('.app-kicker')?.textContent.replace(/\s+/g, ' ').trim(),
      line: c.querySelector('.app-line')?.textContent.replace(/\s+/g, ' ').trim(),
    })),
    downloads: Array.from(document.querySelectorAll('#download .tx-ticket')).map((a) => ({
      href: a.getAttribute('href'),
      text: a.textContent.replace(/\s+/g, ' ').trim(),
    })),
    install: Array.from(document.querySelectorAll('.install-step')).map((s) => ({
      no: s.querySelector('b')?.textContent.trim(),
      title: s.querySelector('.install-title')?.textContent.trim(),
    })),
    docWidth: document.documentElement.scrollWidth,
    inner: window.innerWidth,
    zoneH: {
      download: Math.round(document.querySelector('#download').getBoundingClientRect().height),
      viewport: window.innerHeight,
    },
  }));
  base.zonesAtBoot = await zoneState(page);
  await page.screenshot({ path: path.join(OUT, 'hall-desktop-apps.png') });

  const downloadChecks = [];
  for (const d of base.downloads) downloadChecks.push({ ...(await probeDownload(d.href)), text: d.text });

  /* ---- 墨墨页签：两张卡、一个弹层入口、一个整页入口 ---- */
  await page.click('[data-tab="momo"]');
  await page.waitForTimeout(400);
  base.momo = await page.evaluate(() => ({
    hash: location.hash,
    sel: document.querySelector('[data-tab="momo"]')?.getAttribute('aria-selected'),
    cards: Array.from(document.querySelectorAll('#momo .momo-card')).map((c) => c.querySelector('.app-name')?.textContent.trim()),
    play: Array.from(document.querySelectorAll('#momo .momo-play')).map((b) => ({
      tag: b.tagName.toLowerCase(),
      game: b.getAttribute('data-game'),
      href: b.getAttribute('href'),
      text: b.textContent.replace(/\s+/g, ' ').trim(),
    })),
    note: document.querySelector('#momo .zone-note')?.textContent.replace(/\s+/g, ' ').trim(),
    cardH: Array.from(document.querySelectorAll('#momo .momo-card')).map((c) => Math.round(c.getBoundingClientRect().height)),
    docWidth: document.documentElement.scrollWidth,
  }));
  base.zonesOnMomo = await zoneState(page);
  await page.screenshot({ path: path.join(OUT, 'hall-desktop-momo.png') });

  /* ---- 墨潮：开 → 铺满 → 关 ---- */
  await page.click('[data-game="rogue"]');
  await page.waitForTimeout(1200);
  base.rogueOpen = await page.evaluate(() => {
    const modal = document.querySelector('#modal');
    const pane = document.querySelector('#pane-rogue');
    const r = pane?.getBoundingClientRect();
    return {
      on: modal?.classList.contains('is-on'),
      hidden: modal?.getAttribute('aria-hidden'),
      name: document.querySelector('#mName')?.textContent.trim(),
      hintKeys: document.querySelectorAll('#mHint b').length,
      bodyOverflow: getComputedStyle(document.body).overflow,
      paneW: Math.round(r?.width || 0),
      paneH: Math.round(r?.height || 0),
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      rogueDom: document.querySelector('#rogueRoot')?.childElementCount,
    };
  });
  await page.screenshot({ path: path.join(OUT, 'hall-desktop-rogue.png') });
  base.rogueClosed = await exitMachine(page);
  base.afterClose = await page.evaluate(() => ({
    on: document.querySelector('#modal')?.classList.contains('is-on'),
    hidden: document.querySelector('#modal')?.getAttribute('aria-hidden'),
    bodyOverflow: getComputedStyle(document.body).overflow,
  }));

  /* ---- 后退 / 前进留在站内 ---- */
  const navSnap = () => page.evaluate(() => ({
    hash: location.hash,
    on: Array.from(document.querySelectorAll('[data-tab]')).filter((t) => t.classList.contains('is-on')).map((t) => t.dataset.tab).join('|'),
  }));
  await page.goBack();
  await page.waitForTimeout(400);
  base.back = await navSnap();
  await page.goForward();
  await page.waitForTimeout(400);
  base.forward = await navSnap();

  /* ---- 稿子大亨整页 ---- */
  const paper = await page.evaluate(async () => {
    const r = await fetch('/idle/paper/', { cache: 'no-store' });
    const t = await r.text();
    return { status: r.status, hasGame: t.includes('./game.js'), hasBack: t.includes('momo') };
  });

  /* ---- 旧地址：/ink/ 与 /idle/army/ 必须不在了 ----
     单开一张没有 console 监听的页去取：404 是期望结果，但页面里 fetch 一个 404 会往
     console 写一条 "Failed to load resource"，那是检查本身的噪音，不该算站点的错。 */
  const probe = await context.newPage();
  await probe.goto(BASE, { waitUntil: 'domcontentloaded' });
  const gone = await probe.evaluate(async () => {
    const out = {};
    for (const p of ['/ink/', '/idle/army/', '/idle/feed/']) {
      const r = await fetch(p, { cache: 'no-store' });
      out[p] = r.status;
    }
    return out;
  });
  await probe.close();

  report.cases.push({ viewport: 'desktop 1440x900', base, downloads: downloadChecks, paper, gone, errors });
  await context.close();
}

/* ---------------- 手机 390×844 ---------------- */
{
  const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  const { context, page, errors } = await openPage(390, 844, UA, true);
  const mobile = await page.evaluate(() => ({
    inner: window.innerWidth,
    doc: document.documentElement.scrollWidth,
    barH: Math.round(document.querySelector('.bar').getBoundingClientRect().height),
    tabs: Array.from(document.querySelectorAll('[data-tab]')).filter((t) => t.offsetWidth > 0).length,
    cards: document.querySelectorAll('#download .app-card').length,
    installCols: getComputedStyle(document.querySelector('.install')).gridTemplateColumns,
  }));
  await page.screenshot({ path: path.join(OUT, 'hall-mobile-apps.png') });

  await page.click('[data-tab="momo"]');
  await page.waitForTimeout(400);
  mobile.momo = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    cards: Array.from(document.querySelectorAll('#momo .momo-card')).map((c) => Math.round(c.getBoundingClientRect().width)),
    firstCardTop: Math.round(document.querySelector('#momo .momo-card').getBoundingClientRect().top),
  }));
  await page.screenshot({ path: path.join(OUT, 'hall-mobile-momo.png') });

  await page.click('[data-game="rogue"]');
  await page.waitForTimeout(1200);
  mobile.rogue = await page.evaluate(() => ({
    on: document.querySelector('#modal')?.classList.contains('is-on'),
    doc: document.documentElement.scrollWidth,
    paneW: Math.round(document.querySelector('#pane-rogue').getBoundingClientRect().width),
    hintShown: getComputedStyle(document.querySelector('#mHint')).display !== 'none',
    closeBox: (() => { const r = document.querySelector('#modal .m-close').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
  }));
  await page.screenshot({ path: path.join(OUT, 'hall-mobile-rogue.png') });
  mobile.closed = await exitMachine(page);

  report.cases.push({ viewport: 'mobile 390x844', mobile, errors });
  await context.close();
}

await browser.close();
report.ok = report.cases.every((c) => c.errors.length === 0);
fs.writeFileSync(path.join(OUT, 'qa-hall.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
