/* 厅里的音效层。
 *
 * 为什么是"现算的合成音"而不是 mp3：
 * 站点资源口径是"dist 里只有 js 与 css，没有字体、没有图片"（见 README「资源口径」），
 * 一旦塞进音效包，包体与首屏都会多出一截，而这些声音只在点开的瞬间需要。
 * WebAudio 用振荡器 + 一段一次性生成的噪声音频，**零资源、零请求**，代价是每个声音要写清楚"它是什么做的"。
 *
 * 现在只服务外壳三件事：开、关、点。局内声音归游戏自己（墨潮在 rogue/audio.ts，
 * 稿子大亨在 public/idle/paper/），所以这里不保留任何机台音色 —— 第一性原理：没有调用方的音色就是死代码。
 *
 * 两件必须成立的事：
 * 1. 不自动播：AudioContext 在第一次 pointerdown / keydown 里才创建（移动端与 Chrome 的 autoplay 策略）。
 * 2. 连击不能炸耳朵：130ms 内超过 12 个声音就丢弃，音量走一个总 gain，静音开关落 localStorage。
 */

export type SfxApi = {
  play: (name: string, opt?: { rate?: number; gain?: number; pan?: number }) => void;
  setMuted: (m: boolean) => void;
  toggle: () => boolean;
  isMuted: () => boolean;
  unlock: () => void;
  perf: () => { ctx: string; plays: number; dropped: number; voices: number };
  stop: () => void;
};

type V = {
  w?: 'sine' | 'tri' | 'sqr' | 'saw' | 'noise';
  f?: number;
  f2?: number;
  d?: number;   // 时长 ms
  g?: number;   // 峰值增益
  at?: number;  // attack ms
  lp?: number;  // 噪声低通（Hz）
  hp?: number;  // 噪声高通（Hz）
  q?: number;
  pan?: number;
  t?: number;   // 相对延迟 ms
};

/* ---------------- 音色表：外壳三种动作 ---------------- */
const BANK: Record<string, V[]> = {
  /* 开一层：一声纸被掀起的擦，垫一个往下落的低音 */
  'ui.open': [{ w: 'noise', hp: 520, lp: 3200, d: 190, g: 0.12 }, { w: 'sine', f: 210, f2: 150, d: 170, g: 0.07 }],
  /* 关：反向，更短、更闷 */
  'ui.close': [{ w: 'noise', lp: 1300, d: 150, g: 0.1 }, { w: 'sine', f: 300, f2: 190, d: 170, g: 0.05 }],
  /* 点：一记方波的短促 "嗒"，是这套界面的基本触点 */
  'ui.click': [{ w: 'sqr', f: 600, f2: 700, d: 42, g: 0.07 }]
};

const NAMES = ['sine', 'triangle', 'square', 'sawtooth'] as const;

export function createSfx(): SfxApi {
  let ac: AudioContext | null = null;
  let master: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  let muted = false;
  let plays = 0;
  let dropped = 0;
  let live = 0;
  let recent: number[] = [];

  try {
    muted = localStorage.getItem('txxt.hall.muted') === '1';
  } catch (e) { /* 隐私模式下没有 localStorage，按"有声"处理 */ }

  function ensure(): boolean {
    if (ac) return true;
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return false;
    let ctx: AudioContext;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
    } catch (e) {
      return false;
    }
    const m = ctx.createGain();
    m.gain.value = 0.62;
    m.connect(ctx.destination);
    /* 噪声只用一段 0.6s 的白噪，后面靠滤波与包络塑形 —— 比每声 new Buffer 便宜得多 */
    const n = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    ac = ctx; master = m; noise = buf;
    return true;
  }

  function unlock() {
    if (muted) return;
    if (!ensure() || !ac) return;
    if (ac.state === 'suspended') ac.resume().catch(function () { /* 忽略 */ });
  }

  function play(name: string, opt?: { rate?: number; gain?: number; pan?: number }) {
    if (muted) return;
    const spec = BANK[name];
    if (!spec) return;
    if (!ensure() || !ac || !master || !noise) return;
    if (ac.state === 'suspended') ac.resume().catch(function () { /* 忽略 */ });

    const now = ac.currentTime;
    /* 连击限流：130ms 内超过 12 声就把后面的丢掉（连点页签时不会叠成噪音） */
    recent = recent.filter(function (t) { return now - t < 0.13; });
    if (recent.length >= 12) { dropped++; return; }
    recent.push(now);

    const rate = opt && opt.rate ? opt.rate : 1;
    const extra = opt && opt.gain ? opt.gain : 1;
    plays++;

    for (let i = 0; i < spec.length; i++){
      const v = spec[i];
      const at = now + (v.t || 0) / 1000;
      const dur = (v.d || 120) / 1000;
      const gain = (v.g || 0.1) * extra;
      const env = ac.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + (v.at || 4) / 1000);
      env.gain.exponentialRampToValueAtTime(0.0001, at + dur);

      let node: AudioNode;
      if (v.w === 'noise'){
        const src = ac.createBufferSource();
        src.buffer = noise;
        src.playbackRate.value = rate;
        let out: AudioNode = src;
        if (v.lp){
          const f = ac.createBiquadFilter();
          f.type = 'lowpass'; f.frequency.value = v.lp; f.Q.value = v.q || 0.7;
          out.connect(f); out = f;
        }
        if (v.hp){
          const f = ac.createBiquadFilter();
          f.type = 'highpass'; f.frequency.value = v.hp; f.Q.value = v.q || 0.7;
          out.connect(f); out = f;
        }
        node = out;
        src.start(at); src.stop(at + dur + 0.02);
      } else {
        const osc = ac.createOscillator();
        const idx = NAMES.indexOf((v.w || 'sine') as any);
        osc.type = idx >= 0 ? NAMES[idx] : 'sine';
        const f0 = (v.f || 440) * rate;
        osc.frequency.setValueAtTime(f0, at);
        if (v.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, v.f2 * rate), at + dur);
        node = osc;
        osc.start(at); osc.stop(at + dur + 0.02);
      }

      if (v.pan && 'createStereoPanner' in ac){
        const p = ac.createStereoPanner();
        p.pan.value = v.pan;
        node.connect(p); p.connect(env);
      } else {
        node.connect(env);
      }
      env.connect(master);

      live++;
      /* AudioNode 的类型里没有 "ended"，但振荡器与 BufferSource 都确实会发 —— 这里只用来数在飞的音数 */
      (node as any).addEventListener('ended', function () { live = Math.max(0, live - 1); });
    }
  }

  function setMuted(m: boolean) {
    muted = !!m;
    try { localStorage.setItem('txxt.hall.muted', muted ? '1' : '0'); } catch (e) { /* 忽略 */ }
    if (muted && ac && ac.state === 'running') ac.suspend().catch(function () { /* 忽略 */ });
    if (!muted) unlock();
  }

  function toggle() { setMuted(!muted); return muted; }

  /* 关掉一层时把还在响的收掉：切走之后不该再有余音，也不该让 ctx 一直跑在后台 */
  function stop() {
    if (ac && ac.state === 'running'){ ac.suspend().catch(function () { /* 忽略 */ }); }
    live = 0;
    recent = [];
  }

  function perf() {
    return { ctx: ac ? ac.state : 'none', plays: plays, dropped: dropped, voices: live };
  }

  return {
    play: play,
    setMuted: setMuted,
    toggle: toggle,
    isMuted: function () { return muted; },
    unlock: unlock,
    perf: perf,
    stop: stop
  };
}
