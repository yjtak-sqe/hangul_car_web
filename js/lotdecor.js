// 장소 테마 주차장 꾸미기 (위에서 내려다본 그림)
//  - groundDetail: 광장 바닥 얼룩·웅덩이·발자국 (도로보다 먼저 그림)
//  - roadDetail:   도로 위 흙·눈·물 자국 (차선보다 먼저)
//  - planDecor:    놓을 물건 고르기 (도로와 겹치지 않게)
//  - drawDecor:    물건 그리기
import { tod } from './places.js';
import { GROUND_DETAIL6, roadDetail6, SETS6, DRAW6 } from './themes6.js';

const TAU = Math.PI * 2;

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function blob(g, x, y, rx, ry, rot, fill) {
  g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill();
}
function shadow(g, x, y, rx, ry, a = 0.25) { blob(g, x + 4, y + 5, rx, ry, 0, `rgba(0,0,0,${a})`); }
function rot(g, x, y, a, fn) { g.save(); g.translate(x, y); g.rotate(a); fn(); g.restore(); }

// ═══════════════ 바닥 ═══════════════
export function groundDetail(place, g, { ix, iy, iw, ih, R, ti }) {
  if (GROUND_DETAIL6[place]) { GROUND_DETAIL6[place](g, { ix, iy, iw, ih, R, ti }); return; }
  const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
  if (place === 'build') {
    // 얼룩덜룩한 흙: 진한 흙·밝은 모래 얼룩
    for (let k = 0; k < 70; k++) {
      const r = 18 + R() * 60;
      const dark = R() < 0.55;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, dark ? 'rgba(90,55,20,0.28)' : 'rgba(235,200,140,0.25)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      rot(g, rx(), ry(), R() * TAU, () => { g.scale(1, 0.55 + R() * 0.45); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
    }
    // 자갈 깔린 구역
    for (let k = 0; k < 4; k++) {
      const cx = rx(), cy = ry(), w = 60 + R() * 70;
      for (let i = 0; i < 70; i++) {
        const a = R() * TAU, d = Math.sqrt(R()) * w * 0.6;
        g.fillStyle = ['#9a948c', '#7d7770', '#b5aea4'][i % 3];
        g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, 2.6, 2, R() * 3, 0, TAU); g.fill();
      }
    }
    // 흙탕물 웅덩이
    for (let k = 0; k < 5; k++) {
      const x = rx(), y = ry(), w = 22 + R() * 30;
      blob(g, x, y, w, w * 0.6, R() * 3, tod('#7a6548', ti));
      blob(g, x - w * 0.2, y - w * 0.15, w * 0.5, w * 0.2, -0.3, 'rgba(255,255,255,0.18)');
    }
    // 바퀴 자국 (굵은 무한궤도)
    g.strokeStyle = 'rgba(60,35,10,0.22)'; g.lineWidth = 10; g.setLineDash([6, 5]);
    for (let k = 0; k < 4; k++) {
      const y0 = ry(), y1 = ry();
      [0, 22].forEach(o => { g.beginPath(); g.moveTo(ix, y0 + o); g.bezierCurveTo(ix + iw * 0.35, y0 + o + 80, ix + iw * 0.65, y1 + o - 80, ix + iw, y1 + o); g.stroke(); });
    }
    g.setLineDash([]);
  } else if (place === 'fire') {
    // 콘크리트 얼룩 + 물 자국
    for (let k = 0; k < 45; k++) {
      const r = 14 + R() * 46;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, R() < 0.6 ? 'rgba(60,60,70,0.14)' : 'rgba(255,255,255,0.2)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      rot(g, rx(), ry(), R() * TAU, () => { g.scale(1, 0.5 + R() * 0.5); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
    }
    for (let k = 0; k < 6; k++) {
      const x = rx(), y = ry(), w = 18 + R() * 26;
      blob(g, x, y, w, w * 0.55, R() * 3, tod('#9fb4c8', ti));
      blob(g, x - w * 0.25, y - w * 0.12, w * 0.45, w * 0.14, -0.3, 'rgba(255,255,255,0.5)');
    }
    // 노란 빗금 정차 금지 구역
    for (let k = 0; k < 3; k++) {
      const x = rx(), y = ry(), w = 90 + R() * 60, h = 46 + R() * 30;
      g.save(); g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.clip();
      g.strokeStyle = tod('#ffd21f', ti); g.lineWidth = 7;
      for (let t = -h; t < w + h; t += 18) { g.beginPath(); g.moveTo(x - w / 2 + t, y - h / 2); g.lineTo(x - w / 2 + t - h, y + h / 2); g.stroke(); }
      g.restore();
      g.strokeStyle = tod('#ffd21f', ti); g.lineWidth = 3; g.strokeRect(x - w / 2, y - h / 2, w, h);
    }
    // 바닥 글씨 119
    for (let k = 0; k < 2; k++) {
      rot(g, rx(), ry(), (R() - 0.5) * 0.6, () => {
        g.font = 'bold 54px "Jua", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = 'rgba(220,40,30,0.35)'; g.fillText('119', 0, 0);
      });
    }
  } else if (place === 'snow') {
    // 눈 언덕 그림자(푸른 기운)와 반짝이
    for (let k = 0; k < 55; k++) {
      const r = 20 + R() * 60;
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, R() < 0.5 ? 'rgba(120,150,200,0.16)' : 'rgba(255,255,255,0.6)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      rot(g, rx(), ry(), R() * TAU, () => { g.scale(1, 0.45 + R() * 0.4); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
    }
    // 얼음 연못
    for (let k = 0; k < 2; k++) {
      const x = rx(), y = ry(), w = 50 + R() * 40;
      blob(g, x, y, w + 6, w * 0.62 + 6, 0, tod('#ffffff', ti));
      const gr = g.createLinearGradient(x - w, y - w, x + w, y + w);
      gr.addColorStop(0, tod('#cdeeff', ti)); gr.addColorStop(1, tod('#8cc8ee', ti));
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w, w * 0.62, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - w * 0.5 + i * 12, y - w * 0.2); g.lineTo(x - w * 0.2 + i * 12, y - w * 0.4); g.stroke(); }
    }
    // 발자국 길 / 썰매 자국
    for (let k = 0; k < 4; k++) {
      let x = rx(), y = ry(); const a = R() * TAU;
      for (let i = 0; i < 16; i++) {
        const side = i % 2 ? 1 : -1;
        rot(g, x - Math.sin(a) * side * 5, y + Math.cos(a) * side * 5, a, () => blob(g, 0, 0, 4.5, 2.6, 0, 'rgba(110,140,190,0.35)'));
        x += Math.cos(a) * 12; y += Math.sin(a) * 12;
      }
    }
    g.strokeStyle = 'rgba(110,140,190,0.3)'; g.lineWidth = 3;
    for (let k = 0; k < 2; k++) {
      const y0 = ry(), y1 = ry();
      [0, 12].forEach(o => { g.beginPath(); g.moveTo(ix, y0 + o); g.bezierCurveTo(ix + iw * 0.4, y0 + o - 60, ix + iw * 0.6, y1 + o + 60, ix + iw, y1 + o); g.stroke(); });
    }
    for (let k = 0; k < 220; k++) { g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(rx(), ry(), 1.8, 1.8); }
  }
}

// ═══════════════ 도로 위 ═══════════════
export function roadDetail(place, g, roads, roadW, R, ti) {
  for (const r of roads) {
    const p = r.pts;
    for (let i = 0; i < p.length; i += 3) {
      const [x, y] = p[i];
      const [x2, y2] = p[Math.min(p.length - 1, i + 1)];
      const a = Math.atan2(y2 - y, x2 - x), nx = -Math.sin(a), ny = Math.cos(a);
      if (SETS6[place]) roadDetail6(place, g, x, y, a, nx, ny, roadW, R, ti);
      else if (place === 'build') {
        if (R() < 0.18) { const o = (R() - 0.5) * roadW * 0.7; blob(g, x + nx * o, y + ny * o, 6 + R() * 12, 4 + R() * 6, a, 'rgba(150,100,50,0.45)'); }
        if (R() < 0.04) rot(g, x, y, a, () => { g.fillStyle = 'rgba(25,25,30,0.55)'; g.fillRect(-14, -roadW * 0.3, 28, roadW * 0.6); });  // 땜질 자국
      } else if (place === 'snow') {
        [1, -1].forEach(sd => {
          if (R() < 0.55) { const o = sd * (roadW / 2 - 3 - R() * 6); blob(g, x + nx * o, y + ny * o, 6 + R() * 9, 4 + R() * 5, a, tod('#ffffff', ti)); }
        });
        if (R() < 0.12) { const o = (R() - 0.5) * roadW * 0.5; blob(g, x + nx * o, y + ny * o, 7 + R() * 9, 3 + R() * 4, a, 'rgba(220,235,255,0.55)'); }
      } else if (place === 'fire') {
        if (R() < 0.06) { const o = (R() - 0.5) * roadW * 0.5; const w = 10 + R() * 14;
          blob(g, x + nx * o, y + ny * o, w, w * 0.5, a, 'rgba(150,185,215,0.5)');
          blob(g, x + nx * o - 3, y + ny * o - 2, w * 0.5, w * 0.14, a, 'rgba(255,255,255,0.45)'); }
      }
    }
  }
}

// ═══════════════ 물건 고르기 ═══════════════
const SETS = {
  ...SETS6,
  build: {
    big: [['pit', 3], ['bricks', 3], ['pipes', 3], ['lumber', 3], ['sand', 3], ['beams', 2], ['bags', 2], ['toilet', 1], ['mixerdrum', 1]],
    small: [['cone', 5], ['barrel', 3], ['rocks', 2], ['wheelbarrow', 2], ['brick1', 2]],
  },
  fire: {
    big: [['hosereel', 3], ['ladder', 3], ['tank', 2], ['tree', 2], ['toolbox', 2], ['tires', 2]],
    small: [['hydrant', 4], ['extinguisher', 3], ['helmet', 3], ['cone', 3]],
  },
  snow: {
    big: [['pine', 4], ['snowman', 3], ['igloo', 2], ['xmas', 2], ['snowpile', 3], ['sled', 2]],
    small: [['snowballs', 4], ['shovel', 2], ['smallpine', 3], ['snowman', 2]],
  },
};
function pick(list, R) {
  const tot = list.reduce((s, [, w]) => s + w, 0);
  let t = R() * tot;
  for (const [k, w] of list) { if ((t -= w) <= 0) return k; }
  return list[0][0];
}

export function planDecor(place, { free, decor, R, ix, iy, iw, ih, slots, roadW, distToRoads }) {
  const set = SETS[place];
  // 1) 큰 물건 먼저
  for (let k = 0; k < 700 && decor.length < 18; k++) {
    const r = 22 + R() * 14;
    const x = ix + R() * iw, y = iy + R() * ih;
    if (free(x, y, r)) decor.push({ x, y, r, kind: pick(set.big, R), rot: R() * TAU });
  }
  // 2) 작은 물건으로 빈자리 채우기
  for (let k = 0; k < 900 && decor.length < 46; k++) {
    const r = 9 + R() * 6;
    const x = ix + R() * iw, y = iy + R() * ih;
    if (free(x, y, r)) decor.push({ x, y, r, kind: pick(set.small, R), rot: R() * TAU });
  }
  // 3) 도로 옆에 줄지어 (공사장 고깔·소방서 소화전·눈 마을 눈더미)
  const edgeKind = set.edge || (place === 'build' ? 'cone' : place === 'fire' ? 'post' : 'snowpile');
  const edge = [];
  slots.forEach((s, i) => {
    if (i % 2) return;
    const a = s.angle * Math.PI / 180;
    [-1, 1].forEach(side => {
      if (R() < 0.35) return;
      const nx = Math.cos(a) * side, ny = Math.sin(a) * side;
      const r = edgeKind === 'snowpile' ? 10 : 8;
      const x = s.x + nx * (roadW / 2 + r + 6), y = s.y + ny * (roadW / 2 + r + 6);
      if (x < ix + 6 || x > ix + iw - 6 || y < iy + 6 || y > iy + ih - 6) return;
      if (distToRoads(x, y) < roadW / 2 + r + 2) return;
      if (decor.some(d => Math.hypot(d.x - x, d.y - y) < d.r + r + 2)) return;
      const it = { x, y, r, kind: edgeKind, rot: a, side, road: s.road, s: s.s };
      decor.push(it); edge.push(it);
    });
  });
  return edge;
}

// ═══════════════ 그리기 ═══════════════
export function drawDecor(place, g, decor, edge, R) {
  // 공사장: 같은 쪽에 놓인 고깔끼리 안전 띠로 잇기
  if (place === 'build') {
    const groups = {};
    edge.forEach(e => { const k = `${e.road}:${e.side}`; (groups[k] = groups[k] || []).push(e); });
    Object.values(groups).forEach(list => {
      list.sort((a, b) => a.s - b.s);
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        if (Math.hypot(a.x - b.x, a.y - b.y) > 120) continue;
        g.lineWidth = 3.5; g.strokeStyle = '#ffd21f'; g.setLineDash([]);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        g.strokeStyle = '#222'; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        g.setLineDash([]);
      }
    });
  }
  decor.forEach(d => {
    const f = DRAW6[d.kind] || DRAW[d.kind];
    if (f) f(g, d.x, d.y, d.r, d.rot, R);
  });
}

// 물건 그림들 (x,y 중심, r 크기, a 회전)
const DRAW = {
  // ── 공사장
  pit(g, x, y, r) {
    blob(g, x, y, r * 1.15, r * 0.95, 0, '#b07c44');
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; blob(g, x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 0.85, r * 0.28, r * 0.2, a, '#9a6a36'); }
    const gr = g.createRadialGradient(x, y, 0, x, y, r * 0.8);
    gr.addColorStop(0, '#1d140c'); gr.addColorStop(1, '#5a3c1f');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 0.8, r * 0.62, 0, 0, TAU); g.fill();
    // 사다리
    g.strokeStyle = '#d8d8d8'; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(x + r * 0.2, y - r * 0.7); g.lineTo(x + r * 0.2, y + r * 0.1); g.moveTo(x + r * 0.42, y - r * 0.7); g.lineTo(x + r * 0.42, y + r * 0.1); g.stroke();
    for (let t = -0.6; t < 0.1; t += 0.16) { g.beginPath(); g.moveTo(x + r * 0.2, y + r * t); g.lineTo(x + r * 0.42, y + r * t); g.stroke(); }
  },
  bricks(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r, r * 0.8);
      g.fillStyle = '#c9a26b'; g.fillRect(-r, -r * 0.8, r * 2, r * 1.6);
      const bw = r * 0.48, bh = r * 0.36;
      for (let yy = -r * 0.72; yy < r * 0.7; yy += bh + 2) for (let xx = -r * 0.92; xx < r * 0.9; xx += bw + 2) {
        g.fillStyle = (Math.floor(xx * 7 + yy * 3) % 3) ? '#b8442f' : '#a33a28'; g.fillRect(xx, yy, bw, bh);
        g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(xx, yy, bw, 2);
      }
    });
  },
  brick1(g, x, y, r, a) { rot(g, x, y, a, () => { g.fillStyle = '#b8442f'; g.fillRect(-r * 0.7, -r * 0.35, r * 1.4, r * 0.7); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-r * 0.7, -r * 0.35, r * 1.4, 2); }); },
  pipes(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.7);
      for (let i = 0; i < 4; i++) {
        const yy = -r * 0.6 + i * r * 0.38;
        const gr = g.createLinearGradient(0, yy - r * 0.17, 0, yy + r * 0.17);
        gr.addColorStop(0, '#d9dde3'); gr.addColorStop(0.5, '#9aa3ad'); gr.addColorStop(1, '#5d6670');
        g.fillStyle = gr; g.fillRect(-r * 1.25, yy - r * 0.17, r * 2.5, r * 0.34);
        g.fillStyle = '#3a4048'; g.beginPath(); g.ellipse(r * 1.25, yy, r * 0.06, r * 0.15, 0, 0, TAU); g.fill();
      }
    });
  },
  lumber(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.7);
      for (let i = 0; i < 5; i++) {
        const yy = -r * 0.65 + i * r * 0.28;
        g.fillStyle = i % 2 ? '#d9a95f' : '#e6bb73'; g.fillRect(-r * 1.2, yy, r * 2.4, r * 0.24);
        g.strokeStyle = 'rgba(120,70,20,0.35)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(-r * 1.1, yy + r * 0.12); g.lineTo(r * 1.1, yy + r * 0.12); g.stroke();
      }
      g.fillStyle = '#6b4a2b'; g.fillRect(-r * 0.7, -r * 0.75, r * 0.12, r * 1.5); g.fillRect(r * 0.6, -r * 0.75, r * 0.12, r * 1.5);
    });
  },
  sand(g, x, y, r) {
    shadow(g, x, y, r * 1.1, r);
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r * 1.1);
    gr.addColorStop(0, '#f3dc9c'); gr.addColorStop(1, '#c79f55');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r * 1.1, r, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(150,110,50,0.35)'; g.lineWidth = 1.2;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.ellipse(x + r * 0.05 * i, y + r * 0.05 * i, r * 1.1 * (1 - i * 0.22), r * (1 - i * 0.22), 0, 0, TAU); g.stroke(); }
    // 꽂힌 삽
    g.strokeStyle = '#7a4a24'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + r * 0.1, y - r * 0.1); g.lineTo(x + r * 0.75, y - r * 0.75); g.stroke();
    g.fillStyle = '#6d7680'; g.beginPath(); g.ellipse(x + r * 0.05, y - r * 0.05, r * 0.16, r * 0.12, 0.8, 0, TAU); g.fill();
  },
  beams(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.25, r * 0.6);
      for (let i = 0; i < 3; i++) {
        const yy = -r * 0.5 + i * r * 0.42;
        g.fillStyle = '#7d8794'; g.fillRect(-r * 1.3, yy - r * 0.15, r * 2.6, r * 0.3);
        g.fillStyle = '#5b6470'; g.fillRect(-r * 1.3, yy - r * 0.04, r * 2.6, r * 0.08);
        g.fillStyle = 'rgba(190,90,40,0.35)'; g.fillRect(r * 0.4, yy - r * 0.15, r * 0.3, r * 0.3);
      }
    });
  },
  bags(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r, r * 0.85);
      g.fillStyle = '#b08752'; g.fillRect(-r, -r * 0.85, r * 2, r * 1.7);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
        rr(g, -r * 0.92 + i * r * 0.95, -r * 0.78 + j * r * 0.53, r * 0.88, r * 0.48, 6);
        g.fillStyle = '#eee8dc'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 1; g.stroke();
        g.fillStyle = '#2f7dd1'; g.fillRect(-r * 0.92 + i * r * 0.95 + r * 0.3, -r * 0.78 + j * r * 0.53 + r * 0.16, r * 0.28, r * 0.14);
      }
    });
  },
  toilet(g, x, y, r) {
    shadow(g, x, y, r * 0.75, r * 0.75);
    rr(g, x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, 6); g.fillStyle = '#2f7dd1'; g.fill();
    g.fillStyle = '#5aa0ea'; g.beginPath(); g.arc(x, y, r * 0.45, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(x - r * 0.15, y - r * 0.15, r * 0.3, r * 0.3);
  },
  mixerdrum(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.1, r * 0.7);
      const gr = g.createLinearGradient(0, -r * 0.6, 0, r * 0.6);
      gr.addColorStop(0, '#ffcf4d'); gr.addColorStop(0.5, '#f2a500'); gr.addColorStop(1, '#b37600');
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, r * 1.05, r * 0.6, 0, 0, TAU); g.fill();
      g.strokeStyle = '#a34b00'; g.lineWidth = 3;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * r * 0.3 - r * 0.15, -r * 0.55); g.lineTo(i * r * 0.3 + r * 0.15, r * 0.55); g.stroke(); }
    });
  },
  cone(g, x, y, r) {
    blob(g, x + 3, y + 4, r, r, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#2b2b2b'; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(x, y, r * 0.85, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(x, y, r * 0.55, 0, TAU); g.stroke();
    g.fillStyle = '#ff9a4a'; g.beginPath(); g.arc(x, y, r * 0.28, 0, TAU); g.fill();
  },
  barrel(g, x, y, r) {
    blob(g, x + 3, y + 4, r, r, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.25; g.beginPath(); g.arc(x, y, r * 0.66, 0, TAU); g.stroke();
    g.fillStyle = '#c75a10'; g.beginPath(); g.arc(x, y, r * 0.3, 0, TAU); g.fill();
  },
  rocks(g, x, y, r, a, R) {
    for (let i = 0; i < 4; i++) {
      const rx = x + (R() - 0.5) * r * 1.4, ry = y + (R() - 0.5) * r * 1.4, s = r * (0.3 + R() * 0.3);
      blob(g, rx + 2, ry + 3, s, s * 0.8, 0, 'rgba(0,0,0,0.2)');
      blob(g, rx, ry, s, s * 0.8, R() * 3, ['#8e8780', '#a39b92', '#77716a'][i % 3]);
    }
  },
  wheelbarrow(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r, r * 0.7);
      g.strokeStyle = '#555'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-r * 0.4, -r * 0.35); g.lineTo(-r * 1.2, -r * 0.4); g.moveTo(-r * 0.4, r * 0.35); g.lineTo(-r * 1.2, r * 0.4); g.stroke();
      g.fillStyle = '#2ea35c'; g.beginPath(); g.ellipse(0, 0, r * 0.7, r * 0.55, 0, 0, TAU); g.fill();
      g.fillStyle = '#8a5a2b'; g.beginPath(); g.ellipse(0, 0, r * 0.5, r * 0.38, 0, 0, TAU); g.fill();
      g.fillStyle = '#222'; g.fillRect(r * 0.6, -r * 0.12, r * 0.3, r * 0.24);
    });
  },
  // ── 소방서
  hosereel(g, x, y, r) {
    shadow(g, x, y, r, r);
    g.fillStyle = '#5d6670'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    for (let i = 0; i < 5; i++) { g.strokeStyle = i % 2 ? '#d8312a' : '#b8241e'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(x, y, r * (0.85 - i * 0.14), 0, TAU); g.stroke(); }
    g.fillStyle = '#c9ced6'; g.beginPath(); g.arc(x, y, r * 0.18, 0, TAU); g.fill();
    // 풀려 나온 호스
    g.strokeStyle = '#d8312a'; g.lineWidth = r * 0.14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + r * 0.85, y); g.bezierCurveTo(x + r * 1.6, y + r * 0.4, x + r * 1.1, y + r * 1.2, x + r * 1.7, y + r * 1.4); g.stroke();
    g.fillStyle = '#c9a227'; g.beginPath(); g.arc(x + r * 1.7, y + r * 1.4, r * 0.12, 0, TAU); g.fill();
  },
  ladder(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.4, r * 0.45);
      g.fillStyle = '#c9ced6'; g.fillRect(-r * 1.5, -r * 0.42, r * 3, r * 0.13); g.fillRect(-r * 1.5, r * 0.29, r * 3, r * 0.13);
      g.fillStyle = '#9aa3ad'; for (let t = -1.35; t < 1.5; t += 0.3) g.fillRect(r * t, -r * 0.3, r * 0.1, r * 0.6);
      g.fillStyle = '#d8312a'; g.fillRect(-r * 1.5, -r * 0.42, r * 0.2, r * 0.84); g.fillRect(r * 1.3, -r * 0.42, r * 0.2, r * 0.84);
    });
  },
  tank(g, x, y, r) {
    shadow(g, x, y, r, r);
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    gr.addColorStop(0, '#ff7a6a'); gr.addColorStop(1, '#b8241e');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 0.75, 0, TAU); g.stroke();
    g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(r * 0.55)}px "Jua", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('물', x, y + 1);
  },
  tree(g, x, y, r, a, R) {
    shadow(g, x, y, r, r * 0.9);
    for (let i = 0; i < 6; i++) {
      const aa = (i / 6) * TAU + R(), bx = x + Math.cos(aa) * r * 0.45, by = y + Math.sin(aa) * r * 0.45, br = r * (0.55 + R() * 0.2);
      const gr = g.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.1, bx, by, br);
      gr.addColorStop(0, '#8fdc64'); gr.addColorStop(0.6, '#4ea53a'); gr.addColorStop(1, '#2d6e26');
      g.fillStyle = gr; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill();
    }
  },
  toolbox(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r, r * 0.6);
      rr(g, -r, -r * 0.55, r * 2, r * 1.1, 4); g.fillStyle = '#d8312a'; g.fill();
      g.fillStyle = '#9b1f19'; g.fillRect(-r, -r * 0.08, r * 2, r * 0.16);
      g.fillStyle = '#c9ced6'; g.fillRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.14);
    });
  },
  tires(g, x, y, r, a, R) {
    for (let i = 0; i < 3; i++) {
      const tx = x + (i - 1) * r * 0.7, ty = y + (i % 2) * r * 0.5 - r * 0.2;
      blob(g, tx + 3, ty + 4, r * 0.5, r * 0.5, 0, 'rgba(0,0,0,0.25)');
      g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(tx, ty, r * 0.5, 0, TAU); g.fill();
      g.fillStyle = '#8a9099'; g.beginPath(); g.arc(tx, ty, r * 0.22, 0, TAU); g.fill();
    }
  },
  hydrant(g, x, y, r) {
    blob(g, x + 3, y + 4, r, r * 0.8, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#d8312a'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = '#a3221d'; g.fillRect(x - r * 1.3, y - r * 0.28, r * 2.6, r * 0.56);
    g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(x, y, r * 0.45, 0, TAU); g.fill();
  },
  post(g, x, y, r) {   // 노랑·검정 볼라드
    blob(g, x + 2, y + 3, r * 0.7, r * 0.7, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(x, y, r * 0.65, 0, TAU); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = r * 0.2; g.beginPath(); g.arc(x, y, r * 0.4, 0, TAU); g.stroke();
  },
  extinguisher(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 0.8, r * 0.45);
      rr(g, -r * 0.8, -r * 0.38, r * 1.5, r * 0.76, r * 0.36); g.fillStyle = '#e0352c'; g.fill();
      g.fillStyle = '#222'; g.fillRect(r * 0.6, -r * 0.14, r * 0.45, r * 0.28);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-r * 0.6, -r * 0.3, r * 1.1, r * 0.12);
    });
  },
  helmet(g, x, y, r) {
    blob(g, x + 2, y + 3, r, r, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#e8b400'; g.beginPath(); g.ellipse(x, y, r, r * 0.85, 0, 0, TAU); g.fill();
    const gr = g.createRadialGradient(x - r * 0.25, y - r * 0.25, 1, x, y, r * 0.7);
    gr.addColorStop(0, '#fff2a8'); gr.addColorStop(1, '#ffcc1f');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 0.68, 0, TAU); g.fill();
    g.fillStyle = '#d8312a'; g.fillRect(x - r * 0.12, y - r * 0.6, r * 0.24, r * 1.2);
  },
  // ── 눈 마을
  pine(g, x, y, r, a, R) {
    blob(g, x + r * 0.3, y + r * 0.4, r, r * 0.9, 0, 'rgba(40,60,100,0.25)');
    for (let k = 0; k < 3; k++) {
      const rr2 = r * (1 - k * 0.28);
      g.fillStyle = k === 0 ? '#2b6142' : k === 1 ? '#337650' : '#3d8a5d';
      g.beginPath();
      for (let i = 0; i < 10; i++) { const aa = i * TAU / 10 + k * 0.3, rad = i % 2 ? rr2 * 0.62 : rr2; g.lineTo(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad); }
      g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < 9; i++) { const aa = R() * TAU, d = R() * r * 0.8; g.beginPath(); g.arc(x + Math.cos(aa) * d, y + Math.sin(aa) * d, r * (0.1 + R() * 0.1), 0, TAU); g.fill(); }
  },
  smallpine(g, x, y, r, a, R) { DRAW.pine(g, x, y, r * 1.2, a, R); },
  xmas(g, x, y, r, a, R) {
    DRAW.pine(g, x, y, r, a, R);
    const cols = ['#ff4d4d', '#ffd24d', '#4dd2ff', '#ff8ae0'];
    for (let i = 0; i < 10; i++) { const aa = R() * TAU, d = R() * r * 0.75; g.fillStyle = cols[i % 4]; g.beginPath(); g.arc(x + Math.cos(aa) * d, y + Math.sin(aa) * d, 2.6, 0, TAU); g.fill(); }
    g.fillStyle = '#ffd24d'; g.beginPath();
    for (let i = 0; i < 10; i++) { const aa = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.12 : r * 0.28; g.lineTo(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad); }
    g.fill();
  },
  snowman(g, x, y, r) {   // 앞에서 본 눈사람 (아이들이 알아보기 쉽게)
    const by = y + r * 0.35, ty = y - r * 0.55, br = r * 0.72, tr = r * 0.48;
    blob(g, x + 4, by + br * 0.75, br * 1.05, br * 0.35, 0, 'rgba(40,60,100,0.25)');
    g.strokeStyle = '#6b4a2b'; g.lineWidth = 2.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - br * 0.8, by - br * 0.3); g.lineTo(x - br * 1.5, by - br * 0.9); g.moveTo(x + br * 0.8, by - br * 0.3); g.lineTo(x + br * 1.5, by - br * 0.9); g.stroke();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#c9d6ea'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x, by, br, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.arc(x, ty, tr, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#2b2b2b';
    [by - br * 0.25, by + br * 0.15].forEach(yy => { g.beginPath(); g.arc(x, yy, r * 0.07, 0, TAU); g.fill(); });
    g.beginPath(); g.arc(x - tr * 0.35, ty - tr * 0.15, r * 0.07, 0, TAU); g.arc(x + tr * 0.35, ty - tr * 0.15, r * 0.07, 0, TAU); g.fill();
    g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(x, ty); g.lineTo(x + tr * 0.75, ty + tr * 0.12); g.lineTo(x, ty + tr * 0.22); g.fill();
    g.fillStyle = '#e84a5f'; g.fillRect(x - tr * 0.95, ty + tr * 0.62, tr * 1.9, tr * 0.32); g.fillRect(x + tr * 0.35, ty + tr * 0.62, tr * 0.32, tr * 0.8);
    g.fillStyle = '#2b2b2b'; g.fillRect(x - tr * 0.95, ty - tr * 0.95, tr * 1.9, tr * 0.18); g.fillRect(x - tr * 0.6, ty - tr * 1.75, tr * 1.2, tr * 0.85);
    g.fillStyle = '#e84a5f'; g.fillRect(x - tr * 0.6, ty - tr * 1.08, tr * 1.2, tr * 0.16);
  },
  igloo(g, x, y, r) {
    blob(g, x + 4, y + 6, r * 1.05, r, 0, 'rgba(40,60,100,0.28)');
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfe0f4');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(120,150,200,0.55)'; g.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(x, y, r * i / 4, 0, TAU); g.stroke(); }
    for (let i = 0; i < 8; i++) { const aa = i * TAU / 8; g.beginPath(); g.moveTo(x + Math.cos(aa) * r * 0.25, y + Math.sin(aa) * r * 0.25); g.lineTo(x + Math.cos(aa) * r, y + Math.sin(aa) * r); g.stroke(); }
    // 입구 터널
    g.fillStyle = '#e8f1fb'; g.fillRect(x - r * 0.3, y + r * 0.7, r * 0.6, r * 0.55);
    g.fillStyle = '#3b4a66'; g.beginPath(); g.ellipse(x, y + r * 1.2, r * 0.22, r * 0.12, 0, 0, TAU); g.fill();
  },
  snowpile(g, x, y, r, a, R) {
    blob(g, x + 3, y + 4, r * 1.1, r * 0.9, 0, 'rgba(40,60,100,0.2)');
    for (let i = 0; i < 5; i++) {
      const aa = i * TAU / 5 + R(), d = r * 0.4;
      const gr = g.createRadialGradient(x + Math.cos(aa) * d - 3, y + Math.sin(aa) * d - 3, 1, x + Math.cos(aa) * d, y + Math.sin(aa) * d, r * 0.7);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#d3e1f3');
      g.fillStyle = gr; g.beginPath(); g.arc(x + Math.cos(aa) * d, y + Math.sin(aa) * d, r * 0.7, 0, TAU); g.fill();
    }
  },
  snowballs(g, x, y, r, a, R) {
    for (let i = 0; i < 5; i++) {
      const bx = x + (R() - 0.5) * r * 1.3, by = y + (R() - 0.5) * r * 1.3, s = r * (0.28 + R() * 0.15);
      blob(g, bx + 2, by + 3, s, s, 0, 'rgba(40,60,100,0.22)');
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bx, by, s, 0, TAU); g.fill();
      g.strokeStyle = '#c9d6ea'; g.lineWidth = 1; g.stroke();
    }
  },
  sled(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.1, r * 0.55);
      g.strokeStyle = '#8a9099'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-r * 1.1, -r * 0.45); g.lineTo(r * 0.9, -r * 0.45); g.quadraticCurveTo(r * 1.25, -r * 0.45, r * 1.2, -r * 0.2); g.stroke();
      g.beginPath(); g.moveTo(-r * 1.1, r * 0.45); g.lineTo(r * 0.9, r * 0.45); g.quadraticCurveTo(r * 1.25, r * 0.45, r * 1.2, r * 0.2); g.stroke();
      rr(g, -r * 0.95, -r * 0.38, r * 1.8, r * 0.76, 5); g.fillStyle = '#d8312a'; g.fill();
      g.fillStyle = '#9b1f19'; for (let t = -0.7; t < 0.8; t += 0.35) g.fillRect(r * t, -r * 0.38, r * 0.06, r * 0.76);
    });
  },
  shovel(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      g.strokeStyle = '#7a4a24'; g.lineWidth = 3; g.beginPath(); g.moveTo(-r * 1.1, 0); g.lineTo(r * 0.3, 0); g.stroke();
      rr(g, r * 0.25, -r * 0.45, r * 0.75, r * 0.9, 3); g.fillStyle = '#2f7dd1'; g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(r * 0.55, -r * 0.4, r * 0.4, r * 0.8);
    });
  },
};
