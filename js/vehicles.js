// 탑뷰 자동차 생성기: 차종(35+) × 색상 → 200종이 넘는 자동차
// 모든 차는 길이 140 기준으로 그린다 (앞 = 아래쪽, 헤드라이트가 +y 쪽).
// 필요할 때 처음 한 번만 Canvas2D로 3배 해상도로 구워 텍스처로 캐시한다.
import { Texture, CanvasSource } from 'pixi.js';

export const VEH_LEN = 140;
const M = 12;          // 그림자 여백
const RESV = 3;

// ── 색 도우미 ──────────────────────────────────────────────
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgb2hex([r, g, b]) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
/** amt > 0 밝게, < 0 어둡게 */
function shade(h, amt) {
  const c = hex2rgb(h);
  return rgb2hex(c.map(v => amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
}

function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function trap(g, x0, x1, y0, x2, x3, y1) {   // 위 변 x0~x1(y0), 아래 변 x2~x3(y1)
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.lineTo(x3, y1); g.lineTo(x2, y1); g.closePath();
}
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }

// ── 공용 부품 ──────────────────────────────────────────────
function paint(g, x, y, w, h, r, color, { shadow = false, metal = false } = {}) {
  if (shadow) {
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 7; g.shadowOffsetX = 2; g.shadowOffsetY = 4;
    rr(g, x, y, w, h, r); g.fillStyle = color; g.fill();
    g.restore();
  }
  // 원통형 음영 (양옆 어둡게, 가운데 살짝 밝게)
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, shade(color, -0.42));
  gr.addColorStop(0.12, shade(color, -0.08));
  gr.addColorStop(0.38, shade(color, metal ? 0.35 : 0.14));
  gr.addColorStop(0.62, shade(color, metal ? 0.1 : 0.06));
  gr.addColorStop(0.88, shade(color, -0.12));
  gr.addColorStop(1, shade(color, -0.48));
  rr(g, x, y, w, h, r); g.fillStyle = gr; g.fill();
  // 위에서 비치는 광택
  g.save(); rr(g, x, y, w, h, r); g.clip();
  const sh = g.createLinearGradient(x, y, x + w * 0.7, y + h * 0.5);
  sh.addColorStop(0, 'rgba(255,255,255,0.32)'); sh.addColorStop(0.45, 'rgba(255,255,255,0.06)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(x, y, w, h);
  g.restore();
  rr(g, x + 0.6, y + 0.6, w - 1.2, h - 1.2, r); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.38)'; g.stroke();
}

function glass(g, path, x, y, w, h) {
  path();
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, '#d6efff'); gr.addColorStop(0.45, '#6fa6d6'); gr.addColorStop(1, '#2b5583');
  g.fillStyle = gr; g.fill();
  g.save(); path(); g.clip();
  g.fillStyle = 'rgba(255,255,255,0.42)';
  g.beginPath(); g.moveTo(x + w * 0.12, y + h); g.lineTo(x + w * 0.34, y + h); g.lineTo(x + w * 0.62, y); g.lineTo(x + w * 0.4, y); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.beginPath(); g.moveTo(x + w * 0.42, y + h); g.lineTo(x + w * 0.5, y + h); g.lineTo(x + w * 0.78, y); g.lineTo(x + w * 0.7, y); g.closePath(); g.fill();
  g.restore();
  path(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.stroke();
}

function tire(g, x, y, w, h) {
  rr(g, x, y, w, h, Math.min(3.5, w / 2));
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, '#0d0d0f'); gr.addColorStop(0.5, '#3a3a3f'); gr.addColorStop(1, '#0d0d0f');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1;
  for (let ty = y + 3; ty < y + h - 2; ty += 3.2) { g.beginPath(); g.moveTo(x + 1, ty); g.lineTo(x + w - 1, ty); g.stroke(); }
}
function wheels(g, W, axles, { tw = 8, tl = 22, out = 2.5 } = {}) {
  for (const y of axles) { tire(g, -out, y - tl / 2, tw, tl); tire(g, W - tw + out, y - tl / 2, tw, tl); }
}

function headlights(g, W, y, { w = 11, h = 6, inset = 4, color = '#fff6c8' } = {}) {
  [inset, W - inset - w].forEach(x => {
    rr(g, x, y, w, h, 2.5); g.fillStyle = color; g.fill();
    rr(g, x + 1.5, y + 1, w * 0.5, h * 0.5, 1.5); g.fillStyle = '#ffffff'; g.fill();
    rr(g, x, y, w, h, 2.5); g.lineWidth = 0.8; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.stroke();
  });
}
function taillights(g, W, y, { w = 10, h = 4.5, inset = 4 } = {}) {
  [inset, W - inset - w].forEach(x => {
    rr(g, x, y, w, h, 2); g.fillStyle = '#e0262b'; g.fill();
    rr(g, x + 1.5, y + 0.8, w * 0.45, h * 0.4, 1); g.fillStyle = '#ff9a9a'; g.fill();
  });
}
function mirrors(g, W, y, color) {
  [[-4.5, -1], [W + 0.5, 1]].forEach(([x]) => {
    g.save(); g.translate(x + 2, y); g.beginPath(); g.ellipse(0, 0, 2.6, 4, 0, 0, Math.PI * 2);
    g.fillStyle = shade(color, -0.2); g.fill(); g.lineWidth = 0.8; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke(); g.restore();
  });
}
function grille(g, W, y, color) {
  rr(g, W * 0.3, y, W * 0.4, 4, 1.5); g.fillStyle = shade(color, -0.55); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 0.7;
  for (let x = W * 0.33; x < W * 0.68; x += 2.4) { g.beginPath(); g.moveTo(x, y + 0.8); g.lineTo(x, y + 3.2); g.stroke(); }
}
function plate(g, W, y) {
  rr(g, W / 2 - 7, y, 14, 4, 1); g.fillStyle = '#f4f4f0'; g.fill(); g.lineWidth = 0.6; g.strokeStyle = '#555'; g.stroke();
}
function line(g, x0, y0, x1, y1, color = 'rgba(0,0,0,0.25)', w = 1) {
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = color; g.lineWidth = w; g.stroke();
}
function lightbar(g, W, y, colors = ['#ff2a2a', '#2a6bff']) {
  rr(g, W * 0.22, y, W * 0.56, 7, 3); g.fillStyle = '#222'; g.fill();
  rr(g, W * 0.24, y + 1, W * 0.25, 5, 2); g.fillStyle = colors[0]; g.fill();
  rr(g, W * 0.51, y + 1, W * 0.25, 5, 2); g.fillStyle = colors[1]; g.fill();
  rr(g, W * 0.26, y + 1.5, W * 0.1, 1.6, 0.8); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill();
  rr(g, W * 0.53, y + 1.5, W * 0.1, 1.6, 0.8); g.fill();
}
function text(g, str, x, y, size, color, rot = 0, weight = '900') {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.font = `${weight} ${size}px "Jua", "Arial Black", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(str, 0, 0);
  g.restore();
}
function cross(g, x, y, s, color = '#e0262b') {
  g.fillStyle = color; g.fillRect(x - s / 2, y - s / 6, s, s / 3); g.fillRect(x - s / 6, y - s / 2, s / 3, s);
}

// ── 승용차 계열 공통 ────────────────────────────────────────
/**
 * 섹션 길이는 140 기준 픽셀. 아래(앞)부터: 범퍼 → 보닛(hood) → 앞유리(ws) → 지붕(roof) → 뒷유리(rear) → 트렁크
 */
function passenger(g, W, c, o = {}) {
  const H = VEH_LEN;
  const hood = o.hood ?? 38, ws = o.ws ?? 18, roof = o.roof ?? 36, rear = o.rear ?? 14;
  const r = o.r ?? W * 0.3;
  wheels(g, W, [H * (o.ax2 ?? 0.24), H * (o.ax1 ?? 0.77)], { tw: o.tw ?? 8, tl: o.tl ?? 23 });
  paint(g, 0, 2, W, H - 4, r, c, { shadow: true, metal: o.metal });
  const yHood = H - 6 - hood, yWs = yHood - ws, yRoof = yWs - roof, yRear = yRoof - rear;
  // 보닛 선
  line(g, W * 0.3, yHood + 4, W * 0.26, H - 12, 'rgba(0,0,0,0.16)');
  line(g, W * 0.7, yHood + 4, W * 0.74, H - 12, 'rgba(0,0,0,0.16)');
  grille(g, W, H - 9, c);
  headlights(g, W, H - 12);
  taillights(g, W, 4);
  plate(g, W, H - 5);
  mirrors(g, W, yHood - 2, c);
  if (o.open) {
    // 오픈카: 앞유리 테두리 + 좌석
    glass(g, () => trap(g, 6, W - 6, yHood - 6, 4, W - 4, yHood), 4, yHood - 6, W - 8, 6);
    rr(g, 5, yRear, W - 10, yHood - 6 - yRear, 8); g.fillStyle = '#3b2a22'; g.fill();
    const seat = (sx, sy) => {
      rr(g, sx, sy, W * 0.34, 16, 5); g.fillStyle = o.seat ?? '#c9a77c'; g.fill();
      rr(g, sx + 2, sy + 2, W * 0.34 - 4, 5, 2); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
    };
    seat(W * 0.11, yHood - 30); seat(W * 0.55, yHood - 30);
    if (o.rearSeat !== false) { seat(W * 0.11, yRear + 6); seat(W * 0.55, yRear + 6); }
    circle(g, W * 0.28, yHood - 12, 5); g.fillStyle = '#222'; g.fill();          // 핸들
    circle(g, W * 0.28, yHood - 12, 2); g.fillStyle = '#888'; g.fill();
  } else {
    // 앞유리
    glass(g, () => trap(g, 8, W - 8, yWs, 4, W - 4, yHood), 4, yWs, W - 8, ws);
    // 지붕
    rr(g, 5.5, yRoof - 1, W - 11, roof + 2, 5);
    const rc = o.roofColor ?? c;
    const rg = g.createLinearGradient(5, 0, W - 5, 0);
    rg.addColorStop(0, shade(rc, -0.25)); rg.addColorStop(0.4, shade(rc, 0.2)); rg.addColorStop(1, shade(rc, -0.3));
    g.fillStyle = rg; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.3)'; g.stroke();
    // 옆 창문
    glass(g, () => { rr(g, 2.5, yRoof + 1, 3.5, roof - 2, 1.5); }, 2.5, yRoof, 3.5, roof);
    glass(g, () => { rr(g, W - 6, yRoof + 1, 3.5, roof - 2, 1.5); }, W - 6, yRoof, 3.5, roof);
    // 뒷유리
    if (rear > 0) glass(g, () => trap(g, 5, W - 5, yRear, 8, W - 8, yRoof), 5, yRear, W - 10, rear);
    if (o.sunroof) glass(g, () => rr(g, W * 0.3, yRoof + roof * 0.35, W * 0.4, roof * 0.35, 3), W * 0.3, yRoof + roof * 0.35, W * 0.4, roof * 0.35);
    if (o.rails) { rr(g, 8, yRoof + 2, 2.5, roof - 4, 1); g.fillStyle = '#2a2a2a'; g.fill(); rr(g, W - 10.5, yRoof + 2, 2.5, roof - 4, 1); g.fill(); }
    // 와이퍼
    line(g, W * 0.25, yHood - 1.5, W * 0.48, yHood - 4, 'rgba(0,0,0,0.6)', 1);
    line(g, W * 0.58, yHood - 1.5, W * 0.8, yHood - 4, 'rgba(0,0,0,0.6)', 1);
  }
  // 트렁크 선 + 문 틈
  if (yRear > 14) line(g, 8, yRear - 3, W - 8, yRear - 3, 'rgba(0,0,0,0.2)');
  line(g, 1.5, yWs + 6, 1.5, yRoof + roof * 0.9, 'rgba(0,0,0,0.25)');
  line(g, W - 1.5, yWs + 6, W - 1.5, yRoof + roof * 0.9, 'rgba(0,0,0,0.25)');
  return { yHood, yWs, yRoof, yRear };
}

function stripes(g, W, color, y0 = 4, y1 = 136) {
  g.save(); rr(g, 0, 2, W, VEH_LEN - 4, W * 0.3); g.clip();
  g.fillStyle = color; g.globalAlpha = 0.9;
  g.fillRect(W * 0.36, y0, W * 0.09, y1 - y0); g.fillRect(W * 0.55, y0, W * 0.09, y1 - y0);
  g.restore();
}

// ── 트럭 계열 공통 (앞쪽 운전석 + 뒤 적재부) ─────────────────
function cab(g, W, c, { len = 34, y = VEH_LEN - 4 - 34, ws = 11, roofColor = null } = {}) {
  const H = VEH_LEN;
  paint(g, 0, y, W, len + 2, 7, c, { shadow: true });
  glass(g, () => trap(g, 6, W - 6, y + len - ws - 6, 3, W - 3, y + len - 6), 3, y + len - ws - 6, W - 6, ws);
  rr(g, 5, y + 3, W - 10, len - ws - 10, 4);
  const rc = roofColor ?? c;
  const rg = g.createLinearGradient(5, 0, W - 5, 0);
  rg.addColorStop(0, shade(rc, -0.2)); rg.addColorStop(0.4, shade(rc, 0.2)); rg.addColorStop(1, shade(rc, -0.25));
  g.fillStyle = rg; g.fill();
  headlights(g, W, H - 9, { w: 10, h: 5 });
  grille(g, W, H - 7, c);
  mirrors(g, W, y + len - 10, c);
  line(g, W * 0.25, y + len - 7, W * 0.47, y + len - 9, 'rgba(0,0,0,0.6)');
  line(g, W * 0.55, y + len - 7, W * 0.77, y + len - 9, 'rgba(0,0,0,0.6)');
  return y;
}

// ── 차종 정의 ───────────────────────────────────────────────
// draw(g, W, color, opts)  /  W: 차 폭(길이 140 기준)
const T = {};

T.sedan = { name: '세단', W: 58, draw: (g, W, c) => passenger(g, W, c, { hood: 36, ws: 18, roof: 34, rear: 14 }) };
T.hatch = { name: '해치백', W: 56, draw: (g, W, c) => passenger(g, W, c, { hood: 32, ws: 18, roof: 46, rear: 14, ax2: 0.2 }) };
T.coupe = {
  name: '스포츠카', W: 60, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 48, ws: 20, roof: 22, rear: 16, r: 18, tw: 9, tl: 25, metal: true });
    if (o.stripe) stripes(g, W, o.stripe);
    rr(g, 2, 6, W - 4, 6, 2); g.fillStyle = shade(c, -0.45); g.fill();        // 스포일러
    rr(g, 3, 7, W - 6, 2, 1); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
  },
};
T.convertible = {
  name: '오픈카', W: 58, draw: (g, W, c, o) => passenger(g, W, c, { hood: 38, ws: 6, roof: 60, rear: 0, open: true, seat: o.seat }),
};
T.suv = {
  name: 'SUV', W: 62, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 30, ws: 14, roof: 54, rear: 12, r: 12, tw: 9, tl: 25, rails: true, ax2: 0.2 });
  },
};
T.jeep = {
  name: '지프', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.22, H * 0.76], { tw: 10, tl: 27, out: 4 });
    paint(g, 0, 8, W, H - 10, 8, c, { shadow: true });
    // 스페어 타이어 (뒤)
    circle(g, W / 2, 7, 11); g.fillStyle = '#151517'; g.fill();
    circle(g, W / 2, 7, 6); g.fillStyle = '#9a9a9a'; g.fill();
    glass(g, () => rr(g, 4, H - 54, W - 8, 9, 2), 4, H - 54, W - 8, 9);
    rr(g, 5, 22, W - 10, H - 80, 4); g.fillStyle = '#2f2f2f'; g.fill();        // 열린 지붕 안
    rr(g, 8, H - 76, W * 0.34, 14, 4); g.fillStyle = '#6b5a45'; g.fill();
    rr(g, W - 8 - W * 0.34, H - 76, W * 0.34, 14, 4); g.fill();
    rr(g, 8, 30, W - 16, 14, 4); g.fill();
    rr(g, 3, H - 46, W - 6, 4, 2); g.fillStyle = '#444'; g.fill();            // 롤바
    rr(g, 3, 50, W - 6, 4, 2); g.fill();
    for (let x = 10; x < W - 10; x += 6) line(g, x, H - 34, x, H - 16, 'rgba(0,0,0,0.25)', 1.5);
    headlights(g, W, H - 10, { w: 9, h: 7 });
    taillights(g, W, 14, { w: 6 });
    mirrors(g, W, H - 50, c);
  },
};
T.pickup = {
  name: '픽업트럭', W: 62, draw: (g, W, c, o) => {
    const p = passenger(g, W, c, { hood: 32, ws: 14, roof: 24, rear: 8, r: 10 });
    // 짐칸
    rr(g, 5, 8, W - 10, p.yRear - 14, 3); g.fillStyle = shade(c, -0.5); g.fill();
    for (let y = 14; y < p.yRear - 8; y += 7) line(g, 7, y, W - 7, y, 'rgba(255,255,255,0.12)', 1.5);
    if (o.cargo) {
      rr(g, 10, 14, W * 0.38, 22, 2); g.fillStyle = '#c8945a'; g.fill(); line(g, 10, 25, 10 + W * 0.38, 25, 'rgba(0,0,0,0.3)');
      rr(g, W * 0.54, 20, W * 0.32, 26, 2); g.fillStyle = '#b07b44'; g.fill(); line(g, W * 0.7, 20, W * 0.7, 46, 'rgba(0,0,0,0.3)');
    }
  },
};
T.van = {
  name: '승합차', W: 60, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 14, ws: 18, roof: 88, rear: 10, r: 12, ax2: 0.18, ax1: 0.8, roofColor: o.roof });
    for (let y = 30; y < 100; y += 22) line(g, 8, y, W - 8, y, 'rgba(0,0,0,0.12)');
  },
};
T.minivan = { name: '미니밴', W: 60, draw: (g, W, c) => passenger(g, W, c, { hood: 22, ws: 18, roof: 70, rear: 12, r: 16, sunroof: true, ax2: 0.2 }) };
T.wagon = { name: '왜건', W: 58, draw: (g, W, c) => passenger(g, W, c, { hood: 34, ws: 18, roof: 52, rear: 12, rails: true, ax2: 0.2 }) };
T.limo = {
  name: '리무진', W: 46, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 30, ws: 14, roof: 64, rear: 12, r: 12, tw: 7, tl: 18, metal: true });
    line(g, 4, 60, W - 4, 60, 'rgba(255,255,255,0.15)');
  },
};
T.bubble = {
  name: '꼬마차', W: 66, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 26, ws: 22, roof: 46, rear: 18, r: 30, tw: 10, tl: 22, ax2: 0.22, ax1: 0.78 });
    circle(g, W / 2, 62, 6); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill();
  },
};
T.taxi = {
  name: '택시', W: 58, fixed: ['#ffc928', '#ff8a1e', '#f2f2f2'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 36, ws: 18, roof: 34, rear: 14 });
    rr(g, W * 0.28, p.yRoof + 10, W * 0.44, 12, 3); g.fillStyle = '#222'; g.fill();
    rr(g, W * 0.3, p.yRoof + 11, W * 0.4, 10, 2); g.fillStyle = '#ffeb6b'; g.fill();
    text(g, 'TAXI', W / 2, p.yRoof + 16, 6.5, '#222', 0);
    g.fillStyle = '#111';
    for (let i = 0; i < 6; i++) if (i % 2 === 0) { g.fillRect(0.5, p.yRoof + i * 6, 2, 6); g.fillRect(W - 2.5, p.yRoof + i * 6, 2, 6); }
  },
};
T.police = {
  name: '경찰차', W: 58, fixed: ['#f4f6f8', '#1f3b73'], draw: (g, W, c) => {
    const dark = c === '#1f3b73';
    const p = passenger(g, W, c, { hood: 36, ws: 18, roof: 34, rear: 14, roofColor: dark ? '#f4f6f8' : '#f4f6f8' });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, W * 0.3); g.clip();
    g.fillStyle = dark ? '#f4f6f8' : '#1f3b73';
    g.fillRect(0, p.yHood + 6, W, 7); g.fillRect(0, 18, W, 7);
    g.restore();
    text(g, 'POLICE', W / 2, p.yHood + 22, 7, dark ? '#f4f6f8' : '#1f3b73');
    lightbar(g, W, p.yRoof + 14);
  },
};
T.ambulance = {
  name: '구급차', W: 62, fixed: ['#f6f8fa', '#fff3a8'], draw: (g, W, c) => {
    passenger(g, W, c, { hood: 16, ws: 18, roof: 88, rear: 8, r: 12, ax2: 0.18, ax1: 0.8 });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 12); g.clip();
    g.fillStyle = '#e0262b'; g.fillRect(0, 60, 3.5, 70); g.fillRect(W - 3.5, 60, 3.5, 70);
    g.restore();
    cross(g, W / 2, 50, 20, '#e0262b');
    text(g, '119', W / 2, 78, 10, '#e0262b');
    lightbar(g, W, 94, ['#ff2a2a', '#ff2a2a']);
  },
};
T.fire = {
  name: '소방차', W: 62, fixed: ['#e0262b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.16, H * 0.36, H * 0.8], { tw: 9, tl: 24 });
    paint(g, 0, 6, W, H - 44, 6, c, { shadow: true });
    cab(g, W, c, { len: 36, y: H - 40 });
    lightbar(g, W, H - 38, ['#ff2a2a', '#ff2a2a']);
    // 사다리
    rr(g, W * 0.2, 4, W * 0.6, H - 52, 2); g.fillStyle = '#c9ced6'; g.fill();
    rr(g, W * 0.24, 6, W * 0.52, H - 56, 1); g.fillStyle = shade(c, -0.25); g.fill();
    g.fillStyle = '#dfe3e8';
    for (let y = 9; y < H - 50; y += 6) g.fillRect(W * 0.24, y, W * 0.52, 1.8);
    // 장비함
    for (let y = 14; y < H - 50; y += 22) { rr(g, 2, y, 7, 18, 1.5); g.fillStyle = '#b81d22'; g.fill(); rr(g, W - 9, y, 7, 18, 1.5); g.fill(); }
    g.save(); rr(g, 0, 6, W, H - 44, 6); g.clip(); g.fillStyle = '#ffd23f'; g.fillRect(0, H - 48, W, 3); g.restore();
  },
};
T.ladder = {
  name: '사다리차', W: 62, fixed: ['#ffb300', '#e0262b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.16, H * 0.34, H * 0.8], { tw: 9, tl: 24 });
    paint(g, 0, 6, W, H - 44, 6, '#8a8f98', { shadow: true });
    cab(g, W, c, { len: 36, y: H - 40 });
    circle(g, W / 2, 34, 14); g.fillStyle = '#555'; g.fill(); circle(g, W / 2, 34, 9); g.fillStyle = c; g.fill();
    // 긴 사다리 (앞쪽으로)
    g.save(); g.translate(W / 2, 34); g.rotate(-0.02);
    rr(g, -9, -6, 18, 104, 2); g.fillStyle = shade(c, 0.1); g.fill();
    g.fillStyle = shade(c, -0.35); for (let y = 0; y < 96; y += 6) g.fillRect(-7, y, 14, 1.6);
    g.restore();
    rr(g, W / 2 - 12, 128, 24, 8, 2); g.fillStyle = '#ddd'; g.fill();          // 바스켓
  },
};
function bus(g, W, c, o = {}) {
  const H = VEH_LEN;
  wheels(g, W, [H * 0.2, H * 0.8], { tw: 8, tl: 20, out: 1.5 });
  paint(g, 0, 2, W, H - 4, 9, c, { shadow: true });
  glass(g, () => trap(g, 5, W - 5, H - 22, 3, W - 3, H - 9), 3, H - 22, W - 6, 13);
  glass(g, () => rr(g, 5, 4, W - 10, 6, 2), 5, 4, W - 10, 6);
  // 지붕
  rr(g, 5, 13, W - 10, H - 38, 4);
  const rg = g.createLinearGradient(5, 0, W - 5, 0);
  rg.addColorStop(0, shade(o.roof ?? '#e8eaee', -0.15)); rg.addColorStop(0.45, o.roof ?? '#f6f7f9'); rg.addColorStop(1, shade(o.roof ?? '#e8eaee', -0.25));
  g.fillStyle = rg; g.fill();
  // 에어컨, 환기구
  rr(g, W * 0.22, 40, W * 0.56, 26, 4); g.fillStyle = '#c4c9d1'; g.fill();
  for (let y = 44; y < 64; y += 4) line(g, W * 0.27, y, W * 0.73, y, 'rgba(0,0,0,0.2)');
  rr(g, W * 0.32, 82, W * 0.36, 12, 2); g.fillStyle = '#9aa1ab'; g.fill();
  // 옆 창문 줄
  for (let y = 16; y < H - 30; y += 14) {
    glass(g, () => rr(g, 1.5, y, 3, 11, 1), 1.5, y, 3, 11);
    glass(g, () => rr(g, W - 4.5, y, 3, 11, 1), W - 4.5, y, 3, 11);
  }
  headlights(g, W, H - 8, { w: 9, h: 4 });
  taillights(g, W, 11, { w: 7, h: 3 });
  mirrors(g, W, H - 14, c);
}
T.bus = {
  name: '버스', W: 58, fixed: ['#2f9e57', '#2c6fd6', '#e0262b'], draw: (g, W, c) => {
    bus(g, W, c);
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 9); g.clip(); g.fillStyle = '#fff'; g.globalAlpha = 0.6; g.fillRect(0, 100, W, 3); g.restore();
  },
};
T.schoolbus = {
  name: '스쿨버스', W: 58, fixed: ['#ffc928'], draw: (g, W, c) => {
    bus(g, W, c, { roof: '#ffe07a' });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 9); g.clip(); g.fillStyle = '#222'; g.fillRect(0, 108, W, 2.5); g.fillRect(0, 22, W, 2.5); g.restore();
    // 정지 표지판
    rr(g, -5, 104, 6, 10, 2); g.fillStyle = '#e0262b'; g.fill();
  },
};
T.minibus = {
  name: '미니버스', W: 62, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 18, ws: 18, roof: 82, rear: 12, r: 14, roofColor: '#f2f3f5', ax2: 0.2 });
    rr(g, W * 0.26, 44, W * 0.48, 22, 4); g.fillStyle = '#c4c9d1'; g.fill();
    for (let y = 48; y < 64; y += 4) line(g, W * 0.3, y, W * 0.7, y, 'rgba(0,0,0,0.2)');
  },
};
T.truck = {
  name: '트럭', W: 62, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    // 짐칸 상자
    paint(g, 1, 3, W - 2, H - 46, 3, o.box ?? '#f2f3f5', { shadow: true });
    for (let y = 12; y < H - 46; y += 10) line(g, 4, y, W - 4, y, 'rgba(0,0,0,0.1)');
    g.save(); g.fillStyle = c; g.fillRect(4, 40, W - 8, 16); g.restore();
    text(g, o.label ?? '택배', W / 2, 48, 9, '#fff', -Math.PI / 2);
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.dump = {
  name: '덤프트럭', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 10, tl: 23 });
    paint(g, 0, 3, W, H - 46, 4, shade(c, -0.15), { shadow: true });
    rr(g, 5, 8, W - 10, H - 58, 3); g.fillStyle = '#8a6a44'; g.fill();
    // 모래 더미
    for (let i = 0; i < 26; i++) {
      const x = 8 + ((i * 37) % (W - 16)), y = 12 + ((i * 53) % (H - 66));
      circle(g, x, y, 3 + (i % 4)); g.fillStyle = i % 3 ? '#c9a46c' : '#b08850'; g.fill();
    }
    for (let x = 3; x < W; x += 9) line(g, x, 4, x, 8, 'rgba(0,0,0,0.3)', 2);
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.mixer = {
  name: '레미콘', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 6, 4, W - 12, H - 46, 4, '#8a8f98', { shadow: true });
    // 드럼
    g.save();
    g.beginPath(); g.ellipse(W / 2, 46, W * 0.46, 42, 0, 0, Math.PI * 2);
    const dg = g.createLinearGradient(0, 0, W, 0);
    dg.addColorStop(0, '#9aa0a8'); dg.addColorStop(0.45, '#f1f3f5'); dg.addColorStop(1, '#7c838c');
    g.fillStyle = dg; g.fill(); g.clip();
    g.strokeStyle = c; g.lineWidth = 7;
    for (let k = -60; k < 120; k += 18) { g.beginPath(); g.moveTo(-10, k); g.lineTo(W + 10, k + 30); g.stroke(); }
    g.restore();
    g.beginPath(); g.ellipse(W / 2, 46, W * 0.46, 42, 0, 0, Math.PI * 2); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.tanker = {
  name: '탱크로리', W: 60, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.28, H * 0.8], { tw: 9, tl: 21 });
    paint(g, 2, 3, W - 4, H - 46, (W - 4) / 2, '#dfe3e8', { shadow: true, metal: true });
    g.save(); rr(g, 2, 3, W - 4, H - 46, (W - 4) / 2); g.clip(); g.fillStyle = c; g.fillRect(0, 44, W, 10); g.restore();
    [20, 60].forEach(y => { circle(g, W / 2, y, 6); g.fillStyle = '#9aa0a8'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#555'; g.stroke(); });
    line(g, W / 2, 8, W / 2, H - 48, 'rgba(0,0,0,0.25)', 1.5);
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.garbage = {
  name: '청소차', W: 62, fixed: ['#2f9e57', '#f2f3f5'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 0, 3, W, H - 46, 8, c === '#f2f3f5' ? '#2f9e57' : '#f2f3f5', { shadow: true });
    for (let y = 10; y < H - 48; y += 8) line(g, 4, y, W - 4, y, 'rgba(0,0,0,0.18)', 2);
    rr(g, 6, 3, W - 12, 12, 3); g.fillStyle = '#555'; g.fill();
    text(g, '♻', W / 2, 52, 16, c === '#f2f3f5' ? '#fff' : '#2f9e57');
    cab(g, W, c, { len: 38, y: H - 42 });
    lightbar(g, W, H - 42, ['#ffb300', '#ffb300']);
  },
};
T.tow = {
  name: '견인차', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.8], { tw: 9, tl: 24 });
    paint(g, 0, 18, W, H - 60, 6, shade(c, -0.1), { shadow: true });
    rr(g, 6, 22, W - 12, H - 68, 3); g.fillStyle = '#3a3a3f'; g.fill();
    // 견인 붐 + 고리
    rr(g, W / 2 - 4, 2, 8, 70, 2); g.fillStyle = '#ffb300'; g.fill();
    for (let y = 6; y < 70; y += 8) line(g, W / 2 - 4, y, W / 2 + 4, y + 4, 'rgba(0,0,0,0.4)', 1.5);
    circle(g, W / 2, 4, 4); g.fillStyle = '#333'; g.fill();
    cab(g, W, c, { len: 40, y: H - 44 });
    lightbar(g, W, H - 44, ['#ffb300', '#ffb300']);
  },
};
T.crane = {
  name: '크레인', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.62, H * 0.84], { tw: 9, tl: 18 });
    paint(g, 0, 4, W, H - 8, 5, '#5b6068', { shadow: true });
    cab(g, W, c, { len: 30, y: H - 34 });
    circle(g, W / 2, 46, 18); g.fillStyle = '#3a3d42'; g.fill();
    paint(g, W * 0.18, 28, W * 0.64, 36, 5, c);
    // 붐 (앞쪽으로 길게)
    rr(g, W / 2 - 6, 32, 12, 96, 3); g.fillStyle = shade(c, 0.15); g.fill();
    rr(g, W / 2 - 6, 32, 12, 96, 3); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    for (let y = 40; y < 126; y += 10) line(g, W / 2 - 6, y, W / 2 + 6, y + 8, 'rgba(0,0,0,0.3)', 1.2);
    circle(g, W / 2, 130, 4); g.fillStyle = '#333'; g.fill();
  },
};
function tracks(g, W, H) {
  [0, W - 14].forEach(x => {
    rr(g, x - 2, 4, 16, H - 8, 6); g.fillStyle = '#1d1d20'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5;
    for (let y = 8; y < H - 6; y += 5) { g.beginPath(); g.moveTo(x - 1, y); g.lineTo(x + 13, y); g.stroke(); }
  });
}
T.excavator = {
  name: '포클레인', W: 64, fixed: ['#ffb300'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tracks(g, W, H * 0.7);
    paint(g, 8, 8, W - 16, 74, 10, c, { shadow: true });
    rr(g, 10, 10, W - 20, 18, 6); g.fillStyle = '#444'; g.fill();            // 엔진 덮개
    for (let x = 14; x < W - 14; x += 5) line(g, x, 13, x, 25, 'rgba(255,255,255,0.15)');
    glass(g, () => rr(g, W * 0.52, 44, W * 0.3, 28, 4), W * 0.52, 44, W * 0.3, 28);
    // 붐 + 버킷 (앞쪽)
    g.save(); g.translate(W * 0.34, 72);
    rr(g, -6, 0, 12, 46, 3); g.fillStyle = shade(c, -0.05); g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    rr(g, -12, 44, 24, 16, 4); g.fillStyle = '#5a5d63'; g.fill();
    g.fillStyle = '#ccc'; for (let x = -10; x < 12; x += 5) g.fillRect(x, 58, 3, 4);
    g.restore();
  },
};
T.dozer = {
  name: '불도저', W: 64, fixed: ['#ffb300'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tracks(g, W, H * 0.82);
    paint(g, 10, 12, W - 20, 90, 8, c, { shadow: true });
    rr(g, 14, 16, W - 28, 30, 5); g.fillStyle = '#3a3a3f'; g.fill();
    glass(g, () => rr(g, 16, 56, W - 32, 24, 4), 16, 56, W - 32, 24);
    // 앞 삽날
    rr(g, -2, 116, W + 4, 16, 3);
    const bg = g.createLinearGradient(0, 116, 0, 132); bg.addColorStop(0, '#d5d8dd'); bg.addColorStop(1, '#6d7178');
    g.fillStyle = bg; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    rr(g, 12, 102, 6, 16, 2); g.fillStyle = '#555'; g.fill(); rr(g, W - 18, 102, 6, 16, 2); g.fill();
  },
};
T.forklift = {
  name: '지게차', W: 56, fixed: ['#ff8a1e', '#ffc928'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.3, H * 0.66], { tw: 10, tl: 20, out: 1 });
    paint(g, 4, 18, W - 8, 74, 10, c, { shadow: true });
    rr(g, 8, 20, W - 16, 18, 5); g.fillStyle = '#3a3a3f'; g.fill();          // 무게추
    rr(g, 10, 44, W - 20, 34, 3); g.lineWidth = 2.5; g.strokeStyle = '#222'; g.stroke(); // 지붕 프레임
    line(g, 10, 61, W - 10, 61, '#222', 2);
    // 마스트 + 포크
    rr(g, 6, 92, W - 12, 8, 2); g.fillStyle = '#555'; g.fill();
    rr(g, W * 0.24, 100, 7, 36, 1.5); g.fillStyle = '#9aa0a8'; g.fill();
    rr(g, W * 0.76 - 7, 100, 7, 36, 1.5); g.fill();
  },
};
T.tractor = {
  name: '트랙터', W: 64, fixed: ['#2f9e57', '#e0262b', '#2c6fd6'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -2, 10, 16, 40); tire(g, W - 14, 10, 16, 40);                    // 큰 뒷바퀴
    tire(g, 6, 104, 9, 22); tire(g, W - 15, 104, 9, 22);                      // 작은 앞바퀴
    paint(g, W * 0.24, 20, W * 0.52, 112, 10, c, { shadow: true });
    rr(g, W * 0.3, 26, W * 0.4, 26, 6); g.fillStyle = '#333'; g.fill();       // 좌석
    rr(g, W * 0.36, 30, W * 0.28, 12, 4); g.fillStyle = '#5a4a3a'; g.fill();
    circle(g, W / 2, 58, 6); g.fillStyle = '#222'; g.fill();
    for (let y = 70; y < 126; y += 5) line(g, W * 0.3, y, W * 0.7, y, 'rgba(0,0,0,0.2)');
    rr(g, W * 0.46, 64, 5, 10, 2); g.fillStyle = '#444'; g.fill();           // 굴뚝
    headlights(g, W * 0.52, H - 12, { w: 6, h: 4, inset: 2 });
  },
};
T.f1 = {
  name: '경주차', W: 62, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    tire(g, 0, 14, 13, 26); tire(g, W - 13, 14, 13, 26);
    tire(g, 2, 96, 11, 22); tire(g, W - 13, 96, 11, 22);
    // 앞·뒤 날개
    rr(g, 2, 124, W - 4, 9, 2); g.fillStyle = shade(c, -0.2); g.fill();
    rr(g, 6, 4, W - 12, 10, 2); g.fill();
    rr(g, 6, 4, W - 12, 3, 1); g.fillStyle = '#222'; g.fill();
    // 몸통
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.beginPath();
    g.moveTo(W / 2 - 5, 134); g.lineTo(W / 2 + 5, 134); g.lineTo(W / 2 + 9, 84); g.lineTo(W / 2 + 18, 64);
    g.lineTo(W / 2 + 16, 20); g.lineTo(W / 2 - 16, 20); g.lineTo(W / 2 - 18, 64); g.lineTo(W / 2 - 9, 84); g.closePath();
    const bg = g.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, shade(c, -0.4)); bg.addColorStop(0.45, shade(c, 0.2)); bg.addColorStop(1, shade(c, -0.45));
    g.fillStyle = bg; g.fill();
    g.restore();
    if (o.stripe) { g.fillStyle = o.stripe; g.fillRect(W / 2 - 2, 24, 4, 108); }
    circle(g, W / 2, 62, 8); g.fillStyle = '#ffffff'; g.fill();                 // 헬멧
    circle(g, W / 2, 62, 8); g.lineWidth = 2; g.strokeStyle = o.stripe ?? '#222'; g.stroke();
    rr(g, W / 2 - 6, 64, 12, 4, 2); g.fillStyle = '#223'; g.fill();
    circle(g, W / 2, 36, 7); g.fillStyle = '#fff'; g.fill();
    text(g, String(o.num ?? 7), W / 2, 36.5, 9, '#111');
  },
};
T.kart = {
  name: '카트', W: 58, draw: (g, W, c) => {
    tire(g, 0, 22, 12, 20); tire(g, W - 12, 22, 12, 20);
    tire(g, 2, 98, 10, 18); tire(g, W - 12, 98, 10, 18);
    rr(g, 10, 14, W - 20, 112, 8); g.fillStyle = '#333'; g.fill();
    paint(g, 14, 92, W - 28, 36, 8, c, { shadow: true });
    paint(g, 12, 18, W - 24, 18, 5, c);
    circle(g, W / 2, 62, 10); g.fillStyle = shade(c, 0.4); g.fill(); g.lineWidth = 2; g.strokeStyle = '#222'; g.stroke();
    rr(g, W / 2 - 7, 64, 14, 4, 2); g.fillStyle = '#223'; g.fill();
    circle(g, W / 2, 84, 6); g.fillStyle = '#222'; g.fill();
  },
};
T.icecream = {
  name: '아이스크림차', W: 60, fixed: ['#ffb6d5', '#a8e6ff', '#fff3a8'], draw: (g, W, c) => {
    passenger(g, W, c, { hood: 16, ws: 18, roof: 88, rear: 10, r: 14, roofColor: '#ffffff', ax2: 0.18, ax1: 0.8 });
    // 지붕 위 아이스크림
    g.save(); g.translate(W / 2, 62);
    g.beginPath(); g.moveTo(-9, 2); g.lineTo(9, 2); g.lineTo(0, 26); g.closePath(); g.fillStyle = '#d9a35b'; g.fill();
    g.strokeStyle = 'rgba(120,70,20,0.5)'; g.lineWidth = 1; for (let k = -6; k < 8; k += 4) { g.beginPath(); g.moveTo(k, 2); g.lineTo(k / 3, 20); g.stroke(); }
    circle(g, 0, -4, 11); g.fillStyle = '#ff7eb6'; g.fill();
    circle(g, -4, -14, 8); g.fillStyle = '#fff6e0'; g.fill();
    circle(g, 5, -12, 7); g.fillStyle = '#8b5a3c'; g.fill();
    circle(g, 0, -22, 3); g.fillStyle = '#e0262b'; g.fill();
    g.restore();
    // 차양 줄무늬
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 14); g.clip();
    for (let y = 20; y < 110; y += 10) { g.fillStyle = (y / 10) % 2 ? '#ffffff' : '#ff7eb6'; g.fillRect(0, y, 3, 10); g.fillRect(W - 3, y, 3, 10); }
    g.restore();
  },
};
T.camper = {
  name: '캠핑카', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.32, H * 0.82], { tw: 8, tl: 20 });
    paint(g, 0, 2, W, H - 4, 12, '#f4f1ea', { shadow: true });
    glass(g, () => trap(g, 6, W - 6, H - 24, 3, W - 3, H - 10), 3, H - 24, W - 6, 14);
    g.save(); rr(g, 0, 2, W, H - 4, 12); g.clip(); g.fillStyle = c; g.fillRect(0, 70, W, 6); g.fillRect(0, 80, W, 3); g.restore();
    rr(g, W * 0.2, 16, W * 0.6, 24, 3); g.fillStyle = '#d5d2ca'; g.fill();   // 루프 박스
    glass(g, () => rr(g, W * 0.3, 48, W * 0.4, 14, 3), W * 0.3, 48, W * 0.4, 14); // 선루프
    rr(g, 8, 92, W - 16, 10, 2); g.fillStyle = '#bfbbb0'; g.fill();
    for (let x = 10; x < W - 10; x += 6) line(g, x, 92, x, 102, 'rgba(0,0,0,0.15)');
    headlights(g, W, H - 9, { w: 10, h: 4 });
    taillights(g, W, 4);
    mirrors(g, W, H - 18, '#f4f1ea');
  },
};
T.post = {
  name: '우체국차', W: 60, fixed: ['#e0262b'], draw: (g, W, c) => {
    passenger(g, W, c, { hood: 16, ws: 18, roof: 88, rear: 10, r: 12, roofColor: '#f2f3f5', ax2: 0.18, ax1: 0.8 });
    // 편지 봉투
    rr(g, W / 2 - 12, 50, 24, 16, 2); g.fillStyle = '#fff'; g.fill();
    g.beginPath(); g.moveTo(W / 2 - 12, 50); g.lineTo(W / 2, 59); g.lineTo(W / 2 + 12, 50); g.strokeStyle = '#e0262b'; g.lineWidth = 1.5; g.stroke();
  },
};
T.moto = {
  name: '오토바이', W: 30, draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, W / 2 - 5, 6, 10, 30); tire(g, W / 2 - 5, H - 36, 10, 30);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    rr(g, W / 2 - 9, 30, 18, 80, 8); g.fillStyle = c; g.fill(); g.restore();
    paint(g, W / 2 - 9, 30, 18, 80, 8, c);
    rr(g, 0, 100, W, 4, 2); g.fillStyle = '#333'; g.fill();                  // 핸들
    circle(g, W / 2, 80, 9); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = shade(c, -0.3); g.stroke();
    rr(g, W / 2 - 6, 83, 12, 4, 2); g.fillStyle = '#223'; g.fill();
    rr(g, W / 2 - 12, 56, 24, 18, 7); g.fillStyle = '#334'; g.fill();         // 라이더 어깨
    headlights(g, W, H - 30, { w: 8, h: 4, inset: W / 2 - 4 });
  },
};
T.roller = {
  name: '롤러', W: 62, fixed: ['#ffb300', '#ff8a1e'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 앞 롤러 드럼
    rr(g, 2, 104, W - 4, 30, 8);
    const dg = g.createLinearGradient(0, 104, 0, 134); dg.addColorStop(0, '#6d7178'); dg.addColorStop(0.45, '#d5d8dd'); dg.addColorStop(1, '#5a5e66');
    g.fillStyle = dg; g.fill();
    tire(g, -1, 14, 14, 30); tire(g, W - 13, 14, 14, 30);
    paint(g, 8, 8, W - 16, 96, 10, c, { shadow: true });
    rr(g, 12, 12, W - 24, 26, 5); g.fillStyle = '#3a3a3f'; g.fill();
    rr(g, 14, 46, W - 28, 30, 4); g.lineWidth = 2.5; g.strokeStyle = '#222'; g.stroke();
    rr(g, 18, 52, W - 36, 14, 4); g.fillStyle = '#5a4a3a'; g.fill();
  },
};


// ── 추가 차종 ──────────────────────────────────────────────
function scaledPassenger(g, x, y, k, W, c, o) {
  g.save(); g.translate(x, y); g.scale(k, k); passenger(g, W, c, o); g.restore();
}
function vanBody(g, W, c, o = {}) {
  return passenger(g, W, c, { hood: 16, ws: 18, roof: 88, rear: 10, r: 12, ax2: 0.18, ax1: 0.8, ...o });
}
function awning(g, W, a, b, y0 = 20, y1 = 112) {
  g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 12); g.clip();
  for (let y = y0, k = 0; y < y1; y += 9, k++) { g.fillStyle = k % 2 ? a : b; g.fillRect(0, y, 4, 9); g.fillRect(W - 4, y, 4, 9); }
  g.restore();
}

T.beetle = {
  name: '딱정벌레차', W: 62, draw: (g, W, c) => {
    // 둥근 펜더
    [[0.22], [0.78]].forEach(([k]) => {
      const y = VEH_LEN * k;
      g.beginPath(); g.ellipse(4, y, 8, 15, 0, 0, Math.PI * 2); g.ellipse(W - 4, y, 8, 15, 0, 0, Math.PI * 2);
      g.fillStyle = shade(c, -0.25); g.fill();
    });
    passenger(g, W, c, { hood: 34, ws: 18, roof: 38, rear: 16, r: 28, tw: 9, tl: 20 });
    for (let x = W * 0.3; x < W * 0.72; x += 5) line(g, x, 9, x, 15, 'rgba(0,0,0,0.3)', 1.5);   // 뒤 엔진 통풍구
  },
};
T.muscle = {
  name: '머슬카', W: 62, draw: (g, W, c, o) => {
    const p = passenger(g, W, c, { hood: 50, ws: 18, roof: 26, rear: 14, r: 12, tw: 10, tl: 26, metal: true });
    stripes(g, W, o.stripe ?? '#ffffff');
    rr(g, W * 0.36, p.yHood + 10, W * 0.28, 20, 3); g.fillStyle = shade(c, -0.5); g.fill();      // 후드 스쿠프
    rr(g, W * 0.39, p.yHood + 12, W * 0.22, 5, 2); g.fillStyle = '#111'; g.fill();
  },
};
T.rally = {
  name: '랠리카', W: 60, draw: (g, W, c, o) => {
    const p = passenger(g, W, c, { hood: 32, ws: 18, roof: 46, rear: 14, ax2: 0.2, tw: 9, tl: 24 });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, W * 0.3); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.moveTo(0, 30); g.lineTo(W, 60); g.lineTo(W, 72); g.lineTo(0, 42); g.closePath(); g.fill();
    g.restore();
    circle(g, W / 2, p.yRoof + 20, 9); g.fillStyle = '#fff'; g.fill();
    text(g, String(o.num ?? 3), W / 2, p.yRoof + 20.5, 11, '#111');
    [W * 0.2, W * 0.4, W * 0.6, W * 0.8].forEach(x => { circle(g, x, VEH_LEN - 3, 3.2); g.fillStyle = '#fffbe0'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#333'; g.stroke(); });
  },
};
T.monster = {
  name: '몬스터트럭', W: 72, draw: (g, W, c) => {
    const H = VEH_LEN;
    [0.2, 0.8].forEach(k => { tire(g, -5, H * k - 22, 18, 44); tire(g, W - 13, H * k - 22, 18, 44); });
    // 서스펜션
    g.strokeStyle = '#666'; g.lineWidth = 3;
    [0.2, 0.8].forEach(k => { line(g, 10, H * k, W - 10, H * k, '#555', 3); });
    scaledPassenger(g, 10, 4, 0.94, (W - 20) / 0.94, c, { hood: 30, ws: 14, roof: 24, rear: 8, r: 10, tw: 0.01, tl: 0.01 });
    rr(g, 16, 10, W - 32, 34, 3); g.fillStyle = shade(c, -0.45); g.fill();                    // 짐칸
    for (let y = 16; y < 42; y += 6) line(g, 18, y, W - 18, y, 'rgba(255,255,255,0.12)', 1.5);
  },
};
T.buggy = {
  name: '버기카', W: 64, draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -2, 12, 15, 34); tire(g, W - 13, 12, 15, 34);
    tire(g, 2, 96, 12, 26); tire(g, W - 14, 96, 12, 26);
    rr(g, 12, 14, W - 24, 110, 10); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill();
    g.strokeStyle = c; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(14, 124); g.lineTo(12, 60); g.lineTo(20, 22); g.lineTo(W - 20, 22); g.lineTo(W - 12, 60); g.lineTo(W - 14, 124); g.closePath(); g.stroke();
    line(g, 12, 60, W - 12, 60, c, 4); line(g, 20, 86, W - 20, 86, c, 3);
    rr(g, W * 0.18, 64, W * 0.28, 20, 5); g.fillStyle = '#333'; g.fill();
    rr(g, W * 0.54, 64, W * 0.28, 20, 5); g.fill();
    rr(g, 22, 26, W - 44, 26, 4); g.fillStyle = '#555'; g.fill();                               // 엔진
    for (let x = 26; x < W - 24; x += 5) line(g, x, 30, x, 48, 'rgba(255,255,255,0.2)');
    headlights(g, W, H - 16, { w: 8, h: 6, inset: 14 });
  },
};
T.golfcart = {
  name: '골프카트', W: 58, fixed: ['#f4f6f8', '#2e7d32', '#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.24, H * 0.76], { tw: 8, tl: 18 });
    paint(g, 4, 14, W - 8, H - 26, 12, '#f2f2ee', { shadow: true });
    rr(g, 10, 22, W - 20, 30, 4); g.fillStyle = '#5a4a3a'; g.fill();                           // 골프백 칸
    circle(g, W * 0.35, 36, 6); g.fillStyle = '#e53935'; g.fill(); circle(g, W * 0.62, 36, 6); g.fillStyle = '#1e63d0'; g.fill();
    paint(g, 1, 52, W - 2, 62, 8, c);                                                            // 지붕
    rr(g, 6, 56, W - 12, 6, 3); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill();
    glass(g, () => rr(g, 6, 116, W - 12, 8, 3), 6, 116, W - 12, 8);
    headlights(g, W, H - 10, { w: 8, h: 4, inset: 8 });
  },
};
T.tuktuk = {
  name: '툭툭', W: 58, fixed: ['#fdd835', '#2e7d32', '#e53935', '#1e63d0'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -1, 18, 9, 22); tire(g, W - 8, 18, 9, 22);
    tire(g, W / 2 - 5, H - 30, 10, 24);
    paint(g, 4, 8, W - 8, 92, 14, c, { shadow: true });
    paint(g, W * 0.2, 94, W * 0.6, 36, 12, c);
    rr(g, 2, 12, W - 4, 80, 12); g.fillStyle = '#1d1d1f'; g.fill();                            // 천막 지붕
    rr(g, 6, 16, W - 12, 72, 10); g.fillStyle = shade(c, 0.1); g.fill();
    for (let y = 22; y < 84; y += 10) line(g, 8, y, W - 8, y, 'rgba(0,0,0,0.15)');
    rr(g, W / 2 - 3, 100, 6, 18, 2); g.fillStyle = '#333'; g.fill();                          // 핸들
    headlights(g, W, H - 14, { w: 10, h: 6, inset: W / 2 - 5 });
  },
};
T.scooter = {
  name: '스쿠터', W: 36, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    tire(g, W / 2 - 4, 10, 8, 24); tire(g, W / 2 - 4, H - 34, 8, 24);
    paint(g, W / 2 - 11, 24, 22, 92, 10, c, { shadow: true });
    rr(g, W / 2 - 13, 96, 26, 14, 6); g.fillStyle = shade(c, -0.2); g.fill();                 // 앞 방패
    rr(g, 0, 108, W, 4, 2); g.fillStyle = '#333'; g.fill();
    rr(g, W / 2 - 8, 40, 16, 26, 6); g.fillStyle = '#2b2b2b'; g.fill();                       // 안장
    if (o.box) { paint(g, W / 2 - 14, 8, 28, 26, 4, '#e53935'); text(g, '배달', W / 2, 21, 8, '#fff'); }
    circle(g, W / 2, 76, 8); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2; g.strokeStyle = shade(c, -0.3); g.stroke();
    headlights(g, W, H - 28, { w: 8, h: 4, inset: W / 2 - 4 });
  },
};
T.carrier = {
  name: '카캐리어', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.1, H * 0.24, H * 0.82], { tw: 8, tl: 18 });
    rr(g, 3, 2, W - 6, H - 40, 4); g.fillStyle = '#6d7178'; g.fill();
    rr(g, 3, 2, W - 6, H - 40, 4); g.lineWidth = 1.5; g.strokeStyle = '#3d4047'; g.stroke();
    for (let y = 6; y < H - 40; y += 8) line(g, 5, y, W - 5, y, 'rgba(255,255,255,0.15)');
    const minis = ['#e53935', '#1e63d0', '#fdd835'];
    minis.forEach((mc, i) => scaledPassenger(g, 10, 4 + i * 31, 0.21, (W - 20) / 0.21, mc, { tw: 0.01, tl: 0.01 }));
    cab(g, W, c, { len: 36, y: H - 40 });
  },
};
T.logtruck = {
  name: '통나무트럭', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    rr(g, 2, 3, W - 4, H - 46, 3); g.fillStyle = '#4a4d54'; g.fill();
    for (let i = 0; i < 5; i++) {
      const x = 6 + i * (W - 12) / 5, w = (W - 12) / 5 - 1;
      rr(g, x, 4, w, H - 50, w / 2);
      const lg = g.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, '#6b4226'); lg.addColorStop(0.5, '#a06a3e'); lg.addColorStop(1, '#5a3620');
      g.fillStyle = lg; g.fill();
      circle(g, x + w / 2, 8, w / 2 - 1); g.fillStyle = '#e2b47c'; g.fill();
      circle(g, x + w / 2, 8, w / 4); g.lineWidth = 0.8; g.strokeStyle = '#8a5a30'; g.stroke();
    }
    [26, 60].forEach(y => line(g, 2, y, W - 2, y, '#222', 2.5));
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.container = {
  name: '컨테이너트럭', W: 62, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.1, H * 0.24, H * 0.82], { tw: 9, tl: 18 });
    paint(g, 1, 2, W - 2, H - 42, 2, o.box ?? '#1e63d0', { shadow: true });
    for (let x = 6; x < W - 4; x += 5) line(g, x, 4, x, H - 42, 'rgba(0,0,0,0.18)', 1.5);
    rr(g, W / 2 - 14, 40, 28, 14, 2); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
    text(g, 'BOX', W / 2, 47.5, 8, '#333');
    cab(g, W, c, { len: 36, y: H - 40 });
  },
};
T.snowplow = {
  name: '제설차', W: 64, fixed: ['#fb8c00', '#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.68], { tw: 9, tl: 20 });
    paint(g, 3, 4, W - 6, H - 62, 4, '#6d7178', { shadow: true });
    rr(g, 8, 8, W - 16, H - 72, 3); g.fillStyle = '#e8eef5'; g.fill();                         // 염화칼슘
    for (let i = 0; i < 30; i++) { circle(g, 10 + (i * 37) % (W - 20), 12 + (i * 23) % (H - 80), 1.5); g.fillStyle = '#b8c4d0'; g.fill(); }
    cab(g, W, c, { len: 34, y: H - 58 });
    lightbar(g, W, H - 58, ['#ffb300', '#ffb300']);
    // 앞 V자 날
    g.beginPath(); g.moveTo(-4, H - 14); g.lineTo(W / 2, H - 2); g.lineTo(W + 4, H - 14); g.lineTo(W + 4, H - 22); g.lineTo(W / 2, H - 12); g.lineTo(-4, H - 22); g.closePath();
    const bg = g.createLinearGradient(0, H - 22, 0, H); bg.addColorStop(0, '#ffd24d'); bg.addColorStop(1, '#c98a00');
    g.fillStyle = bg; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    for (let x = 4; x < W; x += 10) line(g, x, H - 18 + Math.abs(x - W / 2) * -0.25, x + 5, H - 16 + Math.abs(x - W / 2) * -0.25, '#222', 2);
  },
};
T.sweeper = {
  name: '도로청소차', W: 60, fixed: ['#f4f6f8', '#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.66], { tw: 9, tl: 22 });
    paint(g, 4, 6, W - 8, 92, 14, c, { shadow: true });
    rr(g, 10, 12, W - 20, 40, 6); g.fillStyle = shade(c, -0.15); g.fill();
    text(g, '청소', W / 2, 32, 10, c === '#f4f6f8' ? '#2e7d32' : '#fff', -Math.PI / 2);
    glass(g, () => rr(g, 8, 80, W - 16, 14, 4), 8, 80, W - 16, 14);
    // 회전 브러시
    [12, W - 12].forEach(x => {
      circle(g, x, H - 18, 14); g.fillStyle = '#3b3b3b'; g.fill();
      g.strokeStyle = '#ffd24d'; g.lineWidth = 1.2;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) { g.beginPath(); g.moveTo(x, H - 18); g.lineTo(x + Math.cos(a) * 14, H - 18 + Math.sin(a) * 14); g.stroke(); }
    });
    lightbar(g, W, 58, ['#ffb300', '#ffb300']);
  },
};
T.tram = {
  name: '트램', W: 52, fixed: ['#e53935', '#2e7d32', '#1e63d0'], draw: (g, W, c) => {
    const H = VEH_LEN;
    paint(g, 0, 2, W, H - 4, 14, c, { shadow: true });
    glass(g, () => trap(g, 6, W - 6, H - 20, 3, W - 3, H - 6), 3, H - 20, W - 6, 14);
    glass(g, () => trap(g, 3, W - 3, 6, 6, W - 6, 20), 3, 6, W - 6, 14);
    rr(g, 6, 22, W - 12, H - 44, 4); g.fillStyle = '#f2f3f5'; g.fill();
    for (let y = 24; y < H - 24; y += 12) { glass(g, () => rr(g, 1, y, 3, 9, 1), 1, y, 3, 9); glass(g, () => rr(g, W - 4, y, 3, 9, 1), W - 4, y, 3, 9); }
    // 팬터그래프
    g.strokeStyle = '#333'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(W / 2 - 12, 70); g.lineTo(W / 2, 56); g.lineTo(W / 2 + 12, 70); g.lineTo(W / 2, 84); g.closePath(); g.stroke();
    line(g, W / 2 - 16, 56, W / 2 + 16, 56, '#222', 3);
    headlights(g, W, H - 6, { w: 8, h: 3 });
  },
};
T.foodtruck = {
  name: '푸드트럭', W: 62, draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: '#ffffff' });
    awning(g, W, '#ffffff', '#e53935');
    // 지붕 위 핫도그
    g.save(); g.translate(W / 2, 62); g.rotate(-0.3);
    rr(g, -9, -20, 18, 40, 9); g.fillStyle = '#e8b06a'; g.fill();
    rr(g, -5, -24, 10, 48, 5); g.fillStyle = '#c0453a'; g.fill();
    g.strokeStyle = '#ffd23f'; g.lineWidth = 2;
    g.beginPath(); for (let y = -18; y < 18; y += 6) { g.lineTo(-3, y); g.lineTo(3, y + 3); } g.stroke();
    g.restore();
  },
};
T.newsvan = {
  name: '방송차', W: 60, fixed: ['#f4f6f8', '#1e63d0'], draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: '#f2f3f5' });
    // 위성 안테나
    circle(g, W / 2, 56, 17); const dg = g.createRadialGradient(W / 2 - 5, 51, 2, W / 2, 56, 17);
    dg.addColorStop(0, '#ffffff'); dg.addColorStop(1, '#9aa1ab'); g.fillStyle = dg; g.fill();
    g.lineWidth = 1; g.strokeStyle = '#555'; g.stroke();
    line(g, W / 2, 56, W / 2 + 10, 46, '#444', 2); circle(g, W / 2 + 10, 46, 2.5); g.fillStyle = '#444'; g.fill();
    rr(g, W / 2 - 10, 88, 20, 10, 2); g.fillStyle = '#e53935'; g.fill(); text(g, 'TV', W / 2, 93.5, 8, '#fff');
  },
};
T.safari = {
  name: '사파리지프', W: 62, fixed: ['#f4f1e1'], draw: (g, W, c) => {
    T.jeep.draw(g, W, c);
    g.save(); rr(g, 0, 8, W, VEH_LEN - 10, 8); g.clip();
    g.fillStyle = '#1d1d1f';
    for (let k = 0; k < 9; k++) {
      const y = 70 + k * 8;
      g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(10, y - 3, 14, y + 2); g.lineTo(0, y + 4); g.fill();
      g.beginPath(); g.moveTo(W, y); g.quadraticCurveTo(W - 10, y - 3, W - 14, y + 2); g.lineTo(W, y + 4); g.fill();
    }
    g.restore();
  },
};
T.chief = {
  name: '소방지휘차', W: 62, fixed: ['#e53935'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 30, ws: 14, roof: 54, rear: 12, r: 12, tw: 9, tl: 25, rails: true, ax2: 0.2 });
    lightbar(g, W, p.yRoof + 8, ['#ff2a2a', '#ff2a2a']);
    text(g, '119', W / 2, p.yRoof + 34, 11, '#fff');
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 12); g.clip(); g.fillStyle = '#fdd835'; g.fillRect(0, p.yHood - 2, W, 4); g.restore();
  },
};
T.policesuv = {
  name: '경찰SUV', W: 62, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 30, ws: 14, roof: 54, rear: 12, r: 12, tw: 9, tl: 25, ax2: 0.2, roofColor: '#f4f6f8' });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 12); g.clip();
    g.fillStyle = '#1f3b73'; g.fillRect(0, p.yHood + 8, W, 8); g.fillRect(0, 14, W, 8);
    g.restore();
    lightbar(g, W, p.yRoof + 8);
    text(g, 'POLICE', W / 2, p.yHood + 26, 7, '#1f3b73');
  },
};

// ── 색상 ───────────────────────────────────────────────────
export const COLORS = [
  ['빨간', '#e53935'], ['주황', '#fb8c00'], ['노란', '#fdd835'], ['연두', '#7cb342'], ['초록', '#2e7d32'],
  ['하늘색', '#4fc3f7'], ['파란', '#1e63d0'], ['남색', '#283593'], ['보라', '#8e24aa'], ['분홍', '#f06292'],
  ['하얀', '#f4f6f8'], ['은색', '#b0b7c0'], ['검은', '#2b2f36'], ['갈색', '#8d6e63'], ['민트', '#26c6a6'],
];
const GOLD = ['황금', '#e6b422'];
const STRIPES = ['#ffffff', '#111111', '#fdd835', '#e53935'];

// 차종 묶음 (배경 도로 등)
export const GROUPS = {
  city: ['sedan', 'hatch', 'suv', 'wagon', 'minivan', 'van', 'taxi', 'bus', 'schoolbus', 'minibus', 'bubble', 'limo', 'pickup', 'jeep', 'beetle', 'tram'],
  work: ['police', 'ambulance', 'fire', 'ladder', 'truck', 'dump', 'mixer', 'tanker', 'garbage', 'tow', 'crane', 'excavator', 'dozer', 'forklift', 'tractor', 'roller', 'post', 'container', 'logtruck', 'carrier'],
  fun: ['coupe', 'convertible', 'f1', 'kart', 'icecream', 'camper', 'moto', 'jeep', 'bubble', 'limo', 'pickup', 'muscle', 'rally', 'monster', 'buggy'],
};

// 장난감 통 꾸러미 (선물 상자 하나 = 꾸러미 하나)
export const BUNDLES = [
  { id: 'city', name: '씽씽 도시 자동차', types: ['sedan', 'hatch', 'wagon', 'minivan', 'taxi', 'bubble', 'beetle', 'limo', 'suv'] },
  { id: 'rescue', name: '출동! 긴급 자동차', types: ['police', 'policesuv', 'ambulance', 'fire', 'ladder', 'chief', 'tow'] },
  { id: 'build', name: '뚝딱뚝딱 공사장', types: ['excavator', 'dozer', 'dump', 'mixer', 'crane', 'roller', 'forklift', 'logtruck'] },
  { id: 'race', name: '부릉부릉 경주 대회', types: ['f1', 'kart', 'coupe', 'rally', 'muscle', 'monster', 'buggy'] },
  { id: 'bus', name: '우리 동네 버스', types: ['bus', 'schoolbus', 'minibus', 'tram', 'van', 'taxi'] },
  { id: 'delivery', name: '영차영차 배달 트럭', types: ['truck', 'container', 'carrier', 'tanker', 'post', 'pickup', 'scooter'] },
  { id: 'clean', name: '반짝반짝 깨끗한 마을', types: ['garbage', 'sweeper', 'snowplow', 'tanker', 'tow', 'post'] },
  { id: 'camp', name: '신나는 캠핑 여행', types: ['camper', 'jeep', 'suv', 'pickup', 'convertible', 'safari', 'buggy'] },
  { id: 'farm', name: '농장 친구들', types: ['tractor', 'pickup', 'logtruck', 'jeep', 'forklift', 'tuktuk', 'dump'] },
  { id: 'snack', name: '달콤한 간식차', types: ['icecream', 'foodtruck', 'tuktuk', 'golfcart', 'scooter', 'bubble'] },
  { id: 'wheels', name: '두 바퀴 세 바퀴', types: ['moto', 'scooter', 'tuktuk', 'kart', 'golfcart', 'buggy'] },
  { id: 'news', name: '오늘의 뉴스 출동', types: ['newsvan', 'police', 'ambulance', 'van', 'scooter', 'policesuv'] },
  { id: 'big', name: '커다란 자동차', types: ['bus', 'fire', 'ladder', 'crane', 'container', 'carrier', 'monster', 'tram', 'camper'] },
  { id: 'mix', name: '깜짝 뒤죽박죽 상자', types: 'all' },
  { id: 'gold', name: '✨ 황금 보물 상자', types: 'all', rare: 0.5, special: true },
];

// 카탈로그: 차종 × 색 (고정색 차종은 지정된 색만)
export const CATALOG = [];
for (const [type, def] of Object.entries(T)) {
  const colors = def.fixed ? def.fixed.map(h => [COLORS.find(c => c[1] === h)?.[0] ?? '', h]) : COLORS;
  colors.forEach(([cname, hex], i) => {
    const opts = {};
    if (type === 'coupe' || type === 'f1') { opts.stripe = STRIPES[i % STRIPES.length]; if (opts.stripe === hex) opts.stripe = '#ffffff'; }
    if (type === 'f1' || type === 'rally') opts.num = (i * 7) % 99 + 1;
    if (type === 'muscle') opts.stripe = ['#ffffff', '#111111'][i % 2];
    if (type === 'scooter') opts.box = i % 2 === 0;
    if (type === 'container') opts.box = ['#1e63d0', '#e53935', '#2e7d32', '#fb8c00', '#8e24aa'][i % 5];
    if (type === 'pickup') opts.cargo = i % 2 === 0;
    if (type === 'convertible') opts.seat = ['#c9a77c', '#3b3b3b', '#e8e2d6', '#8b2b2b'][i % 4];
    if (type === 'truck') { opts.label = ['택배', '이사', '우유', '과일', '꽃배달'][i % 5]; opts.box = '#f2f3f5'; }
    const name = def.fixed && def.fixed.length === 1 ? def.name : `${cname} ${def.name}`.trim();
    CATALOG.push({ id: `${type}:${i}`, type, color: hex, opts, name, rare: false });
  });
  // 희귀 황금 버전
  if (!['police', 'ambulance', 'fire', 'garbage', 'post', 'policesuv', 'chief'].includes(type)) {
    CATALOG.push({ id: `${type}:gold`, type, color: GOLD[1], opts: { stripe: '#ffffff', num: 1, cargo: true }, name: `황금 ${def.name}`, rare: true, metal: true });
  }
}
/** 경광등 위치 (차 중심 기준 y) */
export const SIREN_Y = { police: -8, ambulance: 27, fire: 35, garbage: 30, tow: 28, chief: -26, policesuv: -26, snowplow: 15, sweeper: -8 };
export function vehicleType(id) { return vehicleInfo(id).type; }
export function vehicleWidth(id) { return T[vehicleInfo(id).type].W; }

export const VEHICLE_COUNT = CATALOG.length;
const BY_ID = Object.fromEntries(CATALOG.map(v => [v.id, v]));

export function vehicleInfo(id) { return BY_ID[id] || CATALOG[0]; }

/** 테마에서 무작위 n대 (희귀 확률 rare) */
export function randomVehicles(n, group = 'all', rare = 0.04) {
  const bundle = BUNDLES.find(b => b.id === group);
  let types = bundle ? bundle.types : Array.isArray(group) ? group : group === 'all' ? 'all' : GROUPS[group] || 'all';
  if (types === 'all') types = Object.keys(T);
  if (bundle && bundle.rare) rare = bundle.rare;
  const pool = CATALOG.filter(v => !v.rare && types.includes(v.type));
  const rares = CATALOG.filter(v => v.rare && types.includes(v.type));
  const out = [];
  let lastType = null;
  for (let i = 0; i < n; i++) {
    let v;
    if (rares.length && Math.random() < rare) v = rares[Math.floor(Math.random() * rares.length)];
    else {
      // 같은 차종이 연달아 나오지 않게
      for (let k = 0; k < 6; k++) { v = pool[Math.floor(Math.random() * pool.length)]; if (v.type !== lastType) break; }
    }
    lastType = v.type;
    out.push(v.id);
  }
  return out;
}

export function randomVehicle(group = 'all') { return randomVehicles(1, group, 0.03)[0]; }

// ── 굽기 ───────────────────────────────────────────────────
const TEXCACHE = new Map();
export function vehicleTexture(id) {
  let t = TEXCACHE.get(id);
  if (t) return t;
  const v = vehicleInfo(id);
  const def = T[v.type];
  const W = def.W;
  const c = document.createElement('canvas');
  c.width = Math.ceil((W + M * 2) * RESV);
  c.height = Math.ceil((VEH_LEN + M * 2) * RESV);
  const g = c.getContext('2d');
  g.scale(RESV, RESV);
  g.translate(M, M);
  g.lineJoin = 'round';
  def.draw(g, W, v.color, v.opts || {});
  if (v.rare) {
    // 반짝이는 황금 광택
    g.save();
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, 0, W, VEH_LEN);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,230,0.0)');
    sh.addColorStop(0.5, 'rgba(255,255,230,0.55)'); sh.addColorStop(0.55, 'rgba(255,255,230,0)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.fillRect(-M, -M, W + M * 2, VEH_LEN + M * 2);
    g.restore();
  }
  t = new Texture({ source: new CanvasSource({ resource: c, resolution: RESV }) });
  t._vehW = W;
  TEXCACHE.set(id, t);
  return t;
}
