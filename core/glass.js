// 一只香槟杯：外形、可裂开的碎片、碰撞用的距离表。画面和物理用的是同一只杯子，裂开那一帧才接得上。单位：厘米
export const H = 14, R = 4.75, FOOT = 3.4, BOWL = 9.1, COM = 8.6, SEG = 24;
export const bowlR = y => R * Math.pow(Math.max(0, Math.min(1, (y - BOWL) / (H - BOWL))), 0.36);
// 外轮廓（半径，高度），从杯底到杯口
export const PROFILE = [[0, 0.32], [FOOT * 0.62, 0.22], [FOOT, 0.05], [FOOT * 0.97, 0.2], [1.5, 0.52], [0.62, 1.15], [0.36, 2.6], [0.33, 5], [0.40, 7.8], [0.80, 8.95],
  ...[0.035, 0.12, 0.28, 0.52, 0.78, 1].map(u => [bowlR(BOWL + u * (H - BOWL)), BOWL + u * (H - BOWL)])];
const RINGS = PROFILE.length;
// 杯壁网格：位置、法线、uv(角度, 沿轮廓的比例)、实心程度（杯脚和杯座是实心玻璃，折光更重）、杯口
export function glassMesh(seg = SEG) {
  const pos = [], nor = [], mat = [], idx = [];
  for (let i = 0; i < RINGS; i++) {
    const [r, y] = PROFILE[i], a = PROFILE[Math.max(0, i - 1)], b = PROFILE[Math.min(RINGS - 1, i + 1)]; let nr = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    const solid = y < 8.6 ? 1 : y < 9.2 ? 0.6 : 0, rim = i === RINGS - 1 ? 1 : 0;
    for (let j = 0; j < seg; j++) { const t = j / seg * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); pos.push(r * c, y, r * s); nor.push(nr * c, ny, nr * s); mat.push(solid, rim); }
  }
  for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  return { pos, nor, mat, idx, seg };
}
// 裂开：杯身切成大小不一的弧片，杯座裂两半，杯脚连着一半杯座
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export function shatter(seed = 7) {
  const m = glassMesh(), rnd = rng(seed), seeds = [], n = m.idx.length / 3, own = new Int32Array(n);
  for (let k = 0; k < 7; k++) seeds.push([(k / 7 + (rnd() - 0.5) * 0.09) * Math.PI * 2, 9.7 + (k % 2 ? 3.0 : 1.0) + rnd() * 1.1]);
  for (let t = 0; t < n; t++) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = m.idx[t * 3 + k] * 3; x += m.pos[v] / 3; y += m.pos[v + 1] / 3; z += m.pos[v + 2] / 3; }
    const th = Math.atan2(z, x);
    if (y < 0.62) own[t] = Math.sin(th - 0.6) > 0.18 ? 1 : 0; else if (y < 9.2) own[t] = 0;
    else { let b = 1e9; const r = Math.hypot(x, z); seeds.forEach(([a, h], k) => { let d = Math.abs(th - a) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d; const q = Math.hypot(d * r, (y - h) * 1.1); if (q < b) { b = q; own[t] = 2 + k; } }); }
  }
  const pieces = []; const users = new Map();
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const v = m.idx[t * 3 + k]; if (!users.has(v)) users.set(v, new Set()); users.get(v).add(own[t]); }
  for (let p = 0; p < 9; p++) {
    const map = new Map(), pos = [], nor = [], mat = [], idx = []; let cx = 0, cy = 0, cz = 0, A = 0;
    for (let t = 0; t < n; t++) if (own[t] === p) {
      const q = [0, 1, 2].map(k => m.idx[t * 3 + k]), P = q.map(v => m.pos.slice(v * 3, v * 3 + 3));
      const u = [0, 1, 2].map(k => P[1][k] - P[0][k]), w = [0, 1, 2].map(k => P[2][k] - P[0][k]), ar = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
      if (ar < 1e-6) continue; A += ar; cx += ar * (P[0][0] + P[1][0] + P[2][0]) / 3; cy += ar * (P[0][1] + P[1][1] + P[2][1]) / 3; cz += ar * (P[0][2] + P[1][2] + P[2][2]) / 3;
      for (const v of q) { if (!map.has(v)) { map.set(v, pos.length / 3); pos.push(...m.pos.slice(v * 3, v * 3 + 3)); nor.push(...m.nor.slice(v * 3, v * 3 + 3)); mat.push(m.mat[v * 2], Math.max(m.mat[v * 2 + 1], users.get(v).size > 1 ? 1 : 0)); } idx.push(map.get(v)); }
    }
    cx /= A; cy /= A; cz /= A; let rad = 0; for (let i = 0; i < pos.length; i += 3) { pos[i] -= cx; pos[i + 1] -= cy; pos[i + 2] -= cz; rad = Math.max(rad, Math.hypot(pos[i], pos[i + 1], pos[i + 2])); }
    // 碰桌面用的几个最突出的点
    const pts = []; let far = null, fd = -1; const N = pos.length / 3, best = new Float64Array(N).fill(1e9);
    for (let i = 0; i < N; i++) { const d = Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); if (d > fd) { fd = d; far = i; } }
    for (let k = 0; k < Math.min(7, N); k++) { pts.push(pos[far * 3], pos[far * 3 + 1], pos[far * 3 + 2]); fd = -1; const s = far; for (let i = 0; i < N; i++) { best[i] = Math.min(best[i], Math.hypot(pos[i * 3] - pos[s * 3], pos[i * 3 + 1] - pos[s * 3 + 1], pos[i * 3 + 2] - pos[s * 3 + 2])); if (best[i] > fd) { fd = best[i]; far = i; } } }
    pieces.push({ pos, nor, mat, idx, c: [cx, cy, cz], rad, pts, area: A });
  }
  return pieces;
}
// 距离表：杯身当成实心，别的杯子不会卡进杯口里。返回 (半径, 高度) 处到杯子表面的距离，里面为负
export const G = 0.25, NR = 36, NY = 80, Y0 = -3;
export function sdfTable() {
  const T = new Float32Array(NR * NY), P = PROFILE.concat([[0, H]]);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NR; i++) {
    const r = i * G, y = Y0 + j * G; let d = 1e9, inside = false;
    for (let k = 0; k < P.length; k++) {
      const [ax, ay] = P[k], [bx, by] = P[(k + 1) % P.length], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; if (k < P.length - 1) { const u = Math.max(0, Math.min(1, ((r - ax) * dx + (y - ay) * dy) / L)); d = Math.min(d, Math.hypot(r - ax - u * dx, y - ay - u * dy)); }
      if ((ay > y) !== (by > y) && r < ax + (y - ay) / (by - ay) * (bx - ax)) inside = !inside;
    }
    T[j * NR + i] = inside ? -d : d;
  }
  return T;
}
