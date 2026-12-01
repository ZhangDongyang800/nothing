/* 机台共用上下文：生命周期收口（AbortController / timeouts）、音效持有、弹层外壳 DOM。
 *
 * 2026-12-01 · 只剩墨潮之后，这里原本那套「十二台共用」的东西（字库 / 诗词 / 判词 /
 * 连击 / 飘分 / 尺寸适配 / 最佳成绩）一并撤掉 —— 墨潮自带渲染与数值，用不到它们。
 * 留着只会让下一个人以为"新游戏该接这里"。
 */
// @ts-nocheck
import { createSfx } from '../sfx';

export function createCtx() {
  const ac = new AbortController();
  const timeouts = [];

  /* 统一接线：所有监听走同一个 AbortController，卸载时同批清掉 */
  const on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: ac.signal });

  /* 音效层：零资源（WebAudio 现算），实现见 sfx.ts */
  const SFX = createSfx();
  window.__SFX = SFX;
  ac.signal.addEventListener('abort', function () { SFX.stop(); });
  /* 浏览器的自动播放策略：AudioContext 必须在一次真实手势里创建。 */
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () { SFX.unlock(); }, { passive: true });
  });

  var FINEPOINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- 弹层外壳共享 DOM ---------- */
  var MODAL = document.getElementById('modal');
  var PANES = { rogue: document.getElementById('pane-rogue') };
  var MNAME = document.getElementById('mName');
  var MTAG = document.getElementById('mTag');
  var MHINT = document.getElementById('mHint');
  var MREPLAY = document.getElementById('mReplay');

  return {
    ac, timeouts, on,
    SFX,
    FINEPOINTER,
    MODAL, PANES, MNAME, MTAG, MHINT, MREPLAY,
    /* 当前开着的机台（引擎写，游戏读，做按键闸门） */
    current: null
  };
}
