/* 第四轮验收：作者提的六点。
 * 墨潮 —— 构筑条不再压战场、敌弹朱红。
 * （军团已下线，本探针只查墨潮）
 * 跑法：先 npm run preview（5274），再 $env:QA_BASE='http://localhost:5274/'; node site/scripts/probe-r4-visual.mjs
 */
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const BASE = process.env.QA_BASE || 'http://localhost:5273/'
const OUT = 'D:/Projects/TxxT-Play/site/.qa/r4'
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
fs.mkdirSync(OUT, { recursive: true })

const b = await chromium.launch({ executablePath: CHROME, headless: true })
const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const errs = []
pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message))


/* 升级面板会一直冒出来把画面压暗；截图时临时藏掉，截完还原。 */
const hideOverlay = () => pg.evaluate(() => { const o = document.getElementById('rgOverlay'); if (o) o.style.visibility = 'hidden' })
const showOverlay = () => pg.evaluate(() => { const o = document.getElementById('rgOverlay'); if (o) o.style.visibility = '' })
const shoot = async (name, clip) => {
  await hideOverlay()
  await pg.waitForTimeout(80)
  await pg.screenshot(clip ? { path: `${OUT}/${name}.png`, clip } : { path: `${OUT}/${name}.png` })
  await showOverlay()
}
/* ---------------- 墨潮 ---------------- */
await pg.goto(BASE + '#momo', { waitUntil: 'networkidle' })
await pg.waitForTimeout(200)
await pg.click('.momo-play[data-game="rogue"]')
await pg.waitForTimeout(900)
console.log('rogue hook', await pg.evaluate(() => !!window.__rogue))

// 复刻作者截图的局面：Lv22 左右，六武器 + 十被动
await pg.evaluate(() => {
  const R = window.__rogue
  R.start()
  R.god(true)
  R.warp(200)
  for (const id of ['feibai', 'thunder', 'ember', 'orbit', 'seek', 'laser']) R.give(id, 5)
  for (const id of ['damage', 'attackSpeed', 'crit', 'critMul', 'move', 'hp', 'regen', 'armor', 'xp', 'area']) R.passive(id, 4)
})
await pg.waitForTimeout(900)

// warp 会连着弹好几次升级面板，先按 1 逐个选掉，否则画面被面板压暗
for (let i = 0; i < 16; i++) {
  const card = await pg.$('.rg-offers > *')
  if (!card) break
  await card.click()
  await pg.waitForTimeout(260)
}
await pg.waitForTimeout(400)

const build = await pg.evaluate(() => {
  const el = document.querySelector('.rg-build')
  if (!el) return null
  const r = el.getBoundingClientRect()
  const cv = document.querySelector('.rg canvas')
  const cr = cv ? cv.getBoundingClientRect() : null
  return {
    x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
    chips: document.querySelectorAll('.rg-build .rg-chip').length,
    canvasH: cr ? Math.round(cr.height) : 0,
    coverPct: cr ? +(r.height / cr.height * 100).toFixed(1) : 0,
  }
})
console.log('build', JSON.stringify(build))
await shoot('rogue-build')

// 悬停一个 chip，验名字浮标没有被裁掉
const tip = await pg.evaluate(() => {
  const c = document.querySelector('.rg-build .rg-chip')
  if (!c) return null
  const r = c.getBoundingClientRect()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, name: c.getAttribute('data-name') }
})
if (tip) {
  await pg.mouse.move(tip.x, tip.y)
  await pg.waitForTimeout(350)
  await shoot('rogue-chip-hover', { x: 0, y: 0, width: 760, height: 200 })
  console.log('hover chip', tip.name)
}

// 敌弹：放一批会射击的敌人，等弹幕铺开
await pg.evaluate(() => {
  const R = window.__rogue
  R.killAll()
  for (const k of ['caster', 'chanter', 'warder']) R.spawn(14, k)
})
await pg.waitForTimeout(3000)
for (let i = 0; i < 16; i++) {
  const card = await pg.$('.rg-offers > *')
  if (!card) break
  await card.click()
  await pg.waitForTimeout(260)
}
await pg.waitForTimeout(1200)
const shots = await pg.evaluate(() => {
  const g = window.__rogue.state ? window.__rogue.state() : null
  return g && g.eshots !== undefined ? g.eshots : 'n/a'
})
console.log('eshots', JSON.stringify(shots).slice(0, 120))
await shoot('rogue-eshots')

console.log('errors', errs.length, errs.slice(0, 4))
/* 必须显式关：漏了这行 node 会挂在 chromium 的管道上，命令行看起来像卡死 */
await b.close()
