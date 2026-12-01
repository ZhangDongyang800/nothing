/* 稿子大亨
   藏笔阁里挂着笔，笔自己出墨 → 墨顺着漏斗淌下来，滴到下面的纸上成一个字 →
   写满一张，纸落到出售台上 → 墨墨（可以左右走）踩到地上的地块，地块才生效。
   地块：合成 / 买 1、5、25、100 只 / 出售 / 扩窗。 */
(function (w) {
  'use strict';

  var KEY = 'idle.paper.v3';   /* 场景重做，旧档不复用 */
  var SHEET = 24;              /* 一张纸 24 个字 */
  var BASE = 20;               /* 一张稿纸的基础稿费（再乘实时倍率） */
  var MAX_SHOW = 12;           /* 藏笔阁能挂 12 只，多的记在右边 */

  var TIERS = [
    { name: '秃笔', ink: 2,      shaft: '#b9a78e', bristle: '#8c8377', ring: null,      bead: null,      glow: null },
    { name: '狼毫', ink: 10,     shaft: '#8b5a2b', bristle: '#6b4423', ring: '#d9b36c', bead: null,      glow: null },
    { name: '紫毫', ink: 50,     shaft: '#6b4a8f', bristle: '#a07bc4', ring: '#e6c86e', bead: '#e6c86e', glow: 'rgba(150,110,190,.35)' },
    { name: '玉杆', ink: 250,    shaft: '#cfe8e2', bristle: '#7fc6b2', ring: '#f0d78c', bead: '#8fe0cc', glow: 'rgba(120,220,200,.5)' },
    { name: '鎏金', ink: 1250,   shaft: '#f0c34e', bristle: '#b8860b', ring: '#fff1b8', bead: '#fff1b8', glow: 'rgba(255,214,102,.6)' },
    { name: '凤羽', ink: 6250,   shaft: '#e2603f', bristle: '#ff9d6e', ring: '#ffd166', bead: '#ffd166', glow: 'rgba(255,140,80,.6)' },
    { name: '龙须', ink: 31250,  shaft: '#2f6f6a', bristle: '#57c8b8', ring: '#8ff0e0', bead: '#8ff0e0', glow: 'rgba(90,230,210,.55)' },
    { name: '天工', ink: 156250, shaft: '#1f1f22', bristle: '#d94f4f', ring: '#ffd166', bead: '#ffd166', glow: 'rgba(255,236,180,.7)' }
  ];

  var S = Idle.load(KEY, {
    t: 0, away: 0,
    money: 0, ink: 0, sheets: 0, made: 0, sold: 0,
    pens: [1],
    bought: 0,
    batchUp: 0,
    price: 1
  });
  if (!S.pens || !S.pens.length) S.pens = [1];
  if (typeof S.price !== 'number' || !isFinite(S.price)) S.price = 1;

  function fmt(n) { return Idle.fmt(n); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function inkRate() { var s = 0; for (var i = 0; i < S.pens.length; i++) s += TIERS[S.pens[i] - 1].ink; return s; }

  /* 价格跟着「架上有几只笔」走：合掉三只，架子变轻，价格回落 —— 买 → 合 → 再买 能一直滚 */
  function penCost() { return 15 * Math.pow(1.10, S.pens.length); }
  function costOf(n) { var c = 0; for (var i = 0; i < n; i++) c += 15 * Math.pow(1.10, S.pens.length + i); return c; }
  function batch() { return 8 * Math.pow(2, S.batchUp); }
  function batchCost() { return 120 * Math.pow(2.4, S.batchUp); }
  function countByTier() { var c = [0, 0, 0, 0, 0, 0, 0, 0]; for (var i = 0; i < S.pens.length; i++) c[S.pens[i] - 1]++; return c; }
  function sheetValue() { return BASE * S.price; }

  /* ================= 场景骨架 ================= */
  var cv = Idle.$('#scene');
  var view = Idle.stage(cv, 960, 600);
  var ctx = view.ctx, W = view.W, H = view.H;
  var T = 0;

  var SHELF = { x: 70, y: 8, w: 700, h: 118 };
  var cellW = (SHELF.w - 14) / MAX_SHOW;
  var RAIL = 26;                          /* 柜顶那道横板 */
  var INK_Y = SHELF.y + SHELF.h;          /* 漏斗从这里开始 */

  var MOUTH = { x: 480, y: 208, half: 36 };
  var PAPER = { x: 240, y: 224, w: 480, h: 228 };
  var COLS = 6, ROWS = 4;
  var pcW = (PAPER.w - 44) / COLS;
  var pcH = (PAPER.h - 28) / ROWS;

  var FLOOR_Y = 560;
  var PAD_Y = 524, PAD_H = 36;

  var GLYPHS = '春风又绿江南岸明月何时照我还山重水复疑无路柳暗花明又一村纸上得来终觉浅绝知此事要躬行读书破万卷下笔如有神旧时王谢堂前燕飞入寻常百姓家落霞与孤鹜齐飞秋水共长天一色';
  var charList = [];
  var charTime = [];
  var chars = 0;
  var roll = [];   /* 最近的 24 个字：出字太快时，纸就一直摆着满页的字 */
  var viewG = [];  /* 每 0.12 秒换一次，不然满页的字每帧都在跳，看着是闪 */
  var viewT = 0;

  var drops = [], splashes = [], flyers = [], sparks = [];
  var mergeFx = null;
  var paperFlash = 0;
  var lastFlash = 0, lastFlyer = 0, lastDrop = 0;

  var glowCache = TIERS.map(function (t) {
    if (!t.glow) return null;
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    rg.addColorStop(0, t.glow);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    return c;
  });

  function slotPos(i) {
    var col = i % COLS, row = Math.floor(i / COLS);
    return {
      x: PAPER.x + 22 + (col + 0.5) * pcW,
      y: PAPER.y + 14 + (row + 0.5) * pcH
    };
  }
  function penPos(i) {
    return {
      x: SHELF.x + 7 + (i + 0.5) * cellW,
      y: SHELF.y + RAIL
    };
  }

  /* ================= 产出 ================= */
  function addInk(d, instant) {
    if (!(d > 0)) return;
    S.ink += d;
    while (S.ink >= SHEET) {
      S.ink -= SHEET;
      S.sheets++;
      S.made++;
      completeSheet(instant);
    }
    var want = Math.floor(S.ink);
    var fast = instant || inkRate() > 60;   /* 出字太快时字直接落定，不然一直停在半透明的淡入里 */
    while (chars < want) {
      var idx = chars++;
      var g = GLYPHS.charAt((Math.random() * GLYPHS.length) | 0);
      charList[idx] = g;
      charTime[idx] = fast ? -99 : T;
      if (!instant) {
        spawnDrop(idx);                     /* 墨还是照飞，只是限了频 */
        roll.push(g);
        if (roll.length > SHEET) roll.shift();
      }
    }
  }

  function completeSheet(instant) {
    chars = 0;
    charList.length = 0;
    charTime.length = 0;
    if (instant) return;
    if (T - lastFlash > 0.34) { lastFlash = T; paperFlash = 1; }
    if (T - lastFlyer > 0.22 && flyers.length < 6) {
      lastFlyer = T;
      flyers.push({
        x: PAPER.x + PAPER.w / 2, y: PAPER.y + PAPER.h - 30,
        tx: 828, ty: 430,
        t: 0, life: 0.55, scale: 1, rot: 0
      });
    }
  }

  function spawnDrop(slot) {
    if (drops.length > 22) return;
    if (T - lastDrop < 0.035) return;   /* 每秒最多三十来滴，多了就是一屏白点 */
    lastDrop = T;
    var to = slotPos(slot);
    drops.push({
      x0: MOUTH.x + (Math.random() - 0.5) * 28, y0: MOUTH.y + 4,
      x1: to.x, y1: to.y - 8,
      cx: to.x + (Math.random() - 0.5) * 16, cy: MOUTH.y + 26,
      t: 0, life: 0.32 + Math.random() * 0.12
    });
  }

  /* ================= 操作 ================= */
  function buyPen(n) {
    n = n || 1;
    var c = costOf(n);
    if (S.money < c) { Idle.toast('稿费不够 · 去出售台把纸卖了'); return; }
    S.money -= c;
    S.bought += n;
    for (var i = 0; i < n; i++) S.pens.push(1);
    S.pens.sort(function (a, b) { return a - b; });
    var p = penPos(Math.min(MAX_SHOW - 1, S.pens.length - 1));
    burst(p.x, p.y + 40, 10);
    Idle.toast(n > 1 ? ('买 ' + n + ' 只' + TIERS[0].name) : ('买了一只' + TIERS[0].name));
  }

  function bestMergeTier() {
    var c = countByTier();
    for (var i = 0; i < 7; i++) if (c[i] >= 3) return i + 1;
    return 0;
  }

  /* 一次合到底：三只合一只，合出来的再往上凑，凑够继续合 */
  function mergePlan() {
    var c = countByTier().slice();
    var total = 0, top = 0;
    for (var i = 0; i < 7; i++) {
      var k = Math.floor(c[i] / 3);
      if (k > 0) {
        c[i] -= k * 3;
        c[i + 1] += k;
        total += k;
        top = i + 1;          /* 0-based 的阶，显示时 +1 */
      }
    }
    return { total: total, top: top };
  }

  function mergeAll() {
    var tier, count = 0, top = 0;
    while (true) {
      tier = bestMergeTier();
      if (!tier) break;
      var removed = 0;
      for (var i = S.pens.length - 1; i >= 0 && removed < 3; i--) {
        if (S.pens[i] === tier) { S.pens.splice(i, 1); removed++; }
      }
      S.pens.push(tier + 1);
      count++;
      if (tier + 1 > top) top = tier + 1;
    }
    if (!count) { Idle.toast('攒够 3 只同阶才能合'); return 0; }
    S.pens.sort(function (a, b) { return a - b; });
    var p = penPos(0);
    mergeFx = { x: penPos(Math.min(MAX_SHOW - 1, S.pens.length - 1)).x, y: penPos(0).y + 38, t: 0, tier: top };
    burst(penPos(0).x, p.y + 34, 16);
    Idle.toast(count > 1
      ? ('合了 ' + count + ' 次 · 到' + TIERS[top - 1].name)
      : ('三只' + TIERS[top - 2].name + ' → 一只' + TIERS[top - 1].name));
    return count;
  }

  function sellNow() {
    var n = Math.min(S.sheets, batch());
    if (n <= 0) { Idle.toast('还没有稿纸，等笔写完'); return; }
    var gain = n * sheetValue();
    S.money += gain;
    S.sheets -= n;
    S.sold += n;
    var show = Math.min(n, 7);
    for (var i = 0; i < show; i++) {
      flyers.push({
        x: 800, y: 452 - i * 4,
        tx: 862, ty: 96,
        t: -i * 0.05, life: 0.5, scale: 0.75, rot: 0
      });
    }
    burst(800, 452, 12);
    Idle.toast('卖掉 ' + n + ' 张 · +' + fmt(gain) + ' 稿费');
  }

  function buyBatch() {
    var c = batchCost();
    if (S.money < c) { Idle.toast('稿费不够'); return; }
    S.money -= c;
    S.batchUp++;
    Idle.toast('窗口扩大 · 一次能卖 ' + batch() + ' 张');
  }

  function burst(x, y, n) {
    for (var k = 0; k < n; k++) {
      sparks.push({
        x: x, y: y, vx: (Math.random() - 0.5) * 170,
        vy: -50 - Math.random() * 120, life: 0.5 + Math.random() * 0.3,
        g: 260, r: 1.4 + Math.random() * 2.2
      });
    }
  }

  /* ================= 地块与墨墨 ================= */
  var PADS = [
    { id: 'merge', x: 112, w: 96, kind: 'merge' },
    { id: 'b1', x: 222, w: 78, kind: 'buy', n: 1 },
    { id: 'b5', x: 314, w: 78, kind: 'buy', n: 5 },
    { id: 'b25', x: 406, w: 78, kind: 'buy', n: 25 },
    { id: 'b100', x: 498, w: 88, kind: 'buy', n: 100 },
    { id: 'sell', x: 600, w: 130, kind: 'sell' },
    { id: 'expand', x: 744, w: 104, kind: 'expand' }
  ];
  PADS.forEach(function (p) { p.cx = p.x + p.w / 2; });

  var mm = {
    x: 34, target: 34, dir: 1, phase: 0, moving: false,
    pad: null, lastPad: null, cool: 0, land: 0, happy: 0, blink: 2.4, sellT: 0, breath: 0,
    note: '', noteT: 0
  };

  function padAt(x) {
    for (var i = 0; i < PADS.length; i++) {
      if (x >= PADS[i].x + 6 && x <= PADS[i].x + PADS[i].w - 6) return PADS[i];
    }
    return null;
  }

  function padInfo(p) {
    if (p.kind === 'buy') {
      var c = costOf(p.n);
      return { label: '+' + p.n, sub: fmt(c), on: S.money >= c };
    }
    if (p.kind === 'merge') {
      var pl = mergePlan();
      return {
        label: '合成',
        sub: pl.total ? (pl.total > 1 ? ('×' + pl.total + ' → ' + TIERS[pl.top].name) : TIERS[pl.top].name) : '攒 3 只',
        on: pl.total > 0
      };
    }
    if (p.kind === 'sell') {
      var n = Math.min(S.sheets, batch());
      return { label: '出售', sub: n > 0 ? (n + ' 张 +' + fmt(n * sheetValue())) : '空', on: n > 0 };
    }
    var bc = batchCost();
    return { label: '扩窗', sub: fmt(bc), on: S.money >= bc };
  }

  function usePad(p) {
    mm.land = 0.22;
    mm.happy = 0.55;
    var m0 = S.money, s0 = S.sheets, n0 = S.pens.length, b0 = S.batchUp;
    var merged = 0;
    if (p.kind === 'buy') buyPen(p.n);
    else if (p.kind === 'merge') merged = mergeAll();
    else if (p.kind === 'sell') sellNow();
    else buyBatch();

    if (p.kind === 'buy') {
      mm.note = S.pens.length > n0 ? ('+' + (S.pens.length - n0) + ' 只笔') : '稿费不够';
    } else if (p.kind === 'merge') {
      mm.note = merged > 1 ? ('合了 ' + merged + ' 次') : (merged === 1 ? '合出来一只' : '攒不够 3 只');
    } else if (p.kind === 'sell') {
      mm.note = S.sheets < s0 ? ('+' + fmt(S.money - m0) + ' 稿费') : '没有稿纸';
    } else {
      mm.note = S.batchUp > b0 ? ('一次能卖 ' + batch() + ' 张') : '稿费不够';
    }
    mm.noteT = 1.4;
  }

  function stepMomo(dt) {
    var speed = 250;
    var dx = mm.target - mm.x;
    if (Math.abs(dx) > 1.5) {
      mm.dir = dx > 0 ? 1 : -1;
      mm.moving = true;
      var mv = Math.min(Math.abs(dx), speed * dt);
      mm.x += mm.dir * mv;
      mm.phase += mv * 0.12;
    } else {
      mm.moving = false;
    }
    mm.breath += dt;
    if (mm.cool > 0) mm.cool -= dt;
    if (mm.land > 0) mm.land -= dt;
    if (mm.happy > 0) mm.happy -= dt;
    if (mm.noteT > 0) mm.noteT -= dt;
    mm.blink -= dt;
    if (mm.blink < -0.14) mm.blink = 2.6 + Math.random() * 3;

    /* 只有「停下来站上去」才生效：路过不会把沿途地块全踩一遍 */
    var atPad = padAt(mm.x);
    mm.pad = (!mm.moving && atPad) ? atPad : null;
    if (mm.pad) {
      if (mm.pad !== mm.lastPad) {
        mm.lastPad = mm.pad;
        mm.sellT = 0;
        usePad(mm.pad);
      } else if (mm.pad.kind === 'sell' && mm.cool <= 0) {
        /* 站在出售台上就一直卖，一张一张往外递 */
        mm.sellT += dt;
        if (mm.sellT > 0.5 && S.sheets > 0) { mm.sellT = 0; sellNow(); }
      }
    } else {
      mm.lastPad = null;
    }
  }

  /* ================= 绘制 ================= */
  function drawBg() {
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(37,37,37,.045)';
    ctx.lineWidth = 1;
    for (var x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (var y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    /* 地面 */
    ctx.fillStyle = '#efe1c6';
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = '#252525';
    ctx.fillRect(0, FLOOR_Y - 3, W, 3);
  }

  function drawShelf() {
    ctx.save();
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(SHELF.x, SHELF.y, SHELF.w, SHELF.h);
    ctx.fillStyle = '#f7ecd6';
    ctx.fillRect(SHELF.x + 5, SHELF.y + RAIL, SHELF.w - 10, SHELF.h - RAIL - 6);

    /* 顶栏写一行字，比另外挂一排数字省地方 */
    ctx.fillStyle = 'rgba(255,248,232,.92)';
    ctx.font = '700 13px "Noto Sans SC","Microsoft YaHei",sans-serif';
    ctx.fillText('藏 笔 阁', SHELF.x + 14, SHELF.y + 18);
    ctx.font = '600 11px "Noto Sans SC","Microsoft YaHei",sans-serif';
    ctx.fillStyle = 'rgba(255,248,232,.62)';
    ctx.fillText(S.pens.length + ' 只 · 每秒 ' + fmt(inkRate()) + ' 字', SHELF.x + 96, SHELF.y + 18);

    ctx.strokeStyle = 'rgba(37,37,37,.1)';
    ctx.lineWidth = 1;
    for (var c = 1; c < MAX_SHOW; c++) {
      var gx = SHELF.x + 7 + c * cellW;
      ctx.beginPath();
      ctx.moveTo(gx, SHELF.y + RAIL + 2);
      ctx.lineTo(gx, SHELF.y + SHELF.h - 8);
      ctx.stroke();
    }

    /* 每个格子一个挂钩：空位也留着钩子，看着是个「还能挂笔」的架子 */
    for (var i = 0; i < MAX_SHOW; i++) {
      var hx = penPos(i).x;
      var used = i < Math.min(S.pens.length, MAX_SHOW);
      if (used) {
        ctx.strokeStyle = 'rgba(37,37,37,.4)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hx, SHELF.y + RAIL);
        ctx.lineTo(hx, SHELF.y + RAIL + 8);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(37,37,37,.13)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(hx, SHELF.y + RAIL);
        ctx.lineTo(hx, SHELF.y + RAIL + 7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hx, SHELF.y + RAIL + 9.5, 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    var extra = S.pens.length - MAX_SHOW;
    if (extra > 0) {
      ctx.fillStyle = '#252525';
      ctx.font = '700 12px "Noto Sans SC","Microsoft YaHei",sans-serif';
      ctx.fillText('+' + extra, SHELF.x + SHELF.w - 34, SHELF.y + SHELF.h - 12);
    }
    ctx.restore();
  }

  function drawPen(x, y, tier, i, t) {
    var c = TIERS[tier - 1];
    var big = 1 + (tier - 1) * 0.02;
    var bob = Math.sin(t * 1.6 + i * 0.9) * 1.2;

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(big, big);

    if (c.glow) {
      var gs = glowCache[tier - 1];
      var pulse = 0.8 + Math.sin(t * 2.4 + i) * 0.2;
      ctx.globalAlpha = 0.8 * pulse;
      ctx.drawImage(gs, -38, 2, 76, 76);
      ctx.globalAlpha = 1;
    }

    var w0 = 5.5 + tier * 0.7;
    var SHAFT = 52;

    /* 流苏 */
    if (tier >= 5) {
      var sw = Math.sin(t * 2.2 + i) * 2.4;
      ctx.strokeStyle = c.ring;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 8); ctx.quadraticCurveTo(-9 + sw, 20, -7 + sw, 34); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 8); ctx.quadraticCurveTo(9 + sw, 20, 8 + sw, 32); ctx.stroke();
      ctx.fillStyle = c.ring;
      ctx.beginPath(); ctx.arc(-7 + sw, 35, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8 + sw, 33, 2, 0, Math.PI * 2); ctx.fill();
    }

    /* 笔杆 */
    ctx.fillStyle = c.shaft;
    ctx.fillRect(-w0 / 2, 0, w0, SHAFT);
    ctx.fillStyle = 'rgba(255,255,255,.34)';
    ctx.fillRect(-w0 / 2 + 1, 0, 2, SHAFT);
    ctx.fillStyle = 'rgba(37,37,37,.14)';
    ctx.fillRect(w0 / 2 - 2.2, 0, 2.2, SHAFT);
    ctx.strokeStyle = 'rgba(37,37,37,.42)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-w0 / 2, 0, w0, SHAFT);

    if (tier >= 7) {
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.lineWidth = 1;
      for (var s = 0; s < 6; s++) {
        ctx.beginPath();
        ctx.arc(0, 8 + s * 7, w0 / 2, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
      }
    }
    if (tier >= 8) {
      ctx.strokeStyle = '#f0c34e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2, 6); ctx.lineTo(2, 14); ctx.lineTo(-2, 22); ctx.lineTo(2, 30); ctx.lineTo(-2, 38);
      ctx.stroke();
    }

    if (c.bead) {
      ctx.fillStyle = c.bead;
      ctx.beginPath(); ctx.arc(0, -1, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(37,37,37,.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (c.ring) {
      ctx.fillStyle = c.ring;
      ctx.fillRect(-w0 / 2 - 1.6, SHAFT - 6, w0 + 3.2, 5.5);
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.fillRect(-w0 / 2 - 1.6, SHAFT - 6, w0 + 3.2, 1.4);
    }

    if (tier >= 6) {
      ctx.strokeStyle = 'rgba(226,96,63,.7)';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-3, 26); ctx.quadraticCurveTo(-13, 10, -10, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, 26); ctx.quadraticCurveTo(13, 10, 10, -8); ctx.stroke();
    }

    /* 笔毛 */
    var bh = tier >= 6 ? 28 : 24;
    var bw = w0 / 2 + 2.2;
    ctx.beginPath();
    ctx.moveTo(-bw, SHAFT + 1);
    ctx.bezierCurveTo(-bw - 1.6, SHAFT + bh * 0.5, -3.2, SHAFT + bh * 0.86, 0, SHAFT + bh);
    ctx.bezierCurveTo(3.2, SHAFT + bh * 0.86, bw + 1.6, SHAFT + bh * 0.5, bw, SHAFT + 1);
    ctx.closePath();
    ctx.fillStyle = c.bristle;
    ctx.fill();
    ctx.strokeStyle = 'rgba(37,37,37,.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-1, SHAFT + 3); ctx.lineTo(-0.6, SHAFT + bh - 5); ctx.stroke();
    ctx.strokeStyle = 'rgba(37,37,37,.16)';
    ctx.beginPath(); ctx.moveTo(-4.5, SHAFT + 5); ctx.lineTo(-2.4, SHAFT + bh - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4.5, SHAFT + 5); ctx.lineTo(2.4, SHAFT + bh - 8); ctx.stroke();

    /* 笔尖墨珠 */
    ctx.fillStyle = '#252525';
    ctx.beginPath();
    ctx.arc(0, SHAFT + bh + 1, 1.9 + Math.abs(Math.sin(t * 2.6 + i)) * 0.8, 0, Math.PI * 2);
    ctx.fill();

    if (tier >= 8) {
      ctx.save();
      ctx.translate(0, 30);
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = 'rgba(255,214,102,.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPens(t) {
    var list = [];
    for (var i = 0; i < S.pens.length && i < MAX_SHOW; i++) list.push(S.pens[i]);
    list.sort(function (a, b) { return b - a; });
    for (var j = 0; j < list.length; j++) {
      var p = penPos(j);
      drawPen(p.x, p.y, list[j], j, t);
    }
  }

  function drawFunnel(t) {
    var lx = SHELF.x, rx = SHELF.x + SHELF.w;

    /* 漏斗内壁 */
    ctx.beginPath();
    ctx.moveTo(lx, INK_Y);
    ctx.lineTo(rx, INK_Y);
    ctx.lineTo(MOUTH.x + MOUTH.half, MOUTH.y);
    ctx.lineTo(MOUTH.x - MOUTH.half, MOUTH.y);
    ctx.closePath();
    ctx.fillStyle = '#f3e7cf';
    ctx.fill();

    /* 两侧斜板 */
    var walls = [[lx, INK_Y, MOUTH.x - MOUTH.half, MOUTH.y], [rx, INK_Y, MOUTH.x + MOUTH.half, MOUTH.y]];
    walls.forEach(function (seg) {
      ctx.strokeStyle = '#3a3a3a';
      ctx.lineWidth = 12;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(seg[0], seg[1]); ctx.lineTo(seg[2], seg[3]); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,248,232,.26)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(seg[0], seg[1] - 3); ctx.lineTo(seg[2], seg[3] - 3); ctx.stroke();
    });

    /* 墨顺着斜板往下淌 */
    if (inkRate() > 0) {
      for (var k = 0; k < 6; k++) {
        var seg2 = walls[k % 2];
        var u = ((T * 0.22 + k * 0.13) % 1);
        var px = seg2[0] + (seg2[2] - seg2[0]) * u;
        var py = seg2[1] + (seg2[3] - seg2[1]) * u;
        ctx.strokeStyle = 'rgba(37,37,37,' + (0.5 - u * 0.3) + ')';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + (seg2[2] - seg2[0]) * 0.05, py + (seg2[3] - seg2[1]) * 0.05);
        ctx.stroke();
      }
    }

    /* 漏斗口的一汪墨 */
    var pulse = 1 + Math.sin(t * 2.2) * 0.06;
    ctx.fillStyle = '#252525';
    ctx.beginPath();
    ctx.ellipse(MOUTH.x, MOUTH.y, MOUTH.half * pulse, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    ctx.beginPath();
    ctx.ellipse(MOUTH.x - 10, MOUTH.y - 2, 9, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    /* 从口子垂到纸上的一股墨 */
    if (inkRate() > 0) {
      var wob = Math.sin(t * 7) * 1.6;
      ctx.strokeStyle = 'rgba(37,37,37,.55)';
      ctx.lineCap = 'round';
      ctx.lineWidth = 2.8 + Math.sin(t * 9) * 0.7;
      ctx.beginPath();
      ctx.moveTo(MOUTH.x, MOUTH.y + 4);
      ctx.quadraticCurveTo(MOUTH.x + wob, MOUTH.y + 12, MOUTH.x + wob * 0.4, PAPER.y + 4);
      ctx.stroke();
    }
  }

  function drawPaper(t) {
    ctx.save();
    var px = PAPER.x;
    ctx.fillStyle = 'rgba(37,37,37,.85)';
    ctx.fillRect(px + 9, PAPER.y + 11, PAPER.w, PAPER.h);
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(px, PAPER.y, PAPER.w, PAPER.h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#252525';
    ctx.strokeRect(px, PAPER.y, PAPER.w, PAPER.h);

    ctx.strokeStyle = 'rgba(37,37,37,.1)';
    ctx.lineWidth = 1;
    for (var r = 0; r <= ROWS; r++) {
      var ly = PAPER.y + 14 + r * pcH;
      ctx.beginPath(); ctx.moveTo(px + 22, ly); ctx.lineTo(px + PAPER.w - 22, ly); ctx.stroke();
    }
    for (var cIdx = 0; cIdx <= COLS; cIdx++) {
      var lx2 = px + 22 + cIdx * pcW;
      ctx.beginPath(); ctx.moveTo(lx2, PAPER.y + 14); ctx.lineTo(lx2, PAPER.y + PAPER.h - 14); ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var fastView = inkRate() > 60 && viewG.length > 0;
    if (fastView) {
      /* 出字快到一张纸只活零点几秒：干脆把最近写下的 24 个字一直铺在纸上，
         让「纸是满的、纸在往外飞」这件事看得见，而不是一帧白一帧空 */
      for (var fi = 0; fi < viewG.length; fi++) {
        var fp = slotPos(fi);
        ctx.fillStyle = '#141414';
        ctx.font = '700 34px "Noto Sans SC","Microsoft YaHei",sans-serif';
        ctx.fillText(viewG[fi], fp.x, fp.y);
      }
    } else {
      for (var i = 0; i < chars && i < SHEET; i++) {
        var p2 = slotPos(i);
        var age = T - (charTime[i] || 0);
        var a = clamp(age / 0.16, 0, 1);
        var sc = 0.72 + a * 0.28;
        ctx.save();
        ctx.translate(p2.x, p2.y - (1 - a) * 6);
        ctx.scale(sc, sc);
        ctx.globalAlpha = 0.9 * a + 0.1;
        ctx.fillStyle = '#141414';
        ctx.font = '700 34px "Noto Sans SC","Microsoft YaHei",sans-serif';
        ctx.fillText(charList[i] || '字', 0, 0);
        ctx.restore();
      }
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    if (!fastView && chars === 0 && inkRate() <= 0) {
      ctx.globalAlpha = 0.18 + Math.sin(t * 2) * 0.05;
      ctx.fillStyle = '#252525';
      ctx.font = '700 18px "Noto Sans SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('等墨落下来', PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }

    if (paperFlash > 0) {
      ctx.globalAlpha = paperFlash * 0.22;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px, PAPER.y, PAPER.w, PAPER.h);
      ctx.globalAlpha = Math.min(1, paperFlash * 1.4);
      ctx.strokeStyle = '#c0392b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + PAPER.w - 70, PAPER.y + 12, 50, 50);
      ctx.fillStyle = '#c0392b';
      ctx.font = '700 30px "Noto Sans SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('满', px + PAPER.w - 45, PAPER.y + 50);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function bez(d, e, out) {
    var u = 1 - e;
    out.x = u * u * d.x0 + 2 * u * e * d.cx + e * e * d.x1;
    out.y = u * u * d.y0 + 2 * u * e * d.cy + e * e * d.y1;
    return out;
  }

  function drawDrops(dt) {
    for (var i = drops.length - 1; i >= 0; i--) {
      var d = drops[i];
      d.t += dt;
      var k = d.t / d.life;
      if (k >= 1) {
        if (splashes.length < 20) splashes.push({ x: d.x1, y: d.y1, t: 0, life: 0.24 });
        drops.splice(i, 1);
        continue;
      }
      var e = k * k * (3 - 2 * k);
      for (var s = 0; s < 4; s++) {
        var e1 = Math.max(0, e - s * 0.06);
        var e2 = Math.max(0, e - (s + 1) * 0.06);
        var a = bez(d, e1, {});
        var b = bez(d, e2, {});
        ctx.strokeStyle = 'rgba(37,37,37,' + (0.4 - s * 0.08) + ')';
        ctx.lineWidth = Math.max(0.7, 2.6 - s * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(a.x, a.y); ctx.stroke();
      }
      var hx = bez(d, e, {});
      ctx.fillStyle = 'rgba(37,37,37,' + (0.85 - k * 0.3) + ')';
      ctx.beginPath(); ctx.arc(hx.x, hx.y, 2.9 - k * 1.2, 0, Math.PI * 2); ctx.fill();
    }
    for (var j = splashes.length - 1; j >= 0; j--) {
      var sp = splashes[j];
      sp.t += dt;
      var kk = sp.t / sp.life;
      if (kk >= 1) { splashes.splice(j, 1); continue; }
      ctx.strokeStyle = 'rgba(37,37,37,' + (0.3 * (1 - kk)) + ')';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3 + kk * 11, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPads() {
    for (var i = 0; i < PADS.length; i++) {
      var p = PADS[i];
      var inf = padInfo(p);
      var pressed = mm.pad === p;
      var y = PAD_Y + (pressed ? 5 : 0);

      ctx.fillStyle = 'rgba(37,37,37,.16)';
      ctx.fillRect(p.x + 3, PAD_Y + PAD_H - 8, p.w, 10);

      ctx.fillStyle = pressed ? '#ffd166' : (inf.on ? '#fffdf7' : '#e8ddc6');
      ctx.fillRect(p.x, y, p.w, PAD_H);
      ctx.strokeStyle = '#252525';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(p.x, y, p.w, PAD_H);
      ctx.fillStyle = 'rgba(37,37,37,.08)';
      ctx.fillRect(p.x, y + PAD_H - 7, p.w, 5);

      if (pressed) {
        ctx.strokeStyle = 'rgba(255,209,102,.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - 4, y - 4, p.w + 8, PAD_H + 8);
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = inf.on ? '#252525' : 'rgba(37,37,37,.42)';
      ctx.font = '700 15px "Noto Sans SC","Microsoft YaHei",sans-serif';
      ctx.fillText(inf.label, p.cx, y + 16);
      ctx.font = '600 10px "Noto Sans SC","Microsoft YaHei",sans-serif';
      ctx.fillStyle = inf.on ? 'rgba(37,37,37,.55)' : 'rgba(37,37,37,.3)';
      ctx.fillText(inf.sub, p.cx, y + 30);
      ctx.textAlign = 'left';
    }
  }

  function drawStack() {
    var n = Math.min(9, S.sheets);
    var bx = 806, by = 468;
    for (var i = 0; i < n; i++) {
      ctx.save();
      ctx.translate(bx - i * 1.2, by - i * 4.2);
      ctx.rotate(-0.02 + i * 0.004);
      ctx.fillStyle = 'rgba(37,37,37,.14)';
      ctx.fillRect(3, 3, 58, 38);
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(0, 0, 58, 38);
      ctx.strokeStyle = '#252525';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, 58, 38);
      ctx.fillStyle = 'rgba(37,37,37,.18)';
      for (var l = 0; l < 3; l++) ctx.fillRect(8, 8 + l * 8, 40 - l * 8, 1.6);
      ctx.restore();
    }
    if (S.sheets > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#252525';
      ctx.font = '700 15px "Noto Sans SC","Microsoft YaHei",sans-serif';
      ctx.fillText('×' + fmt(S.sheets), bx + 29, by - n * 4.2 - 10);
      ctx.textAlign = 'left';
    }
  }

  function drawSign(x, y, w2, h2, title, value, tint) {
    ctx.save();
    ctx.strokeStyle = 'rgba(37,37,37,.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 16, y - 14); ctx.lineTo(x + 16, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w2 - 16, y - 14); ctx.lineTo(x + w2 - 16, y); ctx.stroke();

    ctx.fillStyle = tint || '#fffdf7';
    ctx.fillRect(x, y, w2, h2);
    ctx.strokeStyle = '#252525';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w2, h2);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(37,37,37,.6)';
    ctx.font = '600 11px "Noto Sans SC","Microsoft YaHei",sans-serif';
    ctx.fillText(title, x + w2 / 2, y + 20);
    ctx.fillStyle = '#252525';
    ctx.font = '700 24px "Noto Sans SC","Microsoft YaHei",sans-serif';
    ctx.fillText(value, x + w2 / 2, y + h2 - 15);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function drawMomo(t) {
    var grounded = mm.pad ? PAD_Y : FLOOR_Y;
    var walkAmp = mm.moving ? 1 : 0;
    var ph = mm.phase;
    var bob = Math.abs(Math.sin(ph)) * 3 * walkAmp;
    var sq = 1 + Math.sin(ph * 2) * 0.035 * walkAmp - (mm.land > 0 ? 0.6 * (mm.land / 0.22) : 0);
    var breath = 1 + Math.sin(mm.breath * 1.6) * 0.012;

    ctx.fillStyle = 'rgba(37,37,37,.12)';
    ctx.beginPath();
    ctx.ellipse(mm.x, grounded, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(mm.x, grounded - bob);
    ctx.scale((1 / sq) * breath * 1.12, sq * breath * 1.12);

    /* 脚 */
    var step = Math.sin(ph) * 3.2 * walkAmp;
    ctx.fillStyle = '#1f1f22';
    ctx.beginPath(); ctx.ellipse(-9, -step, 6.5, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, step, 6.5, 4.6, 0, 0, Math.PI * 2); ctx.fill();

    /* 呆毛 */
    ctx.strokeStyle = '#1f1f22';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -46);
    ctx.quadraticCurveTo(11 + Math.sin(t * 2) * 2, -55, 4, -60);
    ctx.stroke();

    /* 身体 */
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.bezierCurveTo(-24, -24, -17, -48, 0, -48);
    ctx.bezierCurveTo(17, -48, 24, -24, 20, 0);
    ctx.bezierCurveTo(14, 5, 9, 1, 4, 3);
    ctx.bezierCurveTo(-1, 5, -5, 0, -9, 3);
    ctx.bezierCurveTo(-14, 6, -17, 2, -20, 0);
    ctx.closePath();
    ctx.fillStyle = '#1f1f22';
    ctx.fill();
    ctx.strokeStyle = '#252525';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,248,232,.16)';
    ctx.beginPath();
    ctx.ellipse(-8, -36, 8, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();

    /* 眼睛 */
    var look = mm.moving ? mm.dir * 2.2 : Math.sin(t * 0.7) * 1.2;
    if (mm.happy > 0) {
      ctx.strokeStyle = '#fff8e8';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(-8, -27, 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(8, -27, 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    } else if (mm.blink < 0) {
      ctx.strokeStyle = '#fff8e8';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-13, -28); ctx.lineTo(-4, -28); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, -28); ctx.lineTo(13, -28); ctx.stroke();
    } else {
      ctx.fillStyle = '#fff8e8';
      ctx.beginPath(); ctx.ellipse(-8, -28, 6.2, 6.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8, -28, 6.2, 6.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#252525';
      ctx.beginPath(); ctx.arc(-8 + look, -27, 3.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8 + look, -27, 3.1, 0, Math.PI * 2); ctx.fill();
    }

    /* 嘴 */
    ctx.strokeStyle = 'rgba(255,248,232,.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -17, 4.5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();

    ctx.restore();

    /* 踩下去之后头顶冒一句结果，省得再去看数字 */
    if (mm.noteT > 0 && mm.note) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, mm.noteT * 3);
      ctx.font = '700 13px "Noto Sans SC","Microsoft YaHei",sans-serif';
      var tw = ctx.measureText(mm.note).width;
      var bw = tw + 20, bh = 26;
      var bx2 = mm.dir > 0 ? mm.x + 26 : mm.x - 26 - bw;
      bx2 = clamp(bx2, 8, W - bw - 8);
      var by2 = grounded - 62;
      ctx.fillStyle = '#252525';
      ctx.fillRect(bx2, by2, bw, bh);
      var tipX = mm.dir > 0 ? bx2 : bx2 + bw;
      var tipDir = mm.dir > 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(tipX, by2 + 7);
      ctx.lineTo(tipX + tipDir * 7, by2 + 13);
      ctx.lineTo(tipX, by2 + 19);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff8e8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mm.note, bx2 + bw / 2, by2 + bh / 2 + 1);
      ctx.restore();
    }
  }

  function drawFlyers(dt) {
    for (var i = flyers.length - 1; i >= 0; i--) {
      var f = flyers[i];
      f.t += dt;
      if (f.t < 0) continue;
      var k = f.t / f.life;
      if (k >= 1) { flyers.splice(i, 1); continue; }
      var e = k * k * (3 - 2 * k);
      var x = f.x + (f.tx - f.x) * e;
      var y = f.y + (f.ty - f.y) * e - Math.sin(e * Math.PI) * 40;
      var sc = f.scale * (1 - 0.35 * e);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.4 + e * 0.9);
      ctx.scale(sc, sc);
      ctx.fillStyle = 'rgba(37,37,37,.14)';
      ctx.fillRect(-17, -22, 36, 46);
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(-19, -24, 36, 46);
      ctx.strokeStyle = '#252525';
      ctx.lineWidth = 2;
      ctx.strokeRect(-19, -24, 36, 46);
      ctx.fillStyle = 'rgba(37,37,37,.24)';
      for (var l = 0; l < 3; l++) ctx.fillRect(-13, -17 + l * 10, 24 - l * 4, 1.8);
      ctx.restore();
    }
  }

  function drawMergeFx(dt) {
    if (!mergeFx) return;
    mergeFx.t += dt;
    var k = mergeFx.t / 0.6;
    if (k >= 1) { mergeFx = null; return; }
    ctx.strokeStyle = 'rgba(255,209,102,' + (0.9 * (1 - k)) + ')';
    ctx.lineWidth = 4 * (1 - k) + 1;
    ctx.beginPath();
    ctx.arc(mergeFx.x, mergeFx.y, 10 + k * 44, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawSparks(dt) {
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += (s.g || 200) * dt;
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2));
      ctx.fillStyle = '#252525';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  /* ================= 交互 ================= */
  function walkTo(x) {
    mm.target = clamp(x, 34, W - 34);
  }

  cv.addEventListener('pointerdown', function (ev) {
    var p = view.at(ev);
    for (var i = 0; i < PADS.length; i++) {
      var pad = PADS[i];
      if (p.x >= pad.x && p.x <= pad.x + pad.w && p.y >= PAD_Y - 30 && p.y <= FLOOR_Y + 10) {
        walkTo(pad.cx);
        if (mm.pad === pad && mm.cool <= 0) { mm.cool = 0.35; usePad(pad); }
        return;
      }
    }
    if (p.y > FLOOR_Y - 130) walkTo(p.x);
  });

  var held = { l: false, r: false };
  w.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { held.l = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { held.r = true; e.preventDefault(); }
  });
  w.addEventListener('keyup', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') held.l = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') held.r = false;
  });

  /* ================= 价格 ================= */
  var priceT = 0, trend = 0;
  function tickPrice(dt) {
    priceT += dt;
    if (priceT > 4 + Math.random() * 5) {
      priceT = 0;
      trend = (Math.random() - 0.45) * 0.09;
    }
    S.price += trend * dt + (Math.random() - 0.5) * 0.5 * dt + (1 - S.price) * 0.18 * dt;
    S.price = clamp(S.price, 0.62, 1.78);
  }

  /* ================= 每帧 ================= */
  var uiT = 0;
  function render() {
    Idle.$('#pageText').textContent = '这张纸 ' + Math.floor(S.ink) + ' / ' + SHEET + ' 字';
    Idle.$('#pageBar').style.width = Math.min(100, S.ink / SHEET * 100) + '%';
  }

  Idle.loop(function (dt, t) {
    T = t;
    if (held.l) walkTo(mm.x - 30);
    if (held.r) walkTo(mm.x + 30);

    tickPrice(dt);
    addInk(inkRate() * dt, false);
    stepMomo(dt);
    viewT += dt;
    if (viewT > 0.12) {
      viewT = 0;
      if (roll.length) viewG = roll.slice();
    }
    if (paperFlash > 0) paperFlash = Math.max(0, paperFlash - dt * 9);

    drawBg();
    drawShelf();
    drawPens(t);
    drawFunnel(t);
    drawPaper(t);
    drawDrops(dt);
    drawPads();
    drawStack();
    drawFlyers(dt);
    drawMomo(t);
    drawMergeFx(dt);
    drawSparks(dt);
    drawSign(786, 58, 156, 84, '稿费', fmt(Math.floor(S.money)), '#ffd166');
    drawSign(786, 164, 156, 74, '待售稿纸', fmt(S.sheets) + ' 张', null);
    drawSign(786, 262, 156, 74, '一张稿纸', fmt(Math.round(sheetValue())) + ' 稿费', null);

    uiT += dt;
    if (uiT > 0.12) { uiT = 0; render(); }
  });

  /* ================= 起手 ================= */
  var offInk = Idle.offline(S, inkRate(), 8 * 3600, 0.6);
  if (offInk > 0) {
    var beforeSheets = S.sheets;
    addInk(offInk, true);
    render();
    if (S.sheets > beforeSheets) {
      Idle.toast('离开 ' + Idle.fmtTime(S.away) + '，笔替你写完 ' + (S.sheets - beforeSheets) + ' 张稿纸');
    }
  }
  S.away = 0;
  Idle.autoSave(KEY, S, 5000);

  w.__paper = {
    S: S,
    rate: inkRate,
    buy: buyPen,
    merge: mergeAll,
    sell: sellNow,
    batchUp: buyBatch,
    addInk: function (n) { addInk(n, false); },
    setMoney: function (v) { S.money = v; },
    setPrice: function (v) { S.price = v; },
    walkTo: walkTo,
    momo: mm,
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }
  };
})(window);
