// 倒塌的物理：每只杯子是一个会转会滚的刚体，互相碰、互相压；撞狠了就裂成碎片，碎片继续落、弹、晃到停。
import { H, R, FOOT, COM, G, NR, NY, Y0, sdfTable, shatter } from './glass.js';
export const PIECES = shatter(); export const NP = PIECES.length;
const SDF = sdfTable(), GRAV = 981, RIM = 7, FT = 6, NPT = RIM + FT + 1;
const PT = new Float64Array(NPT * 3); // 用来碰别人的点：杯口一圈、杯座一圈、杯肚底
for (let i = 0; i < RIM; i++) { const a = i / RIM * 6.28319; PT.set([R * Math.cos(a), H - COM, R * Math.sin(a)], i * 3); }
for (let i = 0; i < FT; i++) { const a = (i + 0.5) / FT * 6.28319; PT.set([FOOT * Math.cos(a), 0.05 - COM, FOOT * Math.sin(a)], (RIM + i) * 3); }
PT.set([0, 9.4 - COM, 0], (NPT - 1) * 3);
const LISTS = [[...Array(NPT + 1).keys()], ...[0, 1].map(o => [NPT, ...[...Array(NPT).keys()].filter(i => i % 2 === o)])];
const IA = 1 / 7.5, IT = 1 / 22; // 每单位质量的转动惯量倒数：绕杯轴、横向
const len2 = (x, y) => Math.sqrt(x * x + y * y), len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);   // 比 Math.hypot 快好几倍
let gx = 0, gy = 0; // 距离表的梯度（径向、轴向）
function sdf(r, y) {
  let i = r / G, j = (y - Y0) / G; if (i >= NR - 1.01 || j < 0 || j >= NY - 1.01) return 9; const a = i | 0, b = j | 0; i -= a; j -= b; const k = b * NR + a, p = SDF[k], q = SDF[k + 1], s = SDF[k + NR], t = SDF[k + NR + 1];
  gx = ((q - p) * (1 - j) + (t - s) * j) / G; gy = ((s - p) * (1 - i) + (t - q) * i) / G; return (p * (1 - i) + q * i) * (1 - j) + (s * (1 - i) + t * i) * j;
}
const MAXC = 12000, GX = 28, GY = 20, cellOf = (x, y, z) => { const a = Math.floor(x / 16) + 14, b = Math.floor(y / 16) + 7, c = Math.floor(z / 16) + 14; return a < 0 || b < 0 || c < 0 || a >= GX || b >= GY || c >= GX ? -1 : (a * GY + b) * GX + c; };
export class World {
  constructor(max, size = 1) {   // size：桌子比 8 层那张大多少
    this.max = max; this.size = size; this.cell = 4 * size; this.n = 0; const f = k => new Float64Array(max * k);
    this.p = f(3); this.q = f(4); this.v = f(3); this.w = f(3); this.m = f(9); this.st = new Uint8Array(max); this.tough = f(1); this.quiet = f(1); this.load = f(1); this.born = f(1);
    this.table = 61 * size; this.pile = new Float32Array(32 * 32); this.floor = -74 * size; this.events = []; this.time = 0; this.calm = 0; this.wakeJ = 9; this.rough = 0; this.thin = 0;
    // 碎片
    const sm = max * NP; this.sn = 0; this.sp = new Float64Array(sm * 3); this.sq = new Float64Array(sm * 4); this.sv = new Float64Array(sm * 3); this.sw = new Float64Array(sm * 3); this.sk = new Uint8Array(sm); this.ss = new Uint8Array(sm); this.sc = new Float64Array(sm); this.sh = new Float64Array(sm); this.sl = new Uint8Array(sm);
    // 接触
    this.ca = new Int32Array(MAXC); this.cb = new Int32Array(MAXC); this.cn = new Float64Array(MAXC * 3); this.ra = new Float64Array(MAXC * 3); this.rb = new Float64Array(MAXC * 3); this.cd = new Float64Array(MAXC); this.cj = new Float64Array(MAXC); this.cm = new Float64Array(MAXC); this.ct = new Float64Array(MAXC * 2); this.cv = new Float64Array(MAXC); this.nc = 0;
    // 谁挨着谁：空间切成 16 厘米的格子，每格一串，用两条整数数组串起来，不产生垃圾
    this.head = new Int32Array(GX * GY * GX).fill(-1); this.next = new Int32Array(max); this.used = new Int32Array(max); this.nu = 0;
  }
  add(x, y, z, yaw, rnd) { const i = this.n++; this.p.set([x, y + COM, z], i * 3); this.q.set([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], i * 4); this.v.fill(0, i * 3, i * 3 + 3); this.w.fill(0, i * 3, i * 3 + 3); this.st[i] = 0; this.tough[i] = 72 + 120 * rnd * rnd; this.quiet[i] = 0; this.load[i] = 0; this.rot(i); return i; }
  rot(i) { const q = this.q, m = this.m, a = i * 4, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], k = i * 9; m[k] = 1 - 2 * (y * y + z * z); m[k + 1] = 2 * (x * y - z * w); m[k + 2] = 2 * (x * z + y * w); m[k + 3] = 2 * (x * y + z * w); m[k + 4] = 1 - 2 * (x * x + z * z); m[k + 5] = 2 * (y * z - x * w); m[k + 6] = 2 * (x * z - y * w); m[k + 7] = 2 * (y * z + x * w); m[k + 8] = 1 - 2 * (x * x + y * y); }
  wake(i) { if (this.st[i] === 0) { this.st[i] = 1; this.quiet[i] = 0; this.born[i] = this.time; } }
  // 转动惯量倒数乘向量：杯子绕自己的轴好转，横着翻难一点
  iw(i, x, y, z, o) { const m = this.m, k = i * 9, ux = m[k + 1], uy = m[k + 4], uz = m[k + 7], d = (x * ux + y * uy + z * uz) * (IA - IT); o[0] = x * IT + ux * d; o[1] = y * IT + uy * d; o[2] = z * IT + uz * d; }
  touch(a, b, px, py, pz, nx, ny, nz, d) {
    if (this.nc >= MAXC) return; const c = this.nc++, p = this.p, k = c * 3; this.ca[c] = a; this.cb[c] = b; this.cn[k] = nx; this.cn[k + 1] = ny; this.cn[k + 2] = nz; this.cd[c] = d; this.cj[c] = 0; this.ct[c * 2] = this.ct[c * 2 + 1] = 0;
    this.ra[k] = px - p[a * 3]; this.ra[k + 1] = py - p[a * 3 + 1]; this.ra[k + 2] = pz - p[a * 3 + 2]; if (b >= 0) { this.rb[k] = px - p[b * 3]; this.rb[k + 1] = py - p[b * 3 + 1]; this.rb[k + 2] = pz - p[b * 3 + 2]; }
    let vn = this.rel(c, nx, ny, nz); this.cv[c] = vn; this.cm[c] = 1 / (this.inv(a, k, this.ra, nx, ny, nz) + (b >= 0 && this.st[b] === 1 ? this.inv(b, k, this.rb, nx, ny, nz) : 0));
  }
  inv(i, k, r, nx, ny, nz) { const x = r[k], y = r[k + 1], z = r[k + 2], cx = y * nz - z * ny, cy = z * nx - x * nz, cz = x * ny - y * nx, m = this.m, u = i * 9, d = cx * m[u + 1] + cy * m[u + 4] + cz * m[u + 7]; return 1 + (cx * cx + cy * cy + cz * cz) * IT + d * d * (IA - IT); }
  rel(c, nx, ny, nz) {
    const a = this.ca[c] * 3, b = this.cb[c], k = c * 3, v = this.v, w = this.w, x = this.ra[k], y = this.ra[k + 1], z = this.ra[k + 2]; let r = (v[a] + w[a + 1] * z - w[a + 2] * y) * nx + (v[a + 1] + w[a + 2] * x - w[a] * z) * ny + (v[a + 2] + w[a] * y - w[a + 1] * x) * nz;
    if (b >= 0 && this.st[b] === 1) { const e = b * 3, X = this.rb[k], Y = this.rb[k + 1], Z = this.rb[k + 2]; r -= (v[e] + w[e + 1] * Z - w[e + 2] * Y) * nx + (v[e + 1] + w[e + 2] * X - w[e] * Z) * ny + (v[e + 2] + w[e] * Y - w[e + 1] * X) * nz; } return r;
  }
  push(c, nx, ny, nz, j) {
    const a = this.ca[c], b = this.cb[c], k = c * 3, v = this.v, w = this.w, o = this.tmp || (this.tmp = [0, 0, 0]); let x = this.ra[k], y = this.ra[k + 1], z = this.ra[k + 2], i = a * 3; v[i] += nx * j; v[i + 1] += ny * j; v[i + 2] += nz * j; this.iw(a, (y * nz - z * ny) * j, (z * nx - x * nz) * j, (x * ny - y * nx) * j, o); w[i] += o[0]; w[i + 1] += o[1]; w[i + 2] += o[2];
    if (b >= 0 && this.st[b] === 1) { x = this.rb[k]; y = this.rb[k + 1]; z = this.rb[k + 2]; i = b * 3; v[i] -= nx * j; v[i + 1] -= ny * j; v[i + 2] -= nz * j; this.iw(b, (y * nz - z * ny) * j, (z * nx - x * nz) * j, (x * ny - y * nx) * j, o); w[i] -= o[0]; w[i + 1] -= o[1]; w[i + 2] -= o[2]; }
  }
  // a 的点去碰 b 的杯身
  probe(a, b) {
    const p = this.p, m = this.m, A = a * 9, B = b * 9, a3 = a * 3, b3 = b * 3, dx = p[a3] - p[b3], dy = p[a3 + 1] - p[b3 + 1], dz = p[a3 + 2] - p[b3 + 2]; let cnt = 0;
    // 先粗看一眼：a 整只都够不着 b 就不用逐点查了
    { const ax = m[A + 1], ay = m[A + 4], az = m[A + 7], bx = m[B + 1], by = m[B + 4], bz = m[B + 7], al = dx * bx + dy * by + dz * bz, rx = dx - al * bx, ry = dy - al * by, rz = dz - al * bz, q = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1, c = -(ax * rx + ay * ry + az * rz) / q, s = Math.sqrt(Math.max(0, 1 - c * c)); if (q - Math.max(5.4 * c + 4.75 * s, 3.4 * s - 8.55 * c, 0.8 * c) > 5.4) return;
      const e = ax * bx + ay * by + az * bz, f = Math.sqrt(Math.max(0, 1 - e * e)); if (al - Math.max(4.75 * f - 5.4 * e, 8.55 * e + 3.4 * f) > 6.05 || al + Math.max(5.4 * e + 4.75 * f, 3.4 * f - 8.55 * e) < -9.25) return; }
    // 杯口圆上离对方最近的那一点，单独算，免得两只杯口从缝里穿过去
    const lx = -(m[A] * dx + m[A + 3] * dy + m[A + 6] * dz), lz = -(m[A + 2] * dx + m[A + 5] * dy + m[A + 8] * dz), ll = len2(lx, lz) || 1;
    const L = this.rough ? LISTS[1 + (this.tick & 1)] : LISTS[0], most = this.rough ? 2 : 5;   // 算得粗的时候：先查杯口最近那点，其余的隔一个查一个
    for (let e = 0; e < L.length; e++) { const i = L[e];
      let X, Y, Z; if (i === NPT) { X = lx / ll * R; Y = H - COM - 0.2; Z = lz / ll * R; } else { X = PT[i * 3]; Y = PT[i * 3 + 1]; Z = PT[i * 3 + 2]; }
      const wx = m[A] * X + m[A + 1] * Y + m[A + 2] * Z, wy = m[A + 3] * X + m[A + 4] * Y + m[A + 5] * Z, wz = m[A + 6] * X + m[A + 7] * Y + m[A + 8] * Z, ex = wx + dx, ey = wy + dy, ez = wz + dz;
      const u = m[B] * ex + m[B + 3] * ey + m[B + 6] * ez, t = m[B + 1] * ex + m[B + 4] * ey + m[B + 7] * ez + COM; if (t < -0.6 || t > H + 0.6) continue; const s = m[B + 2] * ex + m[B + 5] * ey + m[B + 8] * ez, r = Math.sqrt(u * u + s * s); if (r > R + 0.6) continue;
      const d = sdf(r, t); if (d > 0.06) continue; const g = len2(gx, gy) || 1, nr = gx / g / (r || 1), nu = u * nr, nt = gy / g, ns = s * nr;
      this.touch(a, b, wx + p[a3], wy + p[a3 + 1], wz + p[a3 + 2], m[B] * nu + m[B + 1] * nt + m[B + 2] * ns, m[B + 3] * nu + m[B + 4] * nt + m[B + 5] * ns, m[B + 6] * nu + m[B + 7] * nt + m[B + 8] * ns, d); if (++cnt > most) break;
    }
  }
  collide() {
    this.nc = 0; const { p, st, n, head, next, used, m } = this, C = 16; for (let i = 0; i < this.nu; i++) head[used[i]] = -1; this.nu = 0;
    for (let i = 0; i < n; i++) if (st[i] < 2) { const k = cellOf(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); if (k < 0) continue; if (head[k] < 0) used[this.nu++] = k; next[i] = head[k]; head[k] = i; }
    for (let i = 0; i < n; i++) {
      if (st[i] !== 1) continue; const i3 = i * 3, x = p[i3], y = p[i3 + 1], z = p[i3 + 2], X = Math.floor(x / C), Y = Math.floor(y / C), Z = Math.floor(z / C);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const g = cellOf((X + a) * C, (Y + b) * C, (Z + c) * C); if (g < 0) continue; for (let j = head[g]; j >= 0; j = next[j]) { if (j === i || st[j] === 1 && j < i) continue; const dx = p[j * 3] - x, dy = p[j * 3 + 1] - y, dz = p[j * 3 + 2] - z; if (dx * dx + dy * dy + dz * dz > 236) continue; this.probe(i, j); this.probe2(j, i); } }
      // 桌面和地面
      const on = x * x + z * z < this.table * this.table && y > -4, lv = on ? 0 : this.floor; if (y - 9.4 > lv) continue; const k = i * 9;
      for (let q = 0; q < NPT - 1; q++) { const PX = PT[q * 3], PY = PT[q * 3 + 1], PZ = PT[q * 3 + 2], wy = m[k + 3] * PX + m[k + 4] * PY + m[k + 5] * PZ, d = y + wy - lv; if (d > 0.05) continue; const wx = m[k] * PX + m[k + 1] * PY + m[k + 2] * PZ, wz = m[k + 6] * PX + m[k + 7] * PY + m[k + 8] * PZ; if (on && (x + wx) * (x + wx) + (z + wz) * (z + wz) > this.table * this.table) continue; this.touch(i, -1, x + wx, lv, z + wz, 0, 1, 0, d); }
    }
  }
  probe2(a, b) { if (this.st[a] === 1) return this.probe(a, b); // 对方还没动：把它的点当成固定点，反过来记在动的那只身上
    const n0 = this.nc; this.st[a] = 1; this.probe(a, b); this.st[a] = 0;
    for (let c = n0; c < this.nc; c++) { const k = c * 3; this.ca[c] = b; this.cb[c] = a; for (let i = 0; i < 3; i++) { this.cn[k + i] *= -1; const t = this.ra[k + i]; this.ra[k + i] = this.rb[k + i]; this.rb[k + i] = t; } const nx = this.cn[k], ny = this.cn[k + 1], nz = this.cn[k + 2]; this.cv[c] = this.rel(c, nx, ny, nz); this.cm[c] = 1 / this.inv(b, k, this.ra, nx, ny, nz); }
  }
  solve(dt, it) {
    const { cn, cj, ct, cm, cd, cv, ca, cb } = this;
    for (let t = 0; t < it; t++) for (let c = 0; c < this.nc; c++) {
      const k = c * 3, nx = cn[k], ny = cn[k + 1], nz = cn[k + 2], bias = cd[c] > 0 ? cd[c] / dt : Math.max(-60, (cd[c] + 0.05) * 0.18 / dt), e = cv[c] < -40 ? -cv[c] * (cb[c] < 0 ? 0.22 : 0.3) : 0;
      let j = -(this.rel(c, nx, ny, nz) + bias - e) * cm[c]; const o = cj[c]; cj[c] = Math.max(0, o + j); j = cj[c] - o; if (j) this.push(c, nx, ny, nz, j);
      // 摩擦：湿玻璃很滑，桌布涩一点
      const mu = (cb[c] < 0 ? 0.42 : 0.16) * cj[c]; if (mu <= 0) continue; let tx, ty, tz; if (Math.abs(ny) > 0.7) { tx = 1 - nx * nx; ty = -nx * ny; tz = -nx * nz; } else { tx = -ny * nx; ty = 1 - ny * ny; tz = -ny * nz; } const l = len3(tx, ty, tz); tx /= l; ty /= l; tz /= l;
      for (let u = 0; u < (this.rough ? 1 : 2); u++) { const f = -this.rel(c, tx, ty, tz) * cm[c] * 0.8, g = ct[c * 2 + u], h = Math.max(-mu, Math.min(mu, g + f)); ct[c * 2 + u] = h; if (h !== g) this.push(c, tx, ty, tz, h - g); const a = ny * tz - nz * ty, b = nz * tx - nx * tz, d = nx * ty - ny * tx; tx = a; ty = b; tz = d; }
    }
    // 撞得够狠就裂；没动的杯子被撞到就醒
    for (let c = 0; c < this.nc; c++) {
      const a = ca[c], b = cb[c], hit = -cv[c], J = cj[c]; if (J <= 0) continue; if (b >= 0 && this.st[b] === 0 && J > this.wakeJ) this.wake(b);
      if (hit > 24) { const k = c * 3, x = this.p[a * 3] + this.ra[k], y = this.p[a * 3 + 1] + this.ra[k + 1], z = this.p[a * 3 + 2] + this.ra[k + 2]; this.hits.push(hit, x, y, z, b); }
      if (hit > this.tough[a] * (b < 0 ? 0.92 : 1)) this.crack.add(a); if (b >= 0 && hit > this.tough[b] * 1.1) this.crack.add(b);
      this.load[a] += J; if (b >= 0) this.load[b] += J;
    }
  }
  integrate(dt) {
    const { p, q, v, w, st, n } = this;
    for (let i = 0; i < n; i++) {
      if (st[i] !== 1) continue; const a = i * 3, b = i * 4, s = len3(w[a], w[a + 1], w[a + 2]); if (s > 40) { const f = 40 / s; w[a] *= f; w[a + 1] *= f; w[a + 2] *= f; }
      p[a] += v[a] * dt; p[a + 1] += v[a + 1] * dt; p[a + 2] += v[a + 2] * dt; spin(q, b, w[a], w[a + 1], w[a + 2], dt); this.rot(i);
      const V2 = v[a] * v[a] + v[a + 1] * v[a + 1] + v[a + 2] * v[a + 2], W2 = w[a] * w[a] + w[a + 1] * w[a + 1] + w[a + 2] * w[a + 2], ez = this.calm; if (ez > 0 && V2 < 1600) { const f = 1 - 2.2 * ez * dt; v[a] *= f; v[a + 2] *= f; w[a] *= f; w[a + 1] *= f; w[a + 2] *= f; }
      if (V2 < 9 + 500 * ez && W2 < 0.12 + 5 * ez) { this.quiet[i] += dt; const f = 1 - 3 * dt; v[a] *= f; v[a + 2] *= f; w[a] *= f; w[a + 1] *= f; w[a + 2] *= f; if (this.quiet[i] > 0.5 - 0.3 * ez) { st[i] = 0; v[a] = v[a + 1] = v[a + 2] = w[a] = w[a + 1] = w[a + 2] = 0; } } else this.quiet[i] = 0;
    }
  }
  // 裂开：碎片从原位接着原来的速度飞出去
  smash(i, power = 60, rnd = Math.random) {
    if (this.st[i] > 1) return; const { p, m, v, w } = this, a = i * 3, k = i * 9; this.st[i] = 2; const x = p[a], y = p[a + 1], z = p[a + 2];
    for (let s = 0; s < NP; s++) {
      if (this.thin && s > 1 && rnd() < this.thin) continue; const P = PIECES[s], cx = P.c[0], cy = P.c[1] - COM, cz = P.c[2], rx = m[k] * cx + m[k + 1] * cy + m[k + 2] * cz, ry = m[k + 3] * cx + m[k + 4] * cy + m[k + 5] * cz, rz = m[k + 6] * cx + m[k + 7] * cy + m[k + 8] * cz, o = this.sn++, l = len3(rx, ry, rz) || 1, f = power * (0.4 + 1.1 * rnd()); this.sk[o] = s; this.ss[o] = 1; this.sc[o] = 0; this.sh[o] = 0.04 + 0.4 * rnd(); this.sl[o] = 0;
      this.sp.set([x + rx, y + ry, z + rz], o * 3); for (let t = 0; t < 4; t++) this.sq[o * 4 + t] = this.q[i * 4 + t];
      this.sv.set([v[a] + w[a + 1] * rz - w[a + 2] * ry + rx / l * f + (rnd() - 0.5) * 34, v[a + 1] + w[a + 2] * rx - w[a] * rz + ry / l * f * 0.6 + rnd() * 30, v[a + 2] + w[a] * ry - w[a + 1] * rx + rz / l * f + (rnd() - 0.5) * 34], o * 3);
      this.sw.set([w[a] + (rnd() - 0.5) * 22, w[a + 1] + (rnd() - 0.5) * 22, w[a + 2] + (rnd() - 0.5) * 22], o * 3);
    }
    this.events.push({ k: 'break', x, y, z, i, vx: v[a], vy: v[a + 1], vz: v[a + 2], up: m[k + 4] });
  }
  shards(dt) {
    const { sp, sq, sv, sw, ss, sk, sc, sh, sn, head, next, p, m, st } = this, T2 = this.table * this.table, C = 16;
    for (let o = 0; o < sn; o++) {
      if (ss[o] !== 1) continue; const a = o * 3, b = o * 4, P = PIECES[sk[o]]; sv[a + 1] -= GRAV * dt; let x = sp[a] += sv[a] * dt, y = sp[a + 1] += sv[a + 1] * dt, z = sp[a + 2] += sv[a + 2] * dt; spin(sq, b, sw[a], sw[a + 1], sw[a + 2], dt);
      // 碰到还立着的杯子就弹开，不会从杯子里穿过去
      if (y > 1 && (o + this.tick & 1)) { const g = cellOf(x, y, z); if (g >= 0) for (let j = head[g]; j >= 0; j = next[j]) { if (st[j] > 1) continue; const dx = x - p[j * 3], dy = y - p[j * 3 + 1], dz = z - p[j * 3 + 2]; if (dx * dx + dy * dy + dz * dz > 64) continue; const B = j * 9, u = m[B] * dx + m[B + 3] * dy + m[B + 6] * dz, t = m[B + 1] * dx + m[B + 4] * dy + m[B + 7] * dz + COM, s = m[B + 2] * dx + m[B + 5] * dy + m[B + 8] * dz, r = len2(u, s), d = sdf(r, t) - 0.5; if (d > 0) continue; const e = len2(gx, gy) || 1, nr = gx / e / (r || 1), nt = gy / e, nx = m[B] * u * nr + m[B + 1] * nt + m[B + 2] * s * nr, ny = m[B + 3] * u * nr + m[B + 4] * nt + m[B + 5] * s * nr, nz = m[B + 6] * u * nr + m[B + 7] * nt + m[B + 8] * s * nr, vn = sv[a] * nx + sv[a + 1] * ny + sv[a + 2] * nz; if (vn < 0) { const f = vn * 1.35; sv[a] -= nx * f; sv[a + 1] -= ny * f; sv[a + 2] -= nz * f; if (vn < -90) this.hits.push(-vn * 0.5, x, y, z, j); } sp[a] -= nx * d * 0.5; sp[a + 1] -= ny * d * 0.5; sp[a + 2] -= nz * d * 0.5; break; } }
      x = sp[a]; y = sp[a + 1]; z = sp[a + 2]; const on = x * x + z * z < T2 && y > -3; let hp = 0, pi = 0; if (on) { pi = Math.min(31, Math.max(0, z / this.cell + 16 | 0)) * 32 + Math.min(31, Math.max(0, x / this.cell + 16 | 0)); hp = this.pile[pi]; } const lv = on ? this.sl[o] ? Math.min(sh[o], hp + 0.4) : hp + sh[o] : this.floor; if (y - P.rad > lv) continue;
      if (!on && y < this.floor + 2) { ss[o] = 2; this.floorHits.push(-sv[a + 1], x, z); continue; } if (!on) continue;
      const qx = sq[b], qy = sq[b + 1], qz = sq[b + 2], qw = sq[b + 3], I = 2.4 / (P.rad * P.rad); let low = 0, hit = 0, cnt = 0;
      for (let i = 0; i < P.pts.length; i += 3) {
        const X = P.pts[i], Y = P.pts[i + 1], Z = P.pts[i + 2], tx = 2 * (qy * Z - qz * Y), ty = 2 * (qz * X - qx * Z), tz = 2 * (qx * Y - qy * X), rx = X + qw * tx + qy * tz - qz * ty, ry = Y + qw * ty + qz * tx - qx * tz, rz = Z + qw * tz + qx * ty - qy * tx, d = y + ry - lv; if (d > 0) continue; cnt++; low = Math.min(low, d);
        const vx = sv[a] + sw[a + 1] * rz - sw[a + 2] * ry, vy = sv[a + 1] + sw[a + 2] * rx - sw[a] * rz, vz = sv[a + 2] + sw[a] * ry - sw[a + 1] * rx; if (vy >= 0) continue; hit = Math.max(hit, -vy); const jn = -vy * (vy < -45 ? 1.32 : 1) / (1 + (rx * rx + rz * rz) * I), mu = 0.4 * jn, vt = len2(vx, vz) || 1, jt = Math.min(mu, vt / (1 + (ry * ry) * I + rx * rx * I * 0.5)), fx = -vx / vt * jt, fz = -vz / vt * jt;
        sv[a] += fx; sv[a + 1] += jn; sv[a + 2] += fz; sw[a] += (ry * fz - rz * jn) * I; sw[a + 1] += (rz * fx - rx * fz) * I; sw[a + 2] += (rx * jn - ry * fx) * I;
      }
      if (cnt && !this.sl[o]) { this.sl[o] = 1; sh[o] = lv; const u = P.area * 0.0135 / (this.size * this.size) / (1 - this.thin * 0.8), L = this.pile; L[pi] = Math.min(8, hp + u); for (const j of [pi - 1, pi + 1, pi - 32, pi + 32]) if (j >= 0 && j < 1024) L[j] = Math.min(8, L[j] + u * 0.4); }
      if (low < 0) { sp[a + 1] -= low * 0.6; const ez = this.calm; if (hp > 0.8 && ez < 0.5) { const c = pi % 32, r = pi >> 5, P0 = this.pile; sv[a] += Math.max(-1, Math.min(1, (P0[r * 32 + Math.max(0, c - 1)] - P0[r * 32 + Math.min(31, c + 1)]) * 0.22)) * 900 * dt; sv[a + 2] += Math.max(-1, Math.min(1, (P0[Math.max(0, r - 1) * 32 + c] - P0[Math.min(31, r + 1) * 32 + c]) * 0.22)) * 900 * dt; } const f = 1 - Math.min(0.5, (5 + 16 * ez) * dt); sw[a] *= f; sw[a + 1] *= f; sw[a + 2] *= f; sv[a] *= 1 - (2.5 + 12 * ez) * dt; sv[a + 2] *= 1 - (2.5 + 12 * ez) * dt; }
      if (hit > 60) this.taps.push(hit, x, z); if (cnt && len3(sv[a], sv[a + 1], sv[a + 2]) < 24 + 30 * this.calm && len3(sw[a], sw[a + 1], sw[a + 2]) < 1.8 + 6 * this.calm) { if ((sc[o] += dt) > 0.16) { ss[o] = 3; } } else sc[o] = 0;
    }
  }
  step(dt, sub = 3, it = 4) {
    this.hits = []; this.taps = []; this.floorHits = []; this.crack = this.crack || new Set(); this.crack.clear(); this.load.fill(0); this.tick = (this.tick | 0) + 1; let any = 0; for (let i = 0; i < this.n; i++) any += this.st[i] === 1; this.rough = any > (this.rough ? 60 : 90) ? 1 : 0; if (this.rough) { sub = 2; it = 3; } const h = dt / sub;   // 同时在滚的太多，就算粗一点，免得顿；少下来再算细
    if (any) for (let s = 0; s < sub; s++) { for (let i = 0; i < this.n; i++) if (this.st[i] === 1) this.v[i * 3 + 1] -= GRAV * h; this.collide(); this.solve(h, it); this.integrate(h); this.time += h; } else this.time += dt;
    this.shards(dt); for (let i = 0; i < this.n; i++) if (this.st[i] === 1 && this.p[i * 3 + 1] < this.floor + 6) { this.st[i] = 3; this.floorHits.push(400, this.p[i * 3], this.p[i * 3 + 2]); }
  }
}
function spin(q, b, x, y, z, dt) { const h = dt * 0.5, X = q[b], Y = q[b + 1], Z = q[b + 2], W = q[b + 3]; let a = X + h * (x * W + y * Z - z * Y), c = Y + h * (y * W + z * X - x * Z), d = Z + h * (z * W + x * Y - y * X), e = W - h * (x * X + y * Y + z * Z); const l = 1 / Math.sqrt(a * a + c * c + d * d + e * e); q[b] = a * l; q[b + 1] = c * l; q[b + 2] = d * l; q[b + 3] = e * l; }
