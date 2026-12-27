// 把物理里发生的事变成看得见的：酒洒出来、玻璃渣溅开、镜头一震
import { S, SC, COUNT } from './tower.js';
const r = () => Math.random() - 0.5, few = () => Math.min(1, 280 / COUNT);   // 塔越大，每只洒得越少，总量差不多
export function createFx(view, audio) {
  function pour(x, y, z, vx, vy, vz, n, sp, big_ = 1) { for (let i = 0; i < n; i++) { const q = Math.random(), big = q > 0.86; view.drop(x + r() * 4, y + r() * 3, z + r() * 4, vx * 0.8 + r() * sp, vy * 0.6 + r() * sp * 0.7 + sp * 0.22, vz * 0.8 + r() * sp, big_ > 1 ? 0.25 : 0, (big ? 0.42 + Math.random() * 0.34 : 0.10 + q * q * 0.30) * big_, 1.8); } }
  function dust(x, y, z, vx, vy, vz, n, sp, big = 1) { for (let i = 0; i < n; i++) view.drop(x + r() * 3, y + r() * 3, z + r() * 3, vx * 0.6 + r() * sp, vy * 0.4 + Math.random() * sp * 0.6, vz * 0.6 + r() * sp, 1, (0.20 + Math.random() * Math.random() * 0.55) * big, 1.1 + Math.random() * 1.6); }
  let shook = 0;
  return {
    on(k, e) {
      audio.on(k, e, S.slow);
      if (k === 'break') { const w = S.world, f = w.fill[e.i]; w.fill[e.i] = 0; if (f > 0.05) pour(e.x, e.y, e.z, e.vx, e.vy, e.vz, Math.ceil((5 + f * 11) * few()), 120); dust(e.x, e.y, e.z, e.vx, e.vy, e.vz, Math.ceil(8 * few()), 190); view.shake(0.055); }
      else if (k === 'hit') { if (e.v > 70 && Math.random() < 0.35) dust(e.x, e.y, e.z, 0, 0, 0, 2, 110); if (!e.glass && e.v > 120) view.shake(0.02); }
      else if (k === 'tap') { view.shake(0.10 + 0.16 * e.risk); dust(e.x, e.y + 3, e.z + 5, 0, 90, 260, 70, 420, 1.9); pour(e.x, e.y + 3, e.z + 5, 0, 130, 230, 80, 290, 1.3); }   // 手指底下那只：碎片和酒朝着人迸出来
      else if (k === 'collapse') view.shake(0.4); else if (k === 'build') view.clean();
    },
    update(dt) { // 杯子歪了，酒就泼出来
      const w = S.world; if (S.phase === 'idle' && S.wob > 1.3 && Math.random() < dt * 9 * S.wob) { const n = Math.random() * COUNT | 0, a = n * 3; if (S.seat[n] && w.fill[n] > 0.5) { w.fill[n] -= 0.03; pour(w.p[a] + S.swayX * 4, w.p[a + 1] + 4, w.p[a + 2] + 3, S.slosh * 30, 10, 10, 2, 26); } }   // 晃得厉害，酒从杯口荡出来几滴
      if (S.phase === 'idle' && S.risk > 0.7 && Math.random() < dt * 60 * (S.risk - 0.7)) { const n = COUNT - 1 - (Math.random() ** 2 * COUNT * 0.4 | 0), a = n * 3; if (S.seat[n] && w.fill[n] > 0.4) { w.fill[n] -= 0.02; pour(w.p[a] + S.way[0] * 4.6, w.p[a + 1] + 5, w.p[a + 2] + 3, S.way[0] * 26, 4, 16, 2, 14); } }   // 歪得厉害，上面几层的酒顺着杯沿往下滴
      if (S.phase !== 'fall' && !S.loose) return; for (let n = 0; n < COUNT; n++) { if (w.st[n] !== 1 || w.fill[n] < 0.04) continue; const k = n * 9, a = n * 3, up = w.m[k + 4]; if (up > 0.80) continue; const f = Math.min(w.fill[n], dt * (0.9 - up) * 5.5); w.fill[n] -= f; w.pour = (w.pour || 0) + f * 13; while (w.pour > 1) { w.pour -= 1; pour(w.p[a] + w.m[k + 1] * 5, w.p[a + 1] + up * 5, w.p[a + 2] + w.m[k + 7] * 5, w.v[a] + w.m[k + 1] * 40, w.v[a + 1], w.v[a + 2] + w.m[k + 7] * 40, 1, 50); } }
    },
  };
}
