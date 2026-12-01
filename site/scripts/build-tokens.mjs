/* 从 src/styles/tokens.css 生成：
 *   ① src/styles/tokens.ts        —— canvas / TS 端读取
 *   ② public/tokens.css           —— 独立整页（/ink、/idle/*）的令牌表
 *
 * 用法：npm run tokens            生成
 *       node scripts/build-tokens.mjs --check   只检查是否同步（CI / design:check）
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src/styles/tokens.css');
const OUT_TS = path.join(ROOT, 'src/styles/tokens.ts');
const OUT_PUBLIC = path.join(ROOT, 'public/tokens.css');

const css = fs.readFileSync(SRC, 'utf8');

/* 只取 :root 与两个 @media 块里的声明；顺序保留，重复定义后者覆盖 */
const decls = new Map();
for (const m of css.matchAll(/(--tx-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
  decls.set(m[1], m[2].trim().replace(/\s+/g, ' '));
}

const entries = [...decls.entries()];
const banner = `/* 由 scripts/build-tokens.mjs 从 src/styles/tokens.css 生成，不要手改。 */`;

const tsLines = entries.map(([k, v]) => `  '${k.replace(/^--tx-/, '')}': ${JSON.stringify(v)},`);
const ts = `${banner}

export const tx = {
${tsLines.join('\n')}
} as const;

export type TxName = keyof typeof tx;

/** 取数值：'16px' → 16；clamp()/百分比/颜色原样返回字符串 */
export function txPx(name: TxName): number | string {
  const v = tx[name];
  const m = /^(-?\\d+(?:\\.\\d+)?)px$/.exec(v);
  return m ? Number(m[1]) : v;
}
`;

const publicCss = `/* 由 scripts/build-tokens.mjs 生成 —— 独立整页用。改值请改 src/styles/tokens.css。 */
:root {
${entries.map(([k, v]) => `  ${k}: ${v};`).join('\n')}
}
`;

const check = process.argv.includes('--check');
const same = (file, content) => fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content;

if (check) {
  const stale = [];
  if (!same(OUT_TS, ts)) stale.push('src/styles/tokens.ts');
  if (!same(OUT_PUBLIC, publicCss)) stale.push('public/tokens.css');
  if (stale.length) {
    console.error('令牌产物不同步：' + stale.join(' / '));
    console.error('跑 `npm run tokens` 重新生成。');
    process.exit(1);
  }
  console.log(`tokens 同步：${entries.length} 个令牌`);
  process.exit(0);
}

fs.writeFileSync(OUT_TS, ts);
fs.writeFileSync(OUT_PUBLIC, publicCss);
console.log(`已生成 tokens.ts（${entries.length} 个令牌）与 public/tokens.css`);
