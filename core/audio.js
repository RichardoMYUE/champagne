// 声音：只播包内的 MP3。玻璃的每一声都剪自真录音（first、rest）；宾客和账单的声音是另一份（room）。每一声都由真实的碰撞、碎裂触发；一起碎得太多时，用一层“哗啦”托底，单声负责脆。
// 宿主的声音上下文只有解码、播放、增益这几样，没有压缩器，所以响度靠这里的规则自己管住。
import { SFX as GLASS } from './sfx-map.js'; import { ROOM } from './room-map.js';
const SFX = { ...GLASS, ...ROOM }, FILES = ['first', 'rest', 'room'], MAXV = 26; let n = 0; const last = {}; const pick = (k, c) => k + (n = (n * 7 + 5) % 9973) % c;
const M = { broken: 0, n: 0, solo: 0, fall: 0, t: 0, t0: 0, bed: 0, recent: 0, slow: 1, vib: 0 };
// 规则：发生了什么 → 播哪几声。纯计算，离线混音检查用的也是它。out(名字, 响度, 快慢, 延迟)
export function rules(k, e, out, slow = 1) {
  const t = M.t, gap = (id, s) => { if (t - (last[id] ?? -9) < s) return false; last[id] = t; return true; }, r = () => 0.92 + 0.16 * Math.random(), w = 0.80 + 0.20 * Math.min(1, slow / 0.6);
  const age = t - M.t0, late = !M.fall || age < 0.9 ? 1 : Math.max(0.10, Math.exp(-(age - 0.9) / 0.28));   // 画面静下来以后，零星的声音也要跟着轻下去
  switch (k) {
    case 'tap': M.solo = 1; out('ting' + (e.k > 4 ? 1 : 0), 0.26, 0.92 + 0.10 * Math.min(6, e.n) * 0.6 + 0.25 * e.risk, 0); if (e.risk > 0.12) out('rattle', 0.06 + 0.55 * e.risk, 0.94 + 0.12 * Math.random(), 0.05); if (e.risk > 0.45 && gap('gasp', 1.0)) out('gasp0', 0.10 + 0.20 * e.risk, 0.95 + 0.12 * Math.random(), 0.10); return;   // 越悬，叮得越高、塔里杯子磕碰得越响
    case 'collapse': M.fall = 1; M.t0 = t; M.broken = 0; M.bed = 1; M.recent = 6; out('crashA', 1.12, 1, 0); out('gasp1', 0.40, 1, 0.14); return out('thud', 0.28, 1, 0.06);
    case 'break': M.broken++; M.recent += 1; if (M.solo) { M.solo = 0; last.smash = t; return out(M.n++ % 3 ? pick('smash', 8) : 'smash0', 0.92, (0.94 + 0.12 * Math.random()), 0); }
      if (M.fall && M.bed === 1 && M.broken >= 48) { M.bed = 2; out('crashB', 1.32, 1, 0); out('thud', 0.34, 0.86, 0.10); } else if (M.bed === 2 && M.broken >= 110) { M.bed = 3; out('tail', 0.34, 1, 0.22); }
      if (gap('smash', M.recent > 8 ? 0.105 : M.recent > 3 ? 0.06 : 0.03)) out(pick('smash', 8), (!M.fall ? 0.62 : 0.74 / Math.sqrt(1 + M.recent * 0.10)) * (0.8 + 0.4 * Math.random()) * late, (0.86 + 0.34 * Math.random()) * w, 0); return;
    case 'hit': if (!e.glass || e.v < 34 || !gap('clink', 0.07 + 0.016 * M.recent)) return; return out(pick('clink', 6), Math.min(0.5, 0.10 + e.v / 420) / Math.sqrt(1 + M.recent * 0.2) * Math.sqrt(late), r() * 1.02, 0);
    case 'chip': if (!gap('chip', M.recent > 6 ? 0.09 : 0.045)) return; return out(pick('chip', 8), Math.min(0.5, 0.08 + e.v / 520) * Math.sqrt(late), r() * 1.05, 0);
    case 'floor': if (!gap('floor', 0.11)) return; return out(pick('floor', 3), (0.20 + 0.16 * Math.random()) * late, r(), 0.02);
    case 'shot': if (gap('shot', 0.08)) out('shot', 0.13 + 0.07 * Math.random(), 0.94 + 0.14 * Math.random(), 0); return;   // 宾客手机咔嚓
    case 'print': return out('print', 0.30, 1, 0);
    case 'stamp': out('thud', 0.34, 1.1, 0); return out('stamp', 0.62, 1, 0);
    case 'clap': return out('clap', 0.40, 1, 0.12);
    case 'swish': return out('swish', 0.30, 1, 0);
    case 'build': M.fall = 0; M.bed = 0; M.broken = 0; M.n = 0; M.recent = 0; for (const i in last) delete last[i]; for (let i = 0; i < 8; i++) out('set' + i, 0.30 + 0.03 * i, 1, 0.08 + i * 0.085); return;
  }
}
export const tick = dt => { M.t += dt; M.recent *= Math.exp(-dt * 7); };
let ac = null, master = null, live = false, paused = false, voices = 0; const buffers = {}, loading = {}, shift = {}, late = []; let hush = null;
function context() { if (ac) return ac; const C = window.AudioContext || window.webkitAudioContext; ac = typeof dy !== 'undefined' && typeof dy.getAudioContext === 'function' ? dy.getAudioContext() : C ? new C() : null; if (!ac) return null; master = ac.createGain(); master.gain.value = 0.8 / 0.7; master.connect(ac.destination); return ac; }
function decode(name) {
  if (buffers[name] || loading[name]) return loading[name] || Promise.resolve(); const c = context(); if (!c) return Promise.resolve();
  return loading[name] = fetch('assets/' + name + '.mp3').then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)).then(buf => { // 各家解码器开头多出来的空白不一样长，用 0.05 秒处的标记对齐
    const d = buf.getChannelData(0), N = Math.min(d.length, buf.sampleRate * 0.4 | 0); let s = 0; for (let i = 0; i < N; i++) if (Math.abs(d[i]) > 0.2) { s = Math.max(0, i / buf.sampleRate - 0.05); break; } shift[name] = s; buffers[name] = buf; const now = Date.now(); for (const q of late.splice(0)) if (now - q.at < 400) q.go();
  }).catch(e => console.warn('[声音] 加载失败', name, e)).then(() => { delete loading[name]; });
}
function voice(name, gain, rate, delay) {
  const c = SFX[name]; if (!c || !live || paused) return; const f = FILES[c[2]], buf = buffers[f]; if (!buf) { if (late.length < 6) late.push({ at: Date.now(), go: () => voice(name, gain, rate, delay) }); return; }
  if (voices >= MAXV && gain < 0.5) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(master); voices++; s.onended = () => { voices--; s.disconnect(); g.disconnect(); }; s.start(ac.currentTime + delay, c[0] + shift[f], c[1]); if (name === 'clap') hush = { g, v: gain, off: false };
}
function buzz(long) { const now = performance.now(); if (now - M.vib < 75) return; M.vib = now; try { if (long && typeof dy.vibrateLong === 'function') dy.vibrateLong({}); else if (typeof dy.vibrateShort === 'function') dy.vibrateShort({}); } catch { /* 宿主不给震就算了 */ } }
export const audio = {
  on(k, e, slow) { if (k === 'build' && hush) hush.off = true; const b0 = M.bed; rules(k, e, voice, slow); if (k === 'tap' || k === 'break' && Math.random() < 0.5) buzz(false); if (k === 'collapse' || k === 'stamp' || M.bed > b0 && M.bed < 3) buzz(true); },
  load() { decode('first').then(() => decode('rest')).then(() => decode('room')); }, unlock() { if (live) return; live = true; if (!context()) return; try { if ('resume' in ac) ac.resume(); } catch { /* 宿主没有这一项 */ } this.load(); },
  pause() { paused = true; }, resume() { paused = false; }, update(dt) { tick(dt); if (hush?.off) { hush.v *= Math.exp(-dt * 9); hush.g.gain.value = hush.v; if (hush.v < 0.005) hush = null; } }   // 换下一座塔时，掌声很快收住,
};
