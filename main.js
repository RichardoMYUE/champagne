/// <reference path="./.dy/dy.d.ts" />
// 入口：画布、安全区、生命周期、场景切换、首屏就绪、自适应清晰度。玩法在 core/。
import { createView } from './core/view.js'; import { createStage } from './core/stage.js'; import { audio } from './core/audio.js'; import { loadFonts } from './core/paper.js'; import { P, record, restore } from './core/show.js'; import { createCloudProgress } from './cloud-progress.js'; import { resolveSafeRegions } from './safe-layout.js'; import { createScene as createFeed } from './scenes/feed.js';
const ready = dy.deferFeedReady(), canvas = document.getElementById('game'), view = createView(canvas), stage = createStage(view);
if (typeof dy.setPreferredFramesPerSecond === 'function') dy.setPreferredFramesPerSecond(60);
const made = { feed: createFeed(stage) }; let wanted = 'feed', active = made.feed, paused = true, last = 0, frameId = null, sent = false, detailAsked = false, dprCap = 1.5, slow = 0, seen = 0, lw = 0, lh = 0, ld = 0;
let snap = null; const cloud = createCloudProgress(record, restore); P.onSave = () => cloud.changed(); loadFonts();
function layout() { const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight), d = Math.min(window.devicePixelRatio || 1, dprCap); const { safe, avoids } = resolveSafeRegions({ left: 0, top: 0, right: w, bottom: h }, snap, wanted), free = { ...safe }; for (const a of avoids) if (a.left > w * 0.6 && a.bottom > h * 0.25 && a.top < h * 0.72) free.right = Math.min(free.right, a.left); view.safe(free);   // 账单要躲开右边头像、点赞那一列
 if (w === lw && h === lh && d === ld) return; lw = w; lh = h; ld = d; view.size(w, h, d); }
function loadDetail() { if (detailAsked) return; detailAsked = true; import('./scenes/detail.js').then(m => { made.detail = m.createScene(stage); if (wanted === 'detail') active = made.detail; }).catch(e => { detailAsked = false; console.warn('[场景] 详情没加载出来', e); }); }
function show(name) { wanted = name; active.cancel(); layout(); if (made[name]) active = made[name]; else loadDetail(); } // 详情还没到之前先用同一座塔顶着，不会黑屏
for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) canvas.addEventListener(type, e => { if (paused) return; if (type === 'pointerdown') audio.unlock(); const r = canvas.getBoundingClientRect(); active.onPointer(type, (e.clientX - r.left) / r.width * lw, (e.clientY - r.top) / r.height * lh, e); });
function scheduleFrame() { if (!paused && frameId === null) frameId = requestAnimationFrame(frame); }
function frame(now) {
  frameId = null; if (paused) return; const raw = (now - last) / 1000; last = now; active.update(Math.min(0.034, Math.max(0.001, raw)));
  if (!sent && view.ready) { sent = true; ready(); setTimeout(() => { audio.load(); loadDetail(); cloud.start(); }, 200); }
  if (sent && ++seen > 60 && raw < 0.2) { slow = slow * 0.96 + (raw > 0.030 ? 0.04 : 0); if (slow > 0.6 && dprCap > 1) { dprCap = Math.max(1, dprCap - 0.25); slow = 0; seen = 0; layout(); } }   // 一直卡才降清晰度，只降不升
  scheduleFrame();
}
const sub = dy.watchSafeArea(s => { snap = s; layout(); }); window.addEventListener('resize', layout); layout();
dy.onLifecycleChange(s => { paused = !s.visible; if ((s.scene ?? 'feed') !== wanted) show(s.scene ?? 'feed'); if (paused) { active.cancel(); audio.pause(); if (frameId !== null) cancelAnimationFrame(frameId); frameId = null; return; } audio.resume(); last = performance.now(); layout(); scheduleFrame(); });
canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { lw = 0; layout(); scheduleFrame(); });
window.addEventListener('pagehide', e => { if (e && e.persisted) return; paused = true; sub?.unsubscribe?.(); view.dispose(); });
