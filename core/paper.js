// 桌上的牌子和赔偿账单：字都画在离屏画布上再贴到纸面。字体是包内裁好的思源宋体、思源黑体
import { CanvasTexture, LinearFilter, NoColorSpace } from 'three'; import { yuan } from './show.js';
let serif = 'serif', sans = 'sans-serif'; const redo = [];
const make = (w, h, k = 1) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); const t = new CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; t.colorSpace = NoColorSpace; t.flipY = false; return { g, t, w, h }; };
const F = (g, px, s) => { g.font = `${px}px ${s ? serif : sans}`; };
function put(g, t, x, y, px, col, al = 'center', s = false, max = 1e4) { F(g, px, s); const w = g.measureText(t).width; if (w > max) F(g, px * max / w, s); g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y); }
function box(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export const BW = 512, BH = 768;
export function createPaper() {
  const sign = make(448, 280), bill = make(BW, BH, 0.8125), stamp = make(256, 160); let key = '', cur = null;
  function plate() { const { g, w, h } = sign, k = g.createLinearGradient(0, 0, w, h); for (const [a, c] of [[0, '#c99a4e'], [0.3, '#f3dc9c'], [0.55, '#a8772f'], [0.8, '#e9c97f'], [1, '#8f6226']]) k.addColorStop(a, c); g.fillStyle = k; g.fillRect(0, 0, w, h); box(g, 13, 13, w - 26, h - 26, 12); g.fillStyle = '#faf4e7'; g.fill(); box(g, 22, 22, w - 44, h - 44, 7); g.strokeStyle = '#b0843a'; g.lineWidth = 2; g.stroke(); }
  const api = {
    sign: sign.t, bill: bill.t, stamp: stamp.t,
    // 没碰之前写告示，碰了以后变成计价牌
    title(t, price) { const k = 't' + t + price + serif; if (k === key) return; key = k; cur = () => api.title(t, price); plate(); const g = sign.g; put(g, t, 224, 112, 88, '#431c16', 'center', true, 384); put(g, `碎一只 ${yuan(price)}`, 224, 205, 44, '#a3271c', 'center', false, 380); sign.t.needsUpdate = true; },
    count(n, sum) { const k = 'c' + n + '_' + sum + serif; if (k === key) return; key = k; cur = () => api.count(n, sum); plate(); const g = sign.g; put(g, `已碎 ${n} 只`, 224, 76, 46, '#5b3a2a', 'center', false, 380); put(g, yuan(sum), 224, 172, 104, '#b3231a', 'center', true, 368); sign.t.needsUpdate = true; },
    write(b, next) {
      const g = bill.g, ink = '#2c211d', dash = y => { g.strokeStyle = '#8b7c70'; g.lineWidth = 2; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(36, y); g.lineTo(BW - 36, y); g.stroke(); g.setLineDash([]); };
      g.fillStyle = '#fff'; g.fillRect(0, 0, BW, BH); put(g, '赔偿清单', 256, 70, 66, ink, 'center', true); put(g, b.party, 256, 126, 27, '#6d5a4e'); dash(156);
      b.rows.forEach(([a, q, v], i) => { const y = 192 + i * 44; put(g, a, 38, y, 29, ink, 'left'); put(g, q, 262, y, 27, '#6d5a4e', 'center'); put(g, typeof v === 'string' ? v : yuan(v), BW - 38, y, 29, ink, 'right'); }); dash(446);
      put(g, '合计', 38, 500, 40, ink, 'left'); put(g, yuan(b.sum), BW - 38, 498, 64, '#b3231a', 'right', true, 330); dash(546); put(g, b.note, 38, 588, 38, ink, 'left', false, 272); put(g, b.range, 38, 636, 25, '#6d5a4e', 'left', false, 272); put(g, next, 256, 712, 32, '#a3271c', 'center', false, 440); bill.t.needsUpdate = true;
    },
    seal(b) { const s = stamp.g; s.fillStyle = '#fff'; s.fillRect(0, 0, 256, 160); box(s, 9, 9, 238, 142, 16); s.strokeStyle = '#000'; s.lineWidth = 9; s.stroke(); put(s, b.pay[0], 128, 52, 50, '#000', 'center', true, 212); put(s, b.pay[1], 128, 110, 58, '#000', 'center', true, 212); stamp.t.needsUpdate = true;
    },
    dispose() { for (const x of [sign, bill, stamp]) x.t.dispose(); },
  };
  redo.push(() => { key = ''; cur?.(); }); return api;
}
export async function loadFonts() {
  const one = async (path, name) => { let f = dy.loadFont?.(path); if (!f && typeof FontFace === 'function' && document.fonts) { const face = await new FontFace(name, 'url(' + path + ')').load(); document.fonts.add(face); f = face.family; } return f ? JSON.stringify(f) : ''; };
  const [a, b] = await Promise.all([one('fonts/Tower-Serif.ttf', 'TowerSerif'), one('fonts/Tower-Sans.ttf', 'TowerSans')].map(p => p.catch(e => { console.warn('[字体] 没加载出来', e); return ''; }))); serif = a || serif; sans = b || sans; for (const f of redo) f();
}
