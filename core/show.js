// 五场宴席：塔一座比一座高，牌子上的话越来越没底气，账越记越离谱。没有输赢，塌了就换下一场
export const LEVELS = [
  { n: 8, party: '婚宴', price: 188, sign: '请勿触摸', extra: ['绿裙女士喊哑嗓子', 1280], pay: ['份子钱', '全没了'], like: '够买一辆代步车' },
  { n: 9, party: '开业酒会', price: 288, sign: '真的别碰', extra: ['燕尾服先生下巴脱臼', 1680], pay: ['开业', '即歇业'], like: '够开半年奶茶店' },
  { n: 10, party: '公司年会', price: 388, sign: '又是你？', extra: ['全场手机拍到没电', 6666], pay: ['年终奖', '抵了'], like: '够装修一套房' },
  { n: 11, party: '满月酒', price: 588, sign: '求你别碰', extra: ['眼镜先生当场酒醒', 9999], pay: ['孩子', '长大还'], like: '够环游世界两圈' },
  { n: 12, party: '百年庆典', price: 888, sign: '爱碰就碰', extra: ['水晶吊灯受惊', 188888], pay: ['整间酒店', '归你了'], like: '' },
];
export const P = { i: 0, round: 0, least: [0, 0, 0, 0, 0], most: [0, 0, 0, 0, 0], total: 0, towers: 0, seen: [0, 0, 0, 0, 0], onSave() {} };
export const now = () => LEVELS[P.i], pink = () => P.round % 2;   // 走完五场，换一塔粉红香槟再来
export const yuan = v => '¥' + String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',');
export function advance() { P.i++; if (P.i >= LEVELS.length) { P.i = 0; P.round++; } return now(); }
export const invite = () => P.i === LEVELS.length - 1 ? (pink() ? '点一下，换回金香槟' : '点一下，换粉红香槟') : `点一下，摞 ${LEVELS[P.i + 1].n} 层的`;
// 结账：碎了几只、几下弄塌的、几位宾客在场、还剩几只没碎
export function settle(lost, taps, guests, left = 0) {
  const L = now(), litre = Math.round(lost * 1.5) / 10, rows = [['香槟杯', '×' + lost, lost * L.price], ['香槟', litre + ' 升', Math.round(litre * L.price * 2.5)], ['桌布干洗', '×1', 680], [L.extra[0], '', L.extra[1]], ['宾客压惊', '×' + guests, guests * 200], ['手欠费', '×' + taps, '下不为例']];
  const sum = rows.reduce((a, r) => a + (+r[2] || 0), 0), a = P.least[P.i], b = P.most[P.i], low = a && taps < a, high = a && taps > b; P.least[P.i] = a ? Math.min(a, taps) : taps; P.most[P.i] = Math.max(b, taps); P.total += sum; P.towers++; P.onSave();
  const note = low ? `手更欠了，${taps} 下就塌` : high ? `这回温柔，撑了 ${taps} 下` : taps < 3 ? `${taps} 下，全没了` : left > 0 && left < 4 ? `奇迹，还剩 ${left} 只没碎` : `你只碰了 ${taps} 下`;
  const old = P.seen[P.i]++;
  return { rows, sum, note, range: a && P.least[P.i] < P.most[P.i] ? `这座最少 ${P.least[P.i]} 下，最多 ${P.most[P.i]} 下` : L.like && !old ? L.like : `累计赔了 ${yuan(P.total)}`, pay: L.pay, party: `${L.party} · ${L.n} 层香槟塔`, fresh: low || high };
}
export function restore(r) {
  const ok = v => Array.isArray(v) && v.length === 5 && v.every(x => Number.isSafeInteger(x) && x >= 0 && x < 1000); if (!r || !ok(r.least) || !ok(r.most) || !Number.isSafeInteger(r.total) || r.total < 0) throw new Error('存档不对');
  for (let i = 0; i < 5; i++) { P.least[i] = P.least[i] && r.least[i] ? Math.min(P.least[i], r.least[i]) : P.least[i] || r.least[i]; P.most[i] = Math.max(P.most[i], r.most[i]); } P.total += r.total; P.towers += r.towers | 0;   // 旧账加上读到存档之前这几座的新账；每次打开只会读回一次
}
export const record = () => ({ least: P.least, most: P.most, total: P.total, towers: P.towers });
