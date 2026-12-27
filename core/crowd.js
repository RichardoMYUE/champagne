// 围观的宾客：谁站哪、什么时候什么反应。只管动作，画在 view.js
import { S, SC } from './tower.js';
export const MAXG = 20, CHAT = 0, LOOK = 1, GASP = 2, FILM = 3, SHOCK = 4, CLAP = 5, WHO = 8, POSES = 7;
export const LED = [[-5.6, 88.4], [-14.4, 102.6], [-5.6, 85.4], [-5.6, 97.4], [10.6, 97.6], [-5.6, 81.4], [-5.6, 84.4], [-14.4, 100.6]];   // 举手机时，镜头灯在贴图里的位置
export const G = []; const r = Math.random; let T = 0, first = true;
const KEYS = ['f0l', 'f0r', 'b0l', 'b0r', 'bm', 'b1l', 'b1r', 'f1l', 'f1r', 'b2l', 'b2r', 'f2l', 'f2r'], CASTING = [0, 1, 3, 6, 4, 7, 5, 2, 4, 1, 0, 6, 7];   // 谁站哪：男女、衣服颜色错开
// 站位：前排两边各几位，后排补在缝里；塔越高桌子越大，人往后退，两边再挤进来几位
export function seat() {
  const z1 = 61 * SC + 26, z2 = 61 * SC + 78, hw = z => (366 * SC + z) * 0.158, want = []; let i = 0;
  for (let x = 21 * SC + 24, c = 0; x < hw(z2) + 22; x += 41, c++) want.push(['b' + c + 'l', -x, z2, 0.5], ['b' + c + 'r', x + 6, z2, 0.5]); want.push(['bm', -6, z2 + 6, 0.5]);
  for (let x = 25 * SC + 14, c = 0; x < hw(z1) + 14; x += 43, c++) want.push(['f' + c + 'l', -x, z1, 0.8], ['f' + c + 'r', x, z1, 0.8]);
  for (const [key, x, z, dim] of want) { const m = x < 0 ? -1 : 1; let g = G.find(q => q.key === key); if (!g) { const at = KEYS.indexOf(key), who = at < 0 ? i : CASTING[at]; g = { key, who: who % WHO, x: first ? 0 : x + m * 70, z: -z, jx: (r() - 0.5) * 5, jz: (r() - 0.5) * 8, mir: r() < 0.5 ? -1 : 1, dim, side: m, a: CHAT, b: CHAT, f: 1, sp: 6, q: [], hop: 0, hv: 0, lean: 0, lv: 0, ph: r() * 6.28, flash: 0, clap: 0, nerve: r(), rest: 1 + r() * 5 }; if (first) g.x = x + g.jx; G.push(g); } g.tx = x + g.jx; g.tz = -z + g.jz; if (first) g.z = g.tz; i++; }
  first = false; G.sort((a, b) => a.tz - b.tz); return G.length;
}
const go = (g, pose, wait = 0, sp = 7) => { g.q = [[T + wait, pose, sp]]; };
export const on = {
  tap(e) { const k = e.risk; for (const g of G) { const d = 0.05 + 0.28 * r() * (1.2 - k); g.hv += (3 + 9 * k) * (0.5 + r()) * (g.dim > 0.5 ? 1 : 0.7); g.lv -= g.side * (6 + 16 * k) * r(); g.clap = 0;
    const u = g.nerve * 0.55 + r() * 0.45; go(g, S.taps === 1 ? (u > 0.86 ? GASP : LOOK) : k > 0.55 ? (u < 0.52 ? FILM : GASP) : k > 0.28 ? (u < 0.28 ? FILM : u < 0.66 ? GASP : LOOK) : u > 0.72 ? GASP : LOOK, d, 7 + 6 * k); } },
  slip() { for (const g of G) if (r() < 0.6) { g.hv += 4 * r(); g.lv += g.side * 8 * r(); } },
  collapse() { for (const g of G) { const film = g.b === FILM && r() < 0.42; go(g, film ? FILM : SHOCK, 0.02 + 0.16 * r(), 13); g.hv += 10 + 10 * r(); g.lv += g.side * (22 + 26 * r()); if (film) g.burst = T + 0.1 + r() * 0.5; } },
  bill() { for (const g of G) { if (g.nerve < 0.78) { g.q = [[T + 0.05 + g.nerve * 0.8, CLAP, 9]]; g.clap = T + 3.4 + r() * 1.4; } else go(g, g.nerve > 0.9 ? GASP : FILM, 0.2 + r() * 0.5); } },
  snap() { const L = G.filter(g => g.b === FILM && g.f > 0.8), g = L[r() * L.length | 0] || G[r() * G.length | 0]; if (g.b !== FILM) go(g, FILM, 0, 24); g.burst = T + 0.001; },   // 塌的时候还在点：就近一位宾客拍一张
  build() { for (const g of G) { g.clap = 0; go(g, CHAT, 0.1 + r() * 0.6, 5); } },
};
export function update(dt) {
  T += dt; for (const g of G) {
    while (g.q.length && T >= g.q[0][0]) { const [, p, sp] = g.q.shift(); if (p !== g.b || g.clap && p === CLAP) { g.a = g.f > 0.5 ? g.b : g.a; g.b = p; g.f = 0; g.sp = sp; } }
    if (g.f < 1) g.f = Math.min(1, g.f + dt * g.sp);
    if (g.b === CLAP && g.f >= 1) { if (T > g.clap) go(g, LOOK, 0, 5); }                                       // 鼓掌：手开合，每人快慢不一样
    if (g.b === CHAT && g.f >= 1 && (g.rest -= dt) < 0) { g.rest = 2.5 + r() * 5; go(g, LOOK, 0, 4); g.q.push([T + 0.9 + r(), CHAT, 4]); }     // 没事时偶尔瞄一眼塔
    g.hv += (-g.hop * 190 - g.hv * 13) * dt; g.hop += g.hv * dt; g.lv += (-g.lean * 70 - g.lv * 9) * dt; g.lean += g.lv * dt; g.flash *= Math.exp(-dt * 11); const mv = Math.min(1, dt * 2.6); g.x += (g.tx - g.x) * mv; g.z += (g.tz - g.z) * mv;
    if (g.b === FILM && g.f > 0.8 && (r() < dt * (S.phase === 'fall' ? 3.2 : 0.5 * S.risk) || g.burst && T > g.burst)) { g.flash = 1; g.burst = 0; flashes++; }
  }
}
export let flashes = 0;   // 一共闪过几次，声音那边照着响快门
export const clapping = g => g.b === CLAP && g.f >= 1 ? Math.pow(0.5 + 0.5 * Math.sin(T * (24 + 5 * g.nerve) + g.ph), 0.7) : -1; export const clock = () => T;
