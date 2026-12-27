// 一座塔从头到尾：立着 → 碰一只碎一只，剩下的越来越悬 → 撑不住了，整座垮 → 静下来 → 重新摆好
import { World, NP } from './phys.js'; import { H, R, COM } from './glass.js';
export const GAP = R * 2 + 0.12, YAW = 0.30, MAXN = 12, MAXC = MAXN * (MAXN + 1) * (2 * MAXN + 1) / 6;   // 最高 12 层，650 只
export let N = 0, COUNT = 0, TOP = 0, SC = 1, FULL = 1;   // 层数、只数、塔高、比 8 层那座大多少、底下正中那只扛几只的重量
let seed = 1; export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; export const reseed = s => { seed = (s | 0) % 2147483646 + 1; };
export const home = [];   // 每只杯子原来的位置
export function shape(n) {
  if (n === N) return; N = n; COUNT = N * (N + 1) * (2 * N + 1) / 6; TOP = N * H; SC = N / 8; home.length = 0;
  for (let k = 0; k < N; k++) for (let i = 0; i < N - k; i++) for (let j = 0; j < N - k; j++) { const a = (i - (N - k - 1) / 2) * GAP, b = (j - (N - k - 1) / 2) * GAP, c = Math.cos(YAW), s = Math.sin(YAW); home.push({ k, i, j, x: a * c + b * s, y: k * H, z: -a * s + b * c, yaw: (i * 7 + j * 3 + k * 5) % 6, up: [], down: [], face: Math.min(i, N - 1 - k - j) }); }   // face：离看得见的那两面有几排
  const at = new Map(home.map((h, n) => [h.k * 1e4 + h.i * 100 + h.j, n])); home.forEach((h, n) => { if (h.k) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const d = at.get((h.k - 1) * 1e4 + (h.i + a) * 100 + h.j + b); h.down.push(d); home[d].up.push(n); } });
  const ld = new Float64Array(COUNT); FULL = 1; for (let n = COUNT - 1; n >= 0; n--) { ld[n] += 1; FULL = Math.max(FULL, ld[n]); for (const d of home[n].down) ld[d] += ld[n] / 4; }
}
export const S = { phase: 'idle', t: 0, world: null, hit: -1, broken: 0, taps: 0, slow: 1, still: 0, wakeAt: new Float64Array(MAXC), near: new Uint8Array(MAXC), swayX: 0, emit() {}, build: 9, slosh: 0, time: 0,
  seat: new Uint8Array(MAXC), cap: new Float64Array(MAXC), ld: new Float64Array(MAXC), to: new Float64Array(MAXC * 2), ti: new Float64Array(MAXC * 2), r0: -1, due: new Map(), tapAt: -9, run: 0, risk: 0, front: new Uint8Array(MAXC * NP), lean: [0, 0], leanTo: [0, 0], wob: 0, wt: 0, loose: 0 };
// 什么时候塌：cap 一只杯子能扛的重量，是满塔时最重那只的几倍；spread 结实程度差多少；shock 每碰一下附近的杯子脆多少、all 全塔脆多少；burst 一口气掉这么多只，就整座垮；left 桌面以上只剩这么几只，也一起收尾
export const RULE = { cap: 1.62, spread: 0.6, shock: 0.05, all: 0.036, burst: 34, wake: 45, hard: 2.6, left: 45 };
export function reset(build = false) {
  if (!N) shape(8);
  const w = S.world = new World(COUNT, SC); for (const h of home) w.add(h.x, h.y, h.z, h.yaw, rnd()); w.fill = new Float64Array(COUNT); for (let n = 0; n < COUNT; n++) { w.fill[n] = 0.93 + 0.07 * rnd(); S.cap[n] = RULE.cap * FULL * (1 - RULE.spread / 2 + RULE.spread * rnd()); w.tough[n] *= RULE.hard; }
  w.wakeJ = RULE.wake; S.phase = build ? 'build' : 'idle'; S.t = 0; S.hit = -1; S.broken = 0; S.taps = 0; S.slow = 1; S.still = 0; S.fallT = 0; S.build = build ? 0 : 9; S.slosh = 0; S.seat.fill(1); S.due.clear(); S.run = 0; S.lostAt = -9; S.last = null; S.lean = [0, 0]; S.leanTo = [0, 0]; S.way = [rnd() < 0.5 ? -0.9 : 0.9, 0.3]; S.wob = 0; S.wt = 0; S.loose = 0; S.r0 = -1; S.front.fill(0); S.to.fill(0); S.ti.fill(0); strain();
}
// 算一遍：谁站不住了，谁被压得快裂了。从塔尖往下，把重量一层层交给下面还在的杯子
export function strain() {
  const { seat, ld, cap, due } = S; let risk = 0, lx = 0, lz = 0, up = 0, sag = 0; ld.fill(0); const now = S.time;
  for (let n = COUNT - 1; n >= 0; n--) {
    if (!seat[n]) continue; const h = home[n], q = ld[n] += 1; const r = q / cap[n]; if (r > risk) risk = r; if (r > 1 && !due.has(n)) due.set(n, [now + 0.03 + 0.13 * rnd(), 1]);
    if (!h.k) continue; up++; const d = h.down, on = d.map(m => seat[m] ? 1 : 0), c = on[0] + on[1] + on[2] + on[3];
    let mx = 0, mz = 0; if (c < 4) { sag += q * (4 - c); for (let i = 0; i < 4; i++) if (!on[i]) { mx += home[d[i]].x - h.x; mz += home[d[i]].z - h.z; } lx += mx * q; lz += mz * q; }
    { const a = c < 4 ? (c === 3 ? 0.13 : 0.2) : 0; if (a && Math.hypot(mx, mz) < 0.5) { mx = n % 2 ? 1 : -1; mz = 0.4; } const l = Math.hypot(mx, mz) || 1; S.to[n * 2] = mx / l * a; S.to[n * 2 + 1] = mz / l * a; }   // 少了一只托着，就朝空的那边歪
    if (c === 4) for (const m of d) ld[m] += q / 4; else if (c === 3) { const m = on.indexOf(0); for (let i = 0; i < 4; i++) if (on[i]) ld[d[i]] += q * (i === 3 - m ? 0.2 : 0.4); }
    else { for (let i = 0; i < 4; i++) if (on[i]) ld[d[i]] += q / c; if (!(c === 2 && on[0] === on[3]) && due.get(n)?.[1] !== 0) due.set(n, [now + 0.02 + 0.05 * rnd(), 0]); }   // 只剩对角两只还站得住；剩相邻两只或更少，滑下来
  }
  if (S.r0 < 0) S.r0 = risk; const press = Math.min(1, Math.max(0, (risk - S.r0) / (1 - S.r0)));   // 有多悬：0 稳稳的，1 马上垮。压得多重、歪了多少只、碰了几下，一起算
  S.up = up; S.risk = 1 - (1 - press) * (1 - 0.75 * Math.min(1, sag / (45 * SC * SC))) * (1 - 0.5 * Math.min(1, S.taps / 10));
  const l = Math.hypot(lx, lz); if (l > 1) S.way = [lx / l, lz / l * 0.6]; const a = (S.risk * 5 + Math.max(0, S.risk - 0.45) * 17) * SC ** 1.35; S.leanTo = [S.way[0] * a, S.way[1] * a];   // 越往后歪得越快，快塌时塔尖偏出一个杯宽还多
}
// 裂口传多快（厘米/秒）；垮得最猛的那一小会儿放慢
export const PACE = { wave: 420, slowFrom: 0.38, slowTo: 0.60, slow: 0.5, near: 24 };
export function tap(g, dx = 0) {
  if (S.phase !== 'idle' || g < 0) return false; const w = S.world, h0 = home[g], a = g * 3;
  S.hit = g; S.taps++; if (S.time - S.lostAt > 0.5) S.run = 0; S.swayX = dx > 0 ? -1 : 1; const x = w.p[a], y = w.p[a + 1], z = w.p[a + 2];
  for (let n = 0; n < COUNT; n++) { const h = home[n]; S.cap[n] *= 1 - RULE.all - RULE.shock * Math.exp(-Math.hypot(h.x - x, h.y + COM - y, h.z - z) / 20); }
  S.seat[g] = 0; S.due.delete(g); w.wake(g); w.v[a] += S.swayX * 30; w.v[a + 2] += 26; w.smash(g, 120, rnd); settle(); strain();
  for (let o = w.sn - NP; o < w.sn; o++) { const b = o * 3; w.sv[b] += (rnd() - 0.5) * 190; w.sv[b + 1] += 40 + rnd() * 150; w.sv[b + 2] += 90 + rnd() * 210; S.front[o] = 1; }   // 碎片朝着人迸出来
  for (let n = 0; n < COUNT; n++) { const e = home[n], X = e.x - x, Y = e.y + COM - y, Z = e.z - z, d = Math.hypot(X, Y, Z); if (n === g || d > 34) continue; const f = 0.20 * Math.exp(-d / 12), l = Math.hypot(X, Z) || 1; S.ti[n * 2] += X / l * f; S.ti[n * 2 + 1] += Z / l * f; }   // 旁边的被震得一歪
  S.loose = 1; S.wob = Math.min(3.6, S.wob * 0.6 + 0.7 + 2.4 * S.risk); S.emit('tap', { k: h0.k, x, y, z, n: S.taps, risk: S.risk }); return true;
}
// 撑不住了：从 g 那里开始，整座垮
function collapse(g) {
  const h0 = home[g], w = S.world; S.phase = 'fall'; S.t = 0; S.fallT = 0; S.slow = 1; S.k0 = h0.k; S.due.clear(); w.wakeJ = 9; w.thin = Math.max(0, 1 - 300 / COUNT) * 0.8; S.heavy = Math.max(0, 1 - 300 / COUNT) * 0.6; for (let n = 0; n < COUNT; n++) w.tough[n] /= RULE.hard;
  const sp = PACE.wave * SC * (1 + 0.7 * h0.k / (N - 1));   // 越高的地方，裂口到桌面越远，传得快一点才不拖
  home.forEach((h, n) => { const dy = h.y - h0.y, d = Math.hypot(h.x - h0.x, h.z - h0.z, dy * (dy > 0 ? 0.8 : 1.15)); S.wakeAt[n] = n === g ? 0 : d / sp * (0.75 + 0.5 * rnd()); S.near[n] = d < PACE.near ? 1 : 0; }); S.emit('collapse', { k: h0.k, taps: S.taps });
}
// 掉下来搁在别处歇着的杯子：旁边一有动静就重新算，免得托它的没了它还悬着
function settle() { const w = S.world; for (let n = 0; n < COUNT; n++) if (!S.seat[n] && w.st[n] === 0) w.wake(n); }
function lose(n) { if (S.seat[n]) { S.seat[n] = 0; S.dirty = 1; S.run++; S.last = n; S.lostAt = S.time; } }
function stand(dt) {
  const w = S.world; w.calm = 0.25;
  // 晃：碰一下晃一阵，越悬晃得越凶、越久；快撑不住时一直在抖
  const tremble = Math.max(0, S.risk - 0.45) * 0.8; S.wob = Math.max(S.taps ? tremble : 0, S.wob * Math.exp(-dt * (3.2 - 1.9 * S.risk))); S.wt += dt; for (const i of [0, 1]) S.lean[i] += (S.leanTo[i] - S.lean[i]) * Math.min(1, dt * 4);
  const hz = 14 - 5 * S.risk, s = Math.sin(S.wt * hz) * S.wob, ox = S.lean[0] + s * S.swayX, oz = S.lean[1] + s * 0.3; S.slosh = Math.cos(S.wt * hz) * S.wob * S.swayX * 0.45;
  if (S.taps) for (let n = 0; n < COUNT; n++) { if (S.seat[n] !== 1) continue; if (w.st[n] !== 0) { lose(n); continue; } const h = home[n], f = Math.pow(h.y / TOP, 1.3), a = n * 3, u = n * 2, ti = S.ti, k = Math.min(1, dt * 9); ti[u] += (S.to[u] - ti[u]) * k; ti[u + 1] += (S.to[u + 1] - ti[u + 1]) * k; const X = ti[u], Z = ti[u + 1], l = Math.hypot(X, Z);
    w.p[a] = h.x + ox * f + X * COM * 0.8; w.p[a + 2] = h.z + oz * f + Z * COM * 0.8; w.p[a + 1] = h.y + COM - l * 2.2; if (l > 0.001) { const s2 = Math.sin(l / 2) / l, ax = Z * s2, az = -X * s2, c2 = Math.cos(l / 2), ys = Math.sin(h.yaw / 2), yc = Math.cos(h.yaw / 2), b = n * 4; w.q[b] = ax * yc - az * ys; w.q[b + 1] = c2 * ys; w.q[b + 2] = az * yc + ax * ys; w.q[b + 3] = c2 * yc; w.rot(n); } }
  for (const [n, [t, how]] of S.due) if (S.time >= t) { S.due.delete(n); if (!S.seat[n]) continue; lose(n); if (how) { w.wake(n); w.smash(n, 60, rnd); } else { const h = home[n], a = n * 3; let x = 0, z = 0; for (const d of h.down) if (!S.seat[d]) { x += home[d].x - h.x; z += home[d].z - h.z; } const l = Math.hypot(x, z) || 1; w.wake(n); w.v[a] += x / l * 16; w.v[a + 2] += z / l * 16; w.w[a] += z / l * 1.6; w.w[a + 2] -= x / l * 1.6; } }
  if (S.loose) { w.step(dt); for (const n of w.crack) { lose(n); w.smash(n, 55 + 30 * rnd(), rnd); } report(w); let live = 0; for (let n = 0; n < COUNT; n++) live += w.st[n] === 1; for (let o = 0; o < w.sn; o++) live += w.ss[o] === 1; S.loose = live; }
  if (S.dirty) { S.dirty = 0; settle(); strain(); S.wob = Math.min(3.6, S.wob + 0.08); }
  if (S.run >= RULE.burst * SC * SC || S.up < RULE.left * COUNT / 204) collapse(S.last ?? S.hit);
}
function report(w) {
  for (const e of w.events) { S.broken++; S.emit('break', e); } w.events.length = 0;
  for (let i = 0; i < w.hits.length; i += 5) S.emit('hit', { v: w.hits[i], x: w.hits[i + 1], y: w.hits[i + 2], z: w.hits[i + 3], glass: w.hits[i + 4] >= 0 });
  for (let i = 0; i < w.taps.length; i += 3) S.emit('chip', { v: w.taps[i], x: w.taps[i + 1], z: w.taps[i + 2] });
  for (let i = 0; i < w.floorHits.length; i += 3) S.emit('floor', { v: w.floorHits[i], x: w.floorHits[i + 1], z: w.floorHits[i + 2] });
}
export function update(dt) {
  const w = S.world; S.time += dt; S.t += dt;
  if (S.phase === 'build') { S.build = S.t / 0.8; if (S.build >= 1.25) { S.phase = 'idle'; S.build = 9; } return; }
  if (S.phase === 'done') return; if (S.phase === 'idle') return stand(dt);
  // 垮：一上来就是正常速度，只在碎得最猛时放慢一小下，看得清碎片飞起来
  const want = S.t > PACE.slowFrom && S.t < PACE.slowTo ? PACE.slow : 1; w.calm = Math.max(0, Math.min(1, (S.t - 1.35) / 1.2)); S.slow += (want - S.slow) * Math.min(1, dt * 12); const h = dt * S.slow;
  S.sim = (S.sim || 0) + h; S.fallT += h; const ft = S.fallT;
  for (let n = 0; n < COUNT; n++) {
    if (w.st[n] !== 0) continue; const q = home[n]; let go = ft >= S.wakeAt[n];
    if (!go && q.down.length) { let bad = 0; for (const d of q.down) if (w.st[d] > 1 || w.st[d] === 1 && Math.hypot(w.p[d * 3] - home[d].x, w.p[d * 3 + 1] - COM - home[d].y, w.p[d * 3 + 2] - home[d].z) > 0.7) bad++; go = bad > 0; }
    if (go && !w.fell?.has(n)) { (w.fell || (w.fell = new Set())).add(n); w.wake(n); const o = n * 3, l = Math.hypot(q.x, q.z) || 1, base = q.k === 0, f = base ? 26 + 40 * rnd() : 9 + 16 * rnd(); if (base) { const k = 1.2 + 2.4 * rnd(); w.w[o] += q.z / l * k; w.w[o + 2] -= q.x / l * k; } w.v[o] += q.x / l * f + (rnd() - 0.5) * 12 + S.swayX * 5; w.v[o + 2] += q.z / l * f + (rnd() - 0.5) * 12 + 3; w.w[o] += (rnd() - 0.5) * 1.6; w.w[o + 2] += (rnd() - 0.5) * 1.6; if (S.near[n] && rnd() < 0.75) w.crackSoon = (w.crackSoon || []).concat([[n, ft + 0.02 + 0.07 * rnd()]]); else if (q.up.length && rnd() < (q.k ? 0.26 : 0.42) + S.heavy) w.crackSoon = (w.crackSoon || []).concat([[n, ft + 0.03 + 0.12 * rnd()]]); }
  }
  { const T2 = (w.table - 1) ** 2, o_ = w.over || (w.over = new Uint8Array(COUNT)); for (let n = 0; n < COUNT; n++) { const a = n * 3, x = w.p[a], z = w.p[a + 2]; if (w.st[n] !== 1 || o_[n] || x * x + z * z < T2) continue; o_[n] = 1; const l = Math.hypot(x, z), k = 4 + 6 * rnd(); w.w[a] += z / l * k; w.w[a + 2] -= x / l * k; w.w[a + 1] += (rnd() - 0.5) * 4; } }   // 滑出桌沿的杯子一头栽下去，不会直挺挺地掉
  if (w.crackSoon) w.crackSoon = w.crackSoon.filter(([n, t]) => ft < t || (w.smash(n, 40, rnd), false));
  w.step(h); let c = 0; for (const n of w.crack) { if (c++ > 9) break; w.smash(n, 55 + 40 * rnd(), rnd); }
  report(w);
  let live = 0; for (let n = 0; n < COUNT; n++) live += w.st[n] === 1; for (let o = 0; o < w.sn; o++) live += w.ss[o] === 1 ? 0.12 : 0; S.live = live; S.still = live < 2.5 ? S.still + dt : 0;
  if (S.t > 1.5 && (S.still > 0.45 || S.t > 7)) { S.phase = 'done'; S.t = 0; S.emit('done', { broken: S.broken }); }
}
// 屏幕上点的是哪一只：离手指最近、又在最前面的那只（碎了的不算）
export function pick(project, x, y) { let b = -1, bd = 1e9; const w = S.world; for (let n = 0; n < COUNT; n++) { if (w.st[n] > 1) continue; const a = n * 3, s = project(w.p[a], w.p[a + 1] + 9.5 - COM, w.p[a + 2]), d = Math.hypot(s.x - x, (s.y - y) * 0.8) + s.depth * 0.35; if (d < bd) { bd = d; b = n; } } return b; }
