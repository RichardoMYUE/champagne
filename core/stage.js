// 两个场景共用同一场宴席：一只一只地碰 → 撑不住整座塌 → 打账单、宾客鼓掌 → 点一下，换下一场，摞高一层
import { S, SC, COUNT, reset, reseed, shape, tap, update, pick } from './tower.js'; import { createFx } from './fx.js'; import { audio } from './audio.js'; import * as crowd from './crowd.js'; import * as show from './show.js';
export const lab = {};   // 测试脚本用：直接跳到第几场
export const B = { on: false, t: 0, p: 0, fly: 0, pop: 0, tilt: 0, ink: 0, press: 1, out: 0, leaving: false, data: null };   // 账单动画走到哪了
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, back = x => { x = Math.min(1, Math.max(0, x)); const c = 1.45; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export function createStage(view) {
  const fx = createFx(view, audio), pose = { flip: 0, face: 0, hop: 0, hv: 0, roll: 0, rv: 0, sum: 0, n: 0, tick: 0 }; let press = null, wish = null, tapAt = -9, shots = 0;
  const party = () => { shape(show.now().n); view.tower(show.pink()); crowd.seat(); };
  S.emit = (k, e = {}) => { fx.on(k, e); if (k === 'tap') { crowd.on.tap(e); pose.hv += 34 + 40 * e.risk; pose.rv += (Math.random() - 0.5) * 3; } else if (k === 'collapse') { crowd.on.collapse(); pose.hv += 90; pose.rv += (Math.random() < 0.5 ? -1 : 1) * 5; } else if (k === 'hit' && !e.glass && Math.hypot(e.x, e.z - 55 * SC) < 16 * SC && e.v > 90) { pose.hv += 12; pose.rv += (Math.random() - 0.5) * 2; } };
  reseed(Math.random() * 2e9); party(); view.snapScale(); reset(); view.paper.title(show.now().sign, show.now().price);
  function open() { let left = 0; const w = S.world; for (let n = 0; n < COUNT; n++) left += w.st[n] < 2 && w.p[n * 3 + 1] > 0; B.data = show.settle(S.broken, S.taps, crowd.G.length, left); Object.assign(B, { on: true, t: 0, p: 0, fly: 0, pop: 0, tilt: 0, ink: 0, press: 1, out: 0, leaving: false, hit: false }); view.paper.write(B.data, show.invite()); B.sealed = false; audio.on('print', {}, 1); }
  function next() { B.clap = false; B.leaving = true; B.lt = 0; view.billing = false; show.advance(); party(); reset(true); S.emit('build'); crowd.on.build(); audio.on('swish', {}, 1); pose.sum = pose.n = 0; pose.flip = 1; pose.face = 0; pose.wait = 0; pose.swap = () => view.paper.title(show.now().sign, show.now().price); }
  function hand(x, y) {
    const gap = S.time - tapAt; tapAt = S.time; if (B.on && !B.leaving) { if (B.t > 1.35 && gap > 0.45 || B.t > 2.3) next(); else crowd.on.snap(); return; }   // 一路猛点的人，别把账单误点没了：手停一下再点才换下一场
    if (S.phase === 'fall') return crowd.on.snap(); if (S.phase === 'build') { if (S.build > 0.4) wish = [x, y]; return; } if (S.phase !== 'idle') return; const g = pick(view.project, x, y); if (tap(g, x - view.project(0, 50, 0).x) && S.taps === 1) { pose.wait = 0.26; pose.swap = null; }
  }
  function bill(dt) {
    if (!B.on) { if (S.phase === 'done' || S.phase === 'fall' && S.t > 1.75 + 0.5 * (SC - 1)) open(); else if (S.phase === 'fall' && !B.clap && S.t > 1.2 + 0.4 * (SC - 1)) { B.clap = true; crowd.on.bill(); audio.on('clap', {}, 1); } return view.bill(null); } if (!B.sealed && B.t > 0) { B.sealed = true; view.paper.seal(B.data); } B.t += dt; const t = B.t;
    B.p = ease(t / 0.42); B.fly = back((t - 0.34) / 0.34); B.tilt = Math.sin(Math.max(0, t - 0.34) * 9) * 0.05 * Math.exp(-Math.max(0, t - 0.34) * 5); view.billing = !B.leaving && t > 0.1;
    const s = (t - 0.92) / 0.10; B.ink = Math.min(1, Math.max(0, s * 1.4)); B.press = s < 1 ? 2.3 - 1.3 * Math.max(0, s) ** 2 : 1; if (s >= 1 && !B.hit) { B.hit = true; view.shake(0.16); audio.on('stamp', {}, 1); } B.pop = s >= 1 ? -0.035 * Math.exp(-(s - 1) * 1.2) * Math.cos((s - 1) * 2.2) : 0;
    if (B.leaving) { B.lt += dt; B.out = Math.min(1, (B.lt / 0.30) ** 1.5); if (B.out >= 1) B.on = false; } view.bill(B.on ? B : null);
  }
  function sign(dt) { // 牌子：碰一下跳一下，翻个面变成计价牌，金额一路往上滚
    const q = pose, L = show.now(); q.hv -= 620 * dt; q.hop += q.hv * dt; if (q.hop < 0) { q.hop = 0; q.hv = q.hv < -30 ? -q.hv * 0.32 : 0; q.rv *= 0.6; } q.rv += (-q.roll * 160 - q.rv * 9) * dt; q.roll += q.rv * dt; if (q.wait > 0 && (q.wait -= dt) <= 0) { q.flip = 1; q.face = 1; } if (q.flip > 0) { q.flip = Math.max(0, q.flip - dt * 5.5); if (q.flip < 0.5 && q.swap) { q.swap(); q.swap = null; } }
    if (q.face && !B.on) { const want = S.broken; if (q.n !== want || q.sum !== want * L.price) { q.tick -= dt; if (q.tick <= 0 && (q.flip < 0.5)) { q.tick = 0.045; q.n = want - q.n > 3 ? q.n + Math.ceil((want - q.n) * 0.4) : want; q.sum = q.n * L.price; view.paper.count(q.n, q.sum); } } } else if (B.on && !B.leaving && q.n !== B.data.rows[0][2] / L.price) { q.n = B.data.rows[0][2] / L.price; q.sum = q.n * L.price; view.paper.count(q.n, q.sum); }
    const a = q.flip > 0.5 ? (1 - q.flip) * Math.PI : -q.flip * Math.PI; view.signPose.set(a, q.hop * SC, q.roll * 0.10, 0);
  }
  lab.view = view; lab.jump = (i, seed, round = 0) => { show.P.i = i; show.P.round = round; reseed(seed); party(); view.snapScale(); reset(); view.paper.title(show.now().sign, show.now().price); Object.assign(pose, { face: 0, n: 0, sum: 0, flip: 0, wait: 0 }); B.on = B.clap = false; view.bill(null); view.billing = false; };
  return {
    pointer(type, x, y, e) {
      if (type === 'pointerdown') { press = { id: e.pointerId, x, y, t: performance.now() }; return; }
      if (!press || press.id !== e.pointerId) return; if (type === 'pointercancel') { press = null; return; } if (Math.hypot(x - press.x, y - press.y) > 20) { press = null; return; }
      if (type === 'pointerup') { const long = performance.now() - press.t > 900; press = null; if (!long) hand(x, y); }
    },
    cancel() { press = null; },
    update(dt) { update(dt); if (wish && S.phase === 'idle') { const [x, y] = wish; wish = null; hand(x, y); } fx.update(dt); crowd.update(dt); if (crowd.flashes !== shots) { shots = crowd.flashes; audio.on('shot', {}, 1); } bill(dt); sign(dt); audio.update(dt); view.frame(dt); },
  };
}
