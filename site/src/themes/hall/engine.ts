/* 机台引擎：attachHall() 生命周期、分区路由、墨潮弹层的开合。
 *
 * 2026-12-01 · 只剩一个机台（墨潮）之后，这里删掉了原本为十二台准备的整套东西：
 * machines 表、INFO 编号、pane 切换、判词、连击、体裁化音色…… 那套结构的复杂度
 * 是跟着"十二台"来的，十二台没了，它就没有存在理由。
 *
 * 现在只剩三件事：
 *   ① AbortController + timeouts 收口（StrictMode 双挂载仍然安全）；
 *   ② 两个区的路由（应用 / 墨墨），地址栏跟着走；
 *   ③ 墨潮弹层的开 / 关 / 重开 / Esc。
 *
 * 结构在 Hall.tsx，样式在 hall.css，游戏本体在 rogue/。
 */
// @ts-nocheck
import { createCtx } from './core/ctx';
import { mountRogue } from './rogue';

export function attachHall() {
  const ctx = createCtx();
  const { ac, timeouts, on, SFX, FINEPOINTER, MODAL, MNAME, MTAG, MHINT, MREPLAY } = ctx;

  /* ================= 两个区：应用 / 墨墨 ================= */
  var ZONES = ['download', 'momo'];
  var zoneNow = '';

  function zoneFromHash() {
    var h = (location.hash || '').replace('#', '');
    /* #games 是撤掉「小游戏」分区之前的老地址：老链接、老书签还能落到墨墨，而不是回到应用。 */
    if (h === 'games') return 'momo';
    return ZONES.indexOf(h) >= 0 ? h : 'download';
  }

  function showZone(name, opts) {
    if (ZONES.indexOf(name) < 0) return;
    zoneNow = name;
    ZONES.forEach(function (k) {
      var sec = document.getElementById(k);
      if (sec) sec.classList.toggle('is-on', k === name);
      var tab = document.querySelector('[data-tab="' + k + '"]');
      if (tab) {
        var onNow = k === name;
        tab.classList.toggle('is-on', onNow);
        tab.setAttribute('aria-selected', onNow ? 'true' : 'false');
        tab.setAttribute('tabindex', onNow ? '0' : '-1');
      }
    });
    if (opts && opts.scroll) window.scrollTo(0, 0);
  }

  /* 页签是真链接（href="#momo"），点一下由浏览器压一条历史：
     后退回到上一个区，再后退才离开站点。 */
  Array.prototype.slice.call(document.querySelectorAll('[data-tab]')).forEach(function (tab) {
    on(tab, 'click', function (ev) {
      var want = tab.getAttribute('data-tab');
      if (want === zoneNow) {
        ev.preventDefault();
        window.scrollTo(0, 0);
      }
    });
  });

  function syncFromHash() {
    var h = (location.hash || '').replace('#', '');
    if (h === 'top') { window.scrollTo(0, 0); return; }
    showZone(zoneFromHash(), { scroll: true });
  }

  on(window, 'hashchange', syncFromHash);
  on(window, 'popstate', syncFromHash);

  (function bootZone() {
    var h = (location.hash || '').replace('#', '');
    showZone(ZONES.indexOf(h) >= 0 ? h : (h === 'games' ? 'momo' : 'download'), {});
  })();

  /* ================= 墨潮 ================= */
  var ROGUE = mountRogue(document.getElementById('rogueRoot'));

  function openRogue() {
    if (!ROGUE) return;
    ctx.current = 'rogue';
    MNAME.textContent = '墨潮';
    MTAG.textContent = '无尽 · 肉鸽 · 自动出手';
    MHINT.innerHTML = FINEPOINTER
      ? '<b>WASD</b> 走位<i>·</i><b>空格</b> 冲刺<i>·</i><b>P</b> 暂停<i>·</i><b>1-3</b> 选升级'
      : '<b>拖</b> 走位<i>·</i>点右下<b>冲刺</b><i>·</i>点升级牌选一项';
    MODAL.classList.add('is-on');
    MODAL.setAttribute('aria-hidden', 'false');
    /* 开台时把首页那几块小画冻住：没人看的时候它们的 infinite 动画还在空转。 */
    document.body.classList.add('is-playing');
    SFX.play('ui.open');
    ROGUE.open();
  }

  function closeRogue() {
    MODAL.classList.remove('is-on');
    MODAL.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-playing');
    if (ROGUE) ROGUE.close();
    SFX.stop();
    while (timeouts.length) clearTimeout(timeouts.pop());
    ctx.current = null;
  }

  Array.prototype.slice.call(document.querySelectorAll('[data-game]')).forEach(function (btn) {
    on(btn, 'click', openRogue);
  });
  Array.prototype.slice.call(document.querySelectorAll('[data-close]')).forEach(function (el) {
    on(el, 'click', closeRogue);
  });
  on(MREPLAY, 'click', function () {
    if (ROGUE && ctx.current === 'rogue') ROGUE.replay();
  });

  /* 音效开关：静音落 localStorage，按钮自己画成「现在有声 / 没声」。 */
  var SFX_BTN = document.getElementById('sfxBtn');
  if (SFX_BTN) {
    var paintSfx = function () {
      var off = SFX.isMuted();
      SFX_BTN.classList.toggle('is-off', off);
      SFX_BTN.setAttribute('aria-pressed', off ? 'false' : 'true');
      SFX_BTN.setAttribute('title', off ? '音效已关 · 点开' : '音效已开 · 点关');
      var tx = SFX_BTN.querySelector('.sfx-txt');
      if (tx) tx.textContent = off ? '静音' : '音效';
      var ic = SFX_BTN.querySelector('.sfx-ico');
      if (ic) ic.textContent = off ? '×' : '♪';
    };
    paintSfx();
    on(SFX_BTN, 'click', function () {
      SFX.unlock();
      SFX.toggle();
      paintSfx();
      if (!SFX.isMuted()) SFX.play('ui.click');
    });
  }

  /* 键盘：Esc 先交给墨潮自己（它要用 Esc 关升级面板 / 暂停），它不要才关弹层。 */
  on(document, 'keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!MODAL.classList.contains('is-on')) return;
    if (ROGUE && ROGUE.escape()) return;
    closeRogue();
  });

  return function cleanup() {
    ac.abort();
    if (ROGUE && ROGUE.game) ROGUE.game.destroy();
    while (timeouts.length) clearTimeout(timeouts.pop());
  };
}
