/* 墨墨区共用的小引擎：数字格式、存档、离线结算、主循环、商店行、画布适配。
   不依赖任何库，所有游戏直接 <script src="../core.js"></script> 就能用。 */
(function (w, d) {
  'use strict';

  var Idle = {};
  var UNITS = [[1e12, '兆'], [1e8, '亿'], [1e4, '万']];

  function trim(n) {
    var s = n >= 100 ? n.toFixed(0) : (n >= 10 ? n.toFixed(1) : n.toFixed(2));
    return s.replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1');
  }

  /* 1234 → 1234；12345 → 1.23万；到兆为止 */
  Idle.fmt = function (n) {
    if (n == null || !isFinite(n)) return '0';
    var sign = n < 0 ? '-' : '';
    n = Math.abs(n);
    for (var i = 0; i < UNITS.length; i++) {
      if (n >= UNITS[i][0]) return sign + trim(n / UNITS[i][0]) + UNITS[i][1];
    }
    if (n < 10) return sign + trim(n);
    return sign + Math.floor(n).toString();
  };

  Idle.fmtTime = function (sec) {
    sec = Math.max(0, Math.floor(sec));
    if (sec < 60) return sec + ' 秒';
    if (sec < 3600) return Math.floor(sec / 60) + ' 分';
    if (sec < 86400) return Math.floor(sec / 3600) + ' 小时 ' + Math.floor((sec % 3600) / 60) + ' 分';
    return Math.floor(sec / 86400) + ' 天 ' + Math.floor((sec % 86400) / 3600) + ' 小时';
  };

  Idle.$ = function (sel, root) { return (root || d).querySelector(sel); };
  Idle.el = function (tag, cls, html) {
    var e = d.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };

  /* ---------- 提示 ---------- */
  var toastTimer = 0;
  Idle.toast = function (msg) {
    var box = Idle.$('#toast');
    if (!box) return;
    box.textContent = msg;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.hidden = true; }, 1900);
  };

  /* ---------- 存档 ---------- */
  Idle.load = function (key, base) {
    var raw = null;
    try { raw = w.localStorage.getItem(key); } catch (e) {}
    var st = base;
    if (raw) {
      try {
        var got = JSON.parse(raw);
        if (got && typeof got === 'object') {
          for (var k in got) {
            if (Object.prototype.hasOwnProperty.call(base, k)) st[k] = got[k];
          }
        }
      } catch (e) {}
    }
    var away = st.t ? Math.max(0, (Date.now() - st.t) / 1000) : 0;
    st.away = away > 30 ? away : 0;
    return st;
  };

  Idle.save = function (key, st) {
    st.t = Date.now();
    try { w.localStorage.setItem(key, JSON.stringify(st)); } catch (e) {}
  };

  /* 切后台/关页面时存一次 */
  Idle.autoSave = function (key, st, every) {
    var gap = every || 8000;
    setInterval(function () { Idle.save(key, st); }, gap);
    d.addEventListener('visibilitychange', function () {
      if (d.visibilityState === 'hidden') Idle.save(key, st);
    });
    w.addEventListener('pagehide', function () { Idle.save(key, st); });
  };

  /* 离线结算：按秒产率给钱，60% 效率，最多 8 小时 */
  Idle.offline = function (st, rate, capSec, eff) {
    var sec = Math.min(st.away || 0, capSec || 8 * 3600);
    if (sec < 30 || rate <= 0) return 0;
    return rate * sec * (eff == null ? 0.6 : eff);
  };

  /* ---------- 主循环 ---------- */
  Idle.loop = function (fn) {
    var last = 0;
    function step(t) {
      if (!last) last = t;
      var dt = Math.min(0.4, (t - last) / 1000);
      last = t;
      fn(dt, t / 1000);
      w.requestAnimationFrame(step);
    }
    w.requestAnimationFrame(step);
  };

  /* ---------- 画布：按容器宽度等比缩放，坐标始终用逻辑尺寸 ---------- */
  Idle.stage = function (canvas, W, H) {
    var ctx = canvas.getContext('2d');
    var dpr = Math.min(2, w.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.aspectRatio = W + '/' + H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return {
      W: W, H: H, ctx: ctx,
      /* 点按坐标换算成逻辑坐标 */
      at: function (ev) {
        var r = canvas.getBoundingClientRect();
        var p = ev.touches ? ev.touches[0] : ev;
        return {
          x: (p.clientX - r.left) / r.width * W,
          y: (p.clientY - r.top) / r.height * H
        };
      }
    };
  };

  /* ---------- 商店：行只建一次，之后只改字，避免整块重绘把焦点抢走 ---------- */
  Idle.shop = function (host, defs, onBuy) {
    var rows = defs.map(function (def) {
      var btn = Idle.el('button', 'row');
      btn.type = 'button';
      var name = Idle.el('b', null, def.name);
      var cost = Idle.el('span', 'cost', '');
      var desc = Idle.el('span', 'desc', '');
      btn.appendChild(name);
      btn.appendChild(cost);
      btn.appendChild(desc);
      btn.addEventListener('click', function () { onBuy(def.key, btn); });
      host.appendChild(btn);
      return { def: def, btn: btn, cost: cost, desc: desc };
    });

    return {
      update: function (st) {
        rows.forEach(function (r) {
          var c = r.def.cost(st);
          var text = r.def.label ? r.def.label(st, c) : (Idle.fmt(c));
          if (r.cost.textContent !== text) r.cost.textContent = text;
          var ds = r.def.desc ? r.def.desc(st) : '';
          if (r.desc.textContent !== ds) r.desc.textContent = ds;
          var done = r.def.done ? r.def.done(st) : false;
          r.btn.classList.toggle('owned', !!done);
          r.btn.disabled = done || st.money < c;
        });
      }
    };
  };

  w.Idle = Idle;
})(window, document);
