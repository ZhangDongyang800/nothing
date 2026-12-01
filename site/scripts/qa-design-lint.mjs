/* 设计系统检查：不跑浏览器，只读文件。
 *
 * 检查项：
 *   1. 令牌产物同步（tokens.css ↔ tokens.ts ↔ public/tokens.css）
 *   2. 令牌文件自身不重复定义、不自引用
 *   3. 旧的四套变量表只剩别名，不再写色值
 *   4. src/ui（strict 区）不出现裸色/裸字号/裸阴影/裸圆角/裸层级
 *   5. 字号下限：strict 区禁止 < 11px；全站统计 < 12px 的声明数
 *   6. !important 与 z-index 白名单
 *   7. 断点值白名单：新增断点必须先登记理由
 *
 * 用法：node scripts/qa-design-lint.mjs [--json]
 * 退出码：有 error 时为 1。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const problems = [];
const warnings = [];
const err = (file, msg) => problems.push({ file, msg });
const warn = (file, msg) => warnings.push({ file, msg });

/* ---------- 1. 令牌产物同步 ---------- */
try {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-tokens.mjs'), '--check'], { stdio: 'pipe' });
} catch (e) {
  err('scripts/build-tokens.mjs', 'tokens.ts / public/tokens.css 与 tokens.css 不同步（跑 npm run tokens）');
}

/* ---------- 2. 令牌表：唯一性与自引用 ---------- */
const tokensCss = read('src/styles/tokens.css');
/* @media 里的同名声明知是响应式覆写，只检查基础块内的唯一性 */
const baseBlock = tokensCss.split('@media')[0];
const decls = [...baseBlock.matchAll(/(--tx-[a-z0-9-]+)\s*:\s*([^;]+);/g)];
const seen = new Map();
for (const [, name, value] of decls) {
  if (seen.has(name)) err('src/styles/tokens.css', `${name} 重复定义`);
  seen.set(name, value.trim());
}
const allDecls = [...tokensCss.matchAll(/(--tx-[a-z0-9-]+)\s*:\s*([^;]+);/g)];
for (const [, name, value] of allDecls) {
  if (new RegExp(`var\\(${name}\\)`).test(value)) err('src/styles/tokens.css', `${name} 自引用`);
}
const tokenCount = seen.size;
if (tokenCount < 40) err('src/styles/tokens.css', `令牌数量异常（${tokenCount}），是不是被截断了`);

/* ---------- 3. 旧变量表只剩别名 ---------- */
const legacy = [
  ['src/themes/hall/hall.css', /--nb-[a-z-]+\s*:\s*([^;]+);/g],
  ['src/themes/hall/rogue/rogue.css', /--(paper|sheet|ink|line|coral|gold|green|blue)\s*:\s*([^;]+);/g],
  ['public/idle/core.css', /--(paper|sheet|ink|yellow|blue|coral|green|edge|shadow|font|heavy|mono)\s*:\s*([^;]+);/g],
];
for (const [file, re] of legacy) {
  const text = read(file);
  for (const m of text.matchAll(re)) {
    const value = m[m.length - 1].trim();
    if (/^#[0-9a-f]{3,8}$/i.test(value) || /^rgba?\(/i.test(value)) {
      err(file, `旧变量 ${m[1]} 仍写死色值 ${value}，应指向 var(--tx-*)`);
    }
  }
}

/* ---------- 4/5. strict 区：src/ui ---------- */
const uiDir = path.join(ROOT, 'src/ui');
const uiFiles = fs.readdirSync(uiDir).filter((f) => f.endsWith('.css'));
const stats = { hex: 0, tinyFont: 0, rawShadow: 0, rawRadius: 0, rawZ: 0, important: 0 };

for (const f of uiFiles) {
  const rel = `src/ui/${f}`;
  const css = fs.readFileSync(path.join(uiDir, f), 'utf8');

  for (const m of css.matchAll(/#[0-9a-f]{3,8}\b/gi)) { stats.hex++; err(rel, `裸色值 ${m[0]}`); }
  for (const m of css.matchAll(/rgba?\([^)]*\)/gi)) { stats.hex++; err(rel, `裸色值 ${m[0]}`); }

  for (const m of css.matchAll(/font-size:\s*([^;}]+)/g)) {
    const v = m[1].trim();
    if (/var\(--tx-fs-/.test(v)) continue;
    const px = /^(\d+(?:\.\d+)?)px$/.exec(v);
    if (px && Number(px[1]) < 11) { stats.tinyFont++; err(rel, `字号 ${v} 低于 11px 下限`); }
    else if (px) { stats.tinyFont++; err(rel, `字号 ${v} 未走令牌 --tx-fs-*`); }
  }

  for (const m of css.matchAll(/box-shadow:\s*([^;}]+)/g)) {
    const v = m[1].trim();
    if (!/var\(--tx-sh-/.test(v) && v !== 'none') { stats.rawShadow++; err(rel, `阴影未走令牌：${v}`); }
  }
  for (const m of css.matchAll(/border-radius:\s*([^;}]+)/g)) {
    const v = m[1].trim();
    if (!/var\(--tx-r-/.test(v) && v !== '0') { stats.rawRadius++; err(rel, `圆角未走令牌：${v}`); }
  }
  for (const m of css.matchAll(/z-index:\s*(-?\d+)/g)) { stats.rawZ++; err(rel, `裸层级 z-index:${m[1]}，应用 --tx-z-*`); }
  for (const m of css.matchAll(/!important/g)) { stats.important++; err(rel, '禁止 !important'); }
}

/* ---------- 6. 全站统计（不判错，给基线） ---------- */
const siteCss = [
  'src/styles/base.css',
  'src/themes/hall/hall.css',
  'src/themes/hall/rogue/rogue.css',
  'public/idle/core.css',
];
/* 站点里可能被删掉的目录，存在才扫 */
for (const dir of ['src/themes/hall/games', 'public/ink']) {
  if (!fs.existsSync(path.join(ROOT, dir))) continue;
  for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    if (f.endsWith('.css')) siteCss.push(`${dir}/${f}`);
  }
}
const totals = { files: 0, rules: 0, hex: 0, tiny: 0, important: 0, mediaQueries: 0 };
for (const rel of siteCss) {
  const css = read(rel);
  totals.files++;
  totals.rules += (css.match(/\{/g) || []).length;
  totals.hex += (css.match(/#[0-9a-f]{3,8}\b/gi) || []).length;
  totals.important += (css.match(/!important/g) || []).length;
  totals.mediaQueries += (css.match(/@media/g) || []).length;
  for (const m of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px\s*[;}]/g)) {
    if (Number(m[1]) < 12) totals.tiny++;
  }
}

if (totals.important > 20) warn('全站', `!important 共 ${totals.important} 处（基线 20，只许减）`);
if (totals.tiny > 122) warn('全站', `<12px 字号 ${totals.tiny} 处（基线 122，只许减）`);
if (totals.hex > 300) warn('全站', `裸色值 ${totals.hex} 处（基线 ~300，只许减）`);

/* ---------- 7. 断点白名单 ----------
 * 断点值本身不是设计变量，随便加一个 780px 就是第四套排版逻辑。
 * 已登记的每一条都在 DESIGN-SYSTEMS 第 9 节写了理由；要新增先登记再写代码。
 */
const BREAKPOINTS = {
  'src/themes/hall/hall.css': [1100, 900, 600, 420],
  'src/themes/hall/rogue/rogue.css': [1100, 900, 560, 561, 460, 1500],
  'public/idle/core.css': [900, 901],
};
for (const [file, allowed] of Object.entries(BREAKPOINTS)) {
  if (!fs.existsSync(path.join(ROOT, file))) continue;
  const css = read(file);
  const found = new Set();
  for (const m of css.matchAll(/@media[^{]*?\b(?:min|max)-width\s*:\s*(\d+)px/g)) found.add(Number(m[1]));
  for (const v of found) {
    if (!allowed.includes(v)) {
      err(file, `未登记的断点 ${v}px（已登记：${allowed.join(' / ')}），先写进 DESIGN-SYSTEMS 第 9 节`);
    }
  }
}

/* ---------- 输出 ---------- */
const report = {
  ok: problems.length === 0,
  tokens: tokenCount,
  strict: stats,
  site: totals,
  errors: problems,
  warnings,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`令牌 ${tokenCount} 个 · 检查 ${uiFiles.length} 个原语文件 + ${siteCss.length} 个站点文件`);
  if (warnings.length) {
    console.log('\n提示：');
    for (const w of warnings) console.log(`  · ${w.file}: ${w.msg}`);
  }
  if (problems.length) {
    console.log('\n错误：');
    for (const p of problems) console.log(`  ✗ ${p.file}: ${p.msg}`);
    console.log(`\n${problems.length} 个错误。`);
    process.exit(1);
  }
  console.log('\n设计检查通过：strict 区无裸值，令牌产物同步。');
}
