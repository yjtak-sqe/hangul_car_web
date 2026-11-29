// 글자 모양 주차장을 한 장의 텍스처로 굽기
// 잔디 광장 + 산울타리 + 연석/아스팔트 도로 + 흰 차선·칸 구분선·P 표시 + 나무·꽃·가로등
import { bake, rng, THEMES } from './art.js';
import { plazaStyle, tod } from './places.js';
import { groundDetail, roadDetail, planDecor, drawDecor } from './lotdecor.js';

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function tracePath(g, pts, closed) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (closed) g.closePath();
}

/** 꺾은선을 법선 방향으로 off 만큼 평행 이동 */
function offsetPts(pts, closed, off) {
  const n = pts.length;
  return pts.map(([x, y], i) => {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    return [x - dy * off, y + dx * off];
  });
}

function distToRoads(x, y, roads) {
  let best = Infinity;
  for (const r of roads) {
    const p = r.pts;
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i];
      const dx = bx - ax, dy = by - ay;
      const L2 = dx * dx + dy * dy || 1;
      let t = ((x - ax) * dx + (y - ay) * dy) / L2;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
      if (d < best) best = d;
    }
  }
  return best;
}

function tree(g, x, y, r, R) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.45, r * 1.05, r * 0.95, 0, 0, Math.PI * 2); g.fill();
  const blobs = 5 + Math.floor(R() * 3);
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + R();
    const bx = x + Math.cos(a) * r * 0.45, by = y + Math.sin(a) * r * 0.45, br = r * (0.55 + R() * 0.2);
    const gr = g.createRadialGradient(bx - br * 0.35, by - br * 0.4, br * 0.1, bx, by, br);
    gr.addColorStop(0, '#8fdc64'); gr.addColorStop(0.6, '#4ea53a'); gr.addColorStop(1, '#2d6e26');
    g.fillStyle = gr; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
  }
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r * 0.7);
  gr.addColorStop(0, '#a6ea78'); gr.addColorStop(1, 'rgba(78,165,58,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 0.7, 0, Math.PI * 2); g.fill();
  g.restore();
}

function bush(g, x, y, r, R) {
  const cols = ['#ff7eb6', '#ffd24d', '#ffffff', '#ff9e5e', '#b48cff'];
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  gr.addColorStop(0, '#6cc04a'); gr.addColorStop(1, '#2f7a2a');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  const c = cols[Math.floor(R() * cols.length)];
  for (let i = 0; i < 6; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.7;
    g.fillStyle = c; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.2, 0, Math.PI * 2); g.fill();
  }
}

function lamp(g, x, y, ang) {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(4, 4, 6, 6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#6b7280'; g.beginPath(); g.arc(0, 0, 4.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#4b5260'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -14); g.stroke();
  rr(g, -6, -20, 12, 7, 3); g.fillStyle = '#3d434f'; g.fill();
  rr(g, -4, -18, 8, 3, 1.5); g.fillStyle = '#fff6c8'; g.fill();
  g.restore();
}

/**
 * lay: buildLayout 결과, pad: 광장 여백
 * 반환: { tex, x, y, lamps:[{x,y}] }  (x,y = 레이아웃 좌표계에서 텍스처 왼쪽 위)
 */
export function bakeParkingLot(lay, theme, pad, roadW, placeId = 'city') {
  const ps = plazaStyle(placeId);
  const ti = Math.max(0, THEMES.indexOf(theme));
  const { bounds: b, roads, slots } = lay;
  const m = 26;
  const px = b.x0 - pad, py = b.y0 - pad;
  const pw = b.x1 - b.x0 + pad * 2, ph = b.y1 - b.y0 + pad * 2;
  const night = theme.id === 'night';
  const lamps = [];
  const R = rng(Math.floor(pw * 13 + ph * 7 + slots.length));

  const tex = bake(pw + m * 2, ph + m * 2, (g) => {
    g.translate(m - px, m - py);
    g.lineCap = 'round'; g.lineJoin = 'round';

    // ── 광장: 그림자 → 산울타리 → 잔디
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 22; g.shadowOffsetY = 12;
    rr(g, px, py, pw, ph, 34); g.fillStyle = '#2f6b28'; g.fill();
    g.restore();
    // 테두리: 도시=덤불, 소방서=빨강·흰 연석, 공사장=주황·흰 방호벽, 눈 마을=눈 둔덕
    g.save(); rr(g, px, py, pw, ph, 34); g.clip();
    const per = 2 * (pw + ph);
    for (let s = 0, k = 0; s < per; s += 9, k++) {
      let x, y;
      if (s < pw) { x = px + s; y = py; } else if (s < pw + ph) { x = px + pw; y = py + s - pw; }
      else if (s < 2 * pw + ph) { x = px + pw - (s - pw - ph); y = py + ph; } else { x = px; y = py + ph - (s - 2 * pw - ph); }
      if (!ps) {
        const r = 9 + R() * 5;
        const gr = g.createRadialGradient(x - 3, y - 3, 1, x, y, r);
        gr.addColorStop(0, night ? '#3f7a35' : '#6cc04a'); gr.addColorStop(1, night ? '#16361a' : '#2f6b28');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      } else if (ps.border && ps.border !== 'seg') {
        // 둥근 덩어리 테두리: 눈 둔덕 / 파도 / 큰 잎 / 바위
        const r = 11 + R() * 6;
        const pair = { snow: ['#ffffff', '#c3d3ea'], wave: [k % 3 ? '#8fd6f5' : '#ffffff', '#3e9dd6'], leaf: ['#5cb84a', '#24561f'], rock: ['#b9bcc6', '#5d6270'] }[ps.border];
        const gr = g.createRadialGradient(x - 3, y - 4, 1, x, y, r);
        gr.addColorStop(0, tod(pair[0], ti)); gr.addColorStop(1, tod(pair[1], ti));
        g.fillStyle = gr; g.beginPath();
        if (ps.border === 'leaf') g.ellipse(x, y, r * 1.3, r * 0.7, (s / 40) % 3, 0, Math.PI * 2); else g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      } else {
        const seg = Math.floor(s / 27) % 2;
        g.fillStyle = tod(seg ? ps.edge2 : ps.edge, ti);
        g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();
      }
    }
    g.restore();
    // 잔디
    const ix = px + 12, iy = py + 12, iw = pw - 24, ih = ph - 24;
    rr(g, ix, iy, iw, ih, 24);
    const lg = g.createLinearGradient(0, iy, 0, iy + ih);
    lg.addColorStop(0, ps ? tod(ps.fill[0], ti) : theme.ground[0]); lg.addColorStop(1, ps ? tod(ps.fill[1], ti) : theme.ground[1]);
    g.fillStyle = lg; g.fill();
    g.save(); rr(g, ix, iy, iw, ih, 24); g.clip();
    if (!ps) {
      for (let x = ix, k = 0; x < ix + iw; x += 26, k++) {          // 잔디 깎은 줄
        g.fillStyle = k % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
        g.fillRect(x, iy, 26, ih);
      }
    } else if (placeId === 'fire') {                                   // 콘크리트 줄눈
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1.5;
      for (let x = ix; x < ix + iw; x += 48) { g.beginPath(); g.moveTo(x, iy); g.lineTo(x, iy + ih); g.stroke(); }
      for (let y = iy; y < iy + ih; y += 48) { g.beginPath(); g.moveTo(ix, y); g.lineTo(ix + iw, y); g.stroke(); }
    } else if (placeId === 'build') {                                  // 바퀴 자국과 자갈
      g.strokeStyle = 'rgba(70,40,10,0.18)'; g.lineWidth = 5;
      for (let k = 0; k < 6; k++) {
        const y0 = iy + R() * ih, y1 = iy + R() * ih;
        [0, 14].forEach(o => { g.beginPath(); g.moveTo(ix, y0 + o); g.bezierCurveTo(ix + iw * 0.3, y0 + o + 60, ix + iw * 0.6, y1 + o - 60, ix + iw, y1 + o); g.stroke(); });
      }
      for (let k = 0; k < 160; k++) { g.fillStyle = k % 2 ? 'rgba(255,240,210,0.35)' : 'rgba(60,35,10,0.3)'; g.fillRect(ix + R() * iw, iy + R() * ih, 2.5, 2.5); }
    } else {                                                           // 눈 반짝이
      for (let k = 0; k < 140; k++) { g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(ix + R() * iw, iy + R() * ih, 2, 2); }
      g.fillStyle = 'rgba(140,170,215,0.12)';
      for (let k = 0; k < 10; k++) { g.beginPath(); g.ellipse(ix + R() * iw, iy + R() * ih, 30 + R() * 40, 12 + R() * 10, R(), 0, Math.PI * 2); g.fill(); }
    }
    // 보도블록 테두리 안쪽 그림자
    const ish = g.createLinearGradient(0, iy, 0, iy + 18);
    ish.addColorStop(0, 'rgba(0,0,0,0.25)'); ish.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ish; g.fillRect(ix, iy, iw, 18);
    g.restore();

    if (ps) { g.save(); rr(g, ix, iy, iw, ih, 24); g.clip(); groundDetail(placeId, g, { ix, iy, iw, ih, R, ti }); g.restore(); }

    // ── 장식: 나무·덤불·가로등 (도로와 겹치지 않는 곳)
    const decor = [];
    let edgeItems = [];
    const free = (x, y, r) => x - r > ix + 4 && x + r < ix + iw - 4 && y - r > iy + 4 && y + r < iy + ih - 4 &&
      distToRoads(x, y, roads) > roadW / 2 + r + 8 && decor.every(d => Math.hypot(d.x - x, d.y - y) > d.r + r + 6);
    if (ps) {
      edgeItems = planDecor(placeId, { free, decor, R, ix, iy, iw, ih, slots, roadW, distToRoads: (x, y) => distToRoads(x, y, roads) });
    } else {
      for (let k = 0; k < 260 && decor.length < 14; k++) {
        const r = R() < 0.45 ? 16 + R() * 10 : 9 + R() * 5;
        const x = ix + R() * iw, y = iy + R() * ih;
        if (free(x, y, r)) decor.push({ x, y, r, kind: r > 15 ? 'tree' : 'bush' });
      }
    }
    // 가로등: 도로 바로 옆
    for (let k = 0; k < 200 && lamps.length < 5; k++) {
      const s = slots[Math.floor(R() * slots.length)];
      const a = s.angle * Math.PI / 180;
      const side = R() < 0.5 ? -1 : 1;
      const nx = Math.cos(a) * side, ny = Math.sin(a) * side;
      const x = s.x + nx * (roadW / 2 + 12), y = s.y + ny * (roadW / 2 + 12);
      if (x < ix + 8 || x > ix + iw - 8 || y < iy + 8 || y > iy + ih - 8) continue;
      if (distToRoads(x, y, roads) < roadW / 2 + 8) continue;
      if (lamps.some(l => Math.hypot(l.x - x, l.y - y) < 120)) continue;
      if (decor.some(d => Math.hypot(d.x - x, d.y - y) < d.r + 10)) continue;
      lamps.push({ x, y, ang: Math.atan2(-nx, ny), hx: x - nx * 17, hy: y - ny * 17 });
    }
    // 꽃 점
    for (let k = 0; k < (ps ? 0 : 90); k++) {
      const x = ix + R() * iw, y = iy + R() * ih;
      if (distToRoads(x, y, roads) < roadW / 2 + 10) continue;
      g.fillStyle = ['#ffffff', '#ffd24d', '#ff9ec7'][k % 3];
      g.globalAlpha = 0.75; g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    }

    // ── 도로: 그림자 → 연석 → 아스팔트
    const all = (fn) => roads.forEach(r => { tracePath(g, r.pts, r.closed); fn(); });
    g.save(); g.translate(3, 7);
    all(() => { g.lineWidth = roadW + 16; g.strokeStyle = 'rgba(0,0,0,0.3)'; g.stroke(); });
    g.restore();
    all(() => { g.lineWidth = roadW + 14; g.strokeStyle = placeId === 'snow' ? tod('#ffffff', ti) : night ? '#7a8192' : '#d9dde4'; g.stroke(); });
    all(() => { g.lineWidth = roadW + 6; g.strokeStyle = night ? '#5d6372' : '#b8bec8'; g.stroke(); });
    all(() => { g.lineWidth = roadW; g.strokeStyle = '#3d4047'; g.stroke(); });
    // 아스팔트 질감 (도로 영역에만)
    const NR = rng(5);
    for (const r of roads) {
      for (let i = 0; i < r.pts.length; i += 2) {
        const [x, y] = r.pts[i];
        for (let k = 0; k < 3; k++) {
          const ox = (NR() - 0.5) * roadW * 0.8, oy = (NR() - 0.5) * roadW * 0.8;
          g.fillStyle = NR() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
          g.fillRect(x + ox, y + oy, 1.5, 1.5);
        }
      }
    }

    if (ps) roadDetail(placeId, g, roads, roadW, R, ti);

    // ── 흰 차선 (도로 양쪽 가장자리 실선)
    const edge = roadW / 2 - 4;
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2.2;
    for (const r of roads) {
      [edge, -edge].forEach(off => { tracePath(g, offsetPts(r.pts, r.closed, off), r.closed); g.stroke(); });
    }

    // ── 칸마다: 양 끝 구분선 + 바닥 P 표시
    for (const s of slots) {
      const a = s.angle * Math.PI / 180;
      const ux = Math.sin(a), uy = -Math.cos(a);          // 차 길이 방향
      const nx = Math.cos(a), ny = Math.sin(a);           // 차 폭 방향
      const half = s.cs * 0.5;
      g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 2.4;
      [-half, half].forEach(t => {
        const cx = s.x + ux * t, cy = s.y + uy * t;
        g.beginPath(); g.moveTo(cx - nx * edge, cy - ny * edge); g.lineTo(cx + nx * edge, cy + ny * edge); g.stroke();
      });
      g.save(); g.translate(s.x, s.y); g.rotate(a);
      g.font = `bold ${Math.round(s.cs * 0.3)}px "Jua", "Arial Black", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillText('P', 0, 1);
      g.restore();
    }

    // ── 장식 그리기 (도로 위가 아닌 곳)
    if (ps) drawDecor(placeId, g, decor, edgeItems, R);
    else decor.forEach(d => (d.kind === 'tree' ? tree(g, d.x, d.y, d.r, R) : bush(g, d.x, d.y, d.r, R)));
    lamps.forEach(l => lamp(g, l.x, l.y, l.ang));
  });

  return { tex, x: px - m, y: py - m, lamps };
}
