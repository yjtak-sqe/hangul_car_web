// 탑뷰 자동차 생성기: 차종(35+) × 색상 → 200종이 넘는 자동차
// 모든 차는 길이 140 기준으로 그린다 (앞 = 아래쪽, 헤드라이트가 +y 쪽).
// 필요할 때 처음 한 번만 Canvas2D로 3배 해상도로 구워 텍스처로 캐시한다.
import { Texture, CanvasSource } from 'pixi.js';
import { BUNDLES6 } from './themes6.js';
import { analyze, makeLayers, schedule } from './stack3d.js';
import * as Classic from './stack3d_classic.js';
import { getSetting } from './settings.js';
/** 자동차 입체 모양: 'round'(바퀴 달린 둥근 차) / 'classic'(예전 네모 차) */
export const carModel = () => (getSetting('gfx.model') === 'classic' ? 'classic' : 'round');

export const VEH_LEN = 140;
const M = 12;          // 그림자 여백
const RESV = 2;   // 3이면 차 한 대 텍스처가 2배 넘게 커져 휴대폰에서 끊김
/** 그림체: 1 = 예전, 2 = 입체감 강화 (기본) */
let STYLE = 2;

// ── 색 도우미 ──────────────────────────────────────────────
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgb2hex([r, g, b]) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
/** amt > 0 밝게, < 0 어둡게 */
function shade(h, amt) {
  const c = hex2rgb(h);
  return rgb2hex(c.map(v => amt >= 0 ? v + (255 - v) * amt : v * (1 + amt)));
}

/** 지붕처럼 넓은 면: 차 색을 살짝 밝게 (흰 차는 그대로 흰색) */
function tint(c, a = 0.2) {
  const [r, g, b] = hex2rgb(c);
  return shade(c, (0.3 * r + 0.59 * g + 0.11 * b) < 70 ? a * 0.45 : a);   // 검은 차는 덜 밝게 (회색으로 안 보이게)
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

// ── 공용 부품 (입체감 있는 렌더링) ─────────────────────────
/** 네 모서리 반지름이 다른 둥근 사각형: rt=뒤(위쪽), rf=앞(아래쪽) */
function rr2(g, x, y, w, h, rt, rf) {
  rt = Math.max(0, Math.min(rt, w / 2, h / 2)); rf = Math.max(0, Math.min(rf, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rt, y);
  g.lineTo(x + w - rt, y); g.quadraticCurveTo(x + w, y, x + w, y + rt);
  g.lineTo(x + w, y + h - rf); g.quadraticCurveTo(x + w, y + h, x + w - rf, y + h);
  g.lineTo(x + rf, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rf);
  g.lineTo(x, y + rt); g.quadraticCurveTo(x, y, x + rt, y);
  g.closePath();
}

/**
 * 차체 칠하기: 바닥 그림자 → 옆면이 둥글게 말려 내려가는 음영 → 위에서 비치는 빛 → 길쭉한 반사광 → 테두리
 * r: 모서리, rf/rt 로 앞뒤 따로 줄 수 있음
 */
function paint(g, x, y, w, h, r, color, opt = {}) {
  if (STYLE === 2) return paint2(g, x, y, w, h, r, color, opt);
  const { shadow = false, metal = false, rf = null, rt = null } = opt;
  const RT = rt ?? r, RF = rf ?? r;
  const path = () => rr2(g, x, y, w, h, RT, RF);
  if (shadow) {
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 9; g.shadowOffsetX = 2.5; g.shadowOffsetY = 5;
    path(); g.fillStyle = shade(color, -0.3); g.fill();
    g.restore();
  }
  // 옆면 음영 (가장자리일수록 어둡게 = 둥근 몸통)
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, shade(color, -0.62));
  gr.addColorStop(0.06, shade(color, -0.32));
  gr.addColorStop(0.16, shade(color, -0.04));
  gr.addColorStop(0.36, shade(color, metal ? 0.3 : 0.14));
  gr.addColorStop(0.55, shade(color, metal ? 0.12 : 0.06));
  gr.addColorStop(0.82, shade(color, -0.14));
  gr.addColorStop(0.94, shade(color, -0.36));
  gr.addColorStop(1, shade(color, -0.65));
  path(); g.fillStyle = gr; g.fill();
  g.save(); path(); g.clip();
  // 앞뒤 끝도 살짝 어둡게
  const vg = g.createLinearGradient(0, y, 0, y + h);
  vg.addColorStop(0, 'rgba(0,0,0,0.28)'); vg.addColorStop(0.08, 'rgba(0,0,0,0)');
  vg.addColorStop(0.92, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = vg; g.fillRect(x, y, w, h);
  // 왼쪽 위에서 오는 빛
  const lg = g.createLinearGradient(x, y, x + w, y + h);
  lg.addColorStop(0, 'rgba(255,255,255,0.22)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.14)');
  g.fillStyle = lg; g.fillRect(x, y, w, h);
  // 길쭉한 반사광 두 줄
  [[0.3, metal ? 0.5 : 0.32, 0.09], [0.62, metal ? 0.22 : 0.12, 0.05]].forEach(([px, a, ww]) => {
    const cx = x + w * px;
    const sg = g.createLinearGradient(cx - w * ww, 0, cx + w * ww, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,255,255,${a})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.fillRect(cx - w * ww, y + h * 0.06, w * ww * 2, h * 0.88);
  });
  g.restore();
  // 테두리: 안쪽 밝은 선 + 바깥 어두운 선
  rr2(g, x + 1.2, y + 1.2, w - 2.4, h - 2.4, Math.max(0, RT - 1), Math.max(0, RF - 1));
  g.lineWidth = 0.8; g.strokeStyle = 'rgba(255,255,255,0.28)'; g.stroke();
  path(); g.lineWidth = 1.1; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
}

/**
 * 입체감 강화판 차체 (STYLE 2)
 * - 바닥에 닿는 진한 그림자 + 넓게 퍼지는 부드러운 그림자
 * - 옆으로 말려 내려가는 둥근 단면 + 어깨선(캐릭터 라인) 하이라이트
 * - 하늘/땅이 비치는 수평선 반사, 가장자리 하늘색 림 라이트
 */
function paint2(g, x, y, w, h, r, color, { shadow = false, metal = false, rf = null, rt = null } = {}) {
  const RT = rt ?? r, RF = rf ?? r;
  const path = () => rr2(g, x, y, w, h, RT, RF);
  const lum = (() => { const [a, b, c] = hex2rgb(color); return (a * 0.3 + b * 0.59 + c * 0.11) / 255; })();
  if (shadow) {
    g.save();   // 넓고 부드러운 그림자
    g.shadowColor = 'rgba(0,0,0,0.42)'; g.shadowBlur = 16; g.shadowOffsetX = 4; g.shadowOffsetY = 8;
    path(); g.fillStyle = 'rgba(0,0,0,0.6)'; g.fill();
    g.restore();
    g.save();   // 바닥에 닿는 곳의 진한 그림자
    g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 4; g.shadowOffsetX = 1.2; g.shadowOffsetY = 2.2;
    path(); g.fillStyle = shade(color, -0.5); g.fill();
    g.restore();
  }
  // 둥근 단면: 가장자리는 옆면(어둡게), 가운데는 윗면
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, shade(color, -0.72));
  gr.addColorStop(0.035, shade(color, -0.5));
  gr.addColorStop(0.085, shade(color, -0.12));
  gr.addColorStop(0.11, shade(color, metal ? 0.42 : 0.3));     // 왼쪽 어깨선 (빛 받는 쪽)
  gr.addColorStop(0.15, shade(color, 0.04));
  gr.addColorStop(0.42, shade(color, metal ? 0.22 : 0.1));
  gr.addColorStop(0.7, shade(color, -0.02));
  gr.addColorStop(0.86, shade(color, -0.12));
  gr.addColorStop(0.895, shade(color, 0.08));                   // 오른쪽 어깨선 (약하게)
  gr.addColorStop(0.925, shade(color, -0.42));
  gr.addColorStop(1, shade(color, -0.78));
  path(); g.fillStyle = gr; g.fill();
  g.save(); path(); g.clip();
  // 앞뒤 끝이 둥글게 내려가는 음영
  const vg = g.createLinearGradient(0, y, 0, y + h);
  vg.addColorStop(0, 'rgba(0,0,0,0.42)'); vg.addColorStop(0.045, 'rgba(0,0,0,0.1)'); vg.addColorStop(0.09, 'rgba(0,0,0,0)');
  vg.addColorStop(0.91, 'rgba(0,0,0,0)'); vg.addColorStop(0.955, 'rgba(0,0,0,0.12)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = vg; g.fillRect(x, y, w, h);
  // 하늘 반사: 왼쪽 위가 밝고, 오른쪽 아래로 갈수록 땅이 비쳐 어두워짐 (부드러운 수평선)
  const sky = g.createLinearGradient(x, y, x + w * 0.9, y + h * 0.55);
  sky.addColorStop(0, `rgba(235,245,255,${metal ? 0.42 : 0.3})`);
  sky.addColorStop(0.46, 'rgba(235,245,255,0.06)');
  sky.addColorStop(0.5, 'rgba(20,24,30,0.08)');
  sky.addColorStop(1, 'rgba(20,24,30,0.2)');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  // 길쭉한 창문형 반사광 (스튜디오 조명)
  const bx = x + w * 0.27, bw = w * 0.11;
  const sg = g.createLinearGradient(bx - bw, 0, bx + bw, 0);
  sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.35, `rgba(255,255,255,${metal ? 0.55 : 0.34})`);
  sg.addColorStop(0.65, `rgba(255,255,255,${metal ? 0.55 : 0.34})`); sg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sg; g.fillRect(bx - bw, y + h * 0.1, bw * 2, h * 0.8);
  // 가장자리 림 라이트 (하늘이 비친 얇은 선)
  g.restore();
  rr2(g, x + 0.9, y + 0.9, w - 1.8, h - 1.8, Math.max(0, RT - 0.9), Math.max(0, RF - 0.9));
  g.lineWidth = 0.9; g.strokeStyle = lum > 0.7 ? 'rgba(170,195,230,0.55)' : 'rgba(200,225,255,0.4)'; g.stroke();
  path(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.62)'; g.stroke();
}

/** 바퀴 위 펜더 볼록 (STYLE 2): 차체 가장자리에 둥근 빛과 그늘 */
function fenders(g, W, axles, c, tl = 23) {
  if (STYLE !== 2) return;
  for (const ay of axles) for (const side of [0, 1]) {
    const cx = side ? W - 2 : 2, rx = 7, ry = tl * 0.62;
    g.save();
    g.beginPath(); g.ellipse(cx, ay, rx, ry, 0, 0, Math.PI * 2); g.clip();
    const rg = g.createRadialGradient(cx + (side ? -3 : 3), ay - ry * 0.25, 0.5, cx, ay, ry);
    rg.addColorStop(0, `rgba(255,255,255,${side ? 0.12 : 0.3})`);
    rg.addColorStop(0.55, 'rgba(255,255,255,0)');
    rg.addColorStop(0.8, 'rgba(0,0,0,0.12)');
    rg.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = rg; g.fillRect(cx - rx, ay - ry, rx * 2, ry * 2);
    g.restore();
  }
  void c;
}

/** 진한 색 유리 + 하늘 반사 (실제 차를 위에서 본 느낌) */
function glass(g, path, x, y, w, h, opt = {}) {
  if (STYLE === 2) return glass2(g, path, x, y, w, h, opt);
  const { light = false } = opt;
  path();
  const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  if (light) { gr.addColorStop(0, '#b9d6ee'); gr.addColorStop(0.5, '#5d87ad'); gr.addColorStop(1, '#2f5376'); }
  else { gr.addColorStop(0, '#5f7d99'); gr.addColorStop(0.35, '#22364b'); gr.addColorStop(1, '#0c1520'); }
  g.fillStyle = gr; g.fill();
  g.save(); path(); g.clip();
  // 하늘 반사 띠
  g.fillStyle = 'rgba(190,220,255,0.38)';
  g.beginPath(); g.moveTo(x + w * 0.08, y + h); g.lineTo(x + w * 0.3, y + h); g.lineTo(x + w * 0.58, y); g.lineTo(x + w * 0.36, y); g.closePath(); g.fill();
  g.fillStyle = 'rgba(190,220,255,0.16)';
  g.beginPath(); g.moveTo(x + w * 0.38, y + h); g.lineTo(x + w * 0.46, y + h); g.lineTo(x + w * 0.74, y); g.lineTo(x + w * 0.66, y); g.closePath(); g.fill();
  // 위쪽 가장자리 하이라이트
  const tg = g.createLinearGradient(0, y, 0, y + Math.min(4, h * 0.3));
  tg.addColorStop(0, 'rgba(255,255,255,0.35)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = tg; g.fillRect(x, y, w, Math.min(4, h * 0.3));
  g.restore();
  path(); g.lineWidth = 0.9; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.stroke();
}

function glass2(g, path, x, y, w, h, { light = false } = {}) {
  path();
  const gr = g.createLinearGradient(x, y, x + w * 0.5, y + h);
  if (light) { gr.addColorStop(0, '#c9e2f5'); gr.addColorStop(0.5, '#6690b5'); gr.addColorStop(1, '#2c4e70'); }
  else { gr.addColorStop(0, '#46617c'); gr.addColorStop(0.3, '#1a2a3b'); gr.addColorStop(0.75, '#0b131d'); gr.addColorStop(1, '#152434'); }
  g.fillStyle = gr; g.fill();
  g.save(); path(); g.clip();
  // 안쪽 실내가 어렴풋이 (좌석 두 개)
  if (!light && h > 30) {
    g.fillStyle = 'rgba(0,0,0,0.28)';
    for (const k of [0.3, 0.7]) { rr(g, x + w * k - w * 0.14, y + h * 0.55, w * 0.28, h * 0.22, 4); g.fill(); }
  }
  // 하늘이 비친 굽은 반사 (위쪽 밝고 아래로 빠짐)
  const sk = g.createLinearGradient(0, y, 0, y + h);
  sk.addColorStop(0, 'rgba(200,228,255,0.42)'); sk.addColorStop(0.18, 'rgba(200,228,255,0.12)'); sk.addColorStop(0.4, 'rgba(200,228,255,0)');
  sk.addColorStop(0.85, 'rgba(200,228,255,0)'); sk.addColorStop(1, 'rgba(200,228,255,0.18)');
  g.fillStyle = sk; g.fillRect(x, y, w, h);
  // 비스듬한 반사 띠 두 줄 (가장자리는 부드럽게)
  const band = (x0, x1, a) => {
    const bg = g.createLinearGradient(x + w * x0, 0, x + w * x1, 0);
    bg.addColorStop(0, 'rgba(215,235,255,0)'); bg.addColorStop(0.5, `rgba(215,235,255,${a})`); bg.addColorStop(1, 'rgba(215,235,255,0)');
    g.fillStyle = bg;
    g.beginPath(); g.moveTo(x + w * (x0 - 0.12), y + h); g.lineTo(x + w * (x1 - 0.12), y + h); g.lineTo(x + w * (x1 + 0.16), y); g.lineTo(x + w * (x0 + 0.16), y); g.closePath(); g.fill();
  };
  band(0.08, 0.36, 0.42); band(0.42, 0.52, 0.2);
  g.restore();
  path(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.7)'; g.stroke();
}

function tire(g, x, y, w, h, { rim = false } = {}) {
  // 입체용: 바퀴가 그려진 자리를 캔버스 픽셀 좌표로 기록
  {
    const m = g.getTransform(), pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    (g.canvas._tires ||= []).push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
  }
  rr(g, x, y, w, h, Math.min(3.5, w / 2));
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, '#08080a'); gr.addColorStop(0.45, '#3a3a40'); gr.addColorStop(1, '#08080a');
  g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1;
  for (let ty = y + 2.5; ty < y + h - 2; ty += 3) { g.beginPath(); g.moveTo(x + 0.8, ty); g.lineTo(x + w - 0.8, ty + 1); g.stroke(); }
  if (rim) {
    rr(g, x + w * 0.25, y + h * 0.2, w * 0.5, h * 0.6, 2);
    const rg = g.createLinearGradient(x, 0, x + w, 0);
    rg.addColorStop(0, '#888'); rg.addColorStop(0.5, '#eee'); rg.addColorStop(1, '#777');
    g.fillStyle = rg; g.fill();
  }
}
function wheels(g, W, axles, { tw = 8, tl = 22, out = 1.5, rim = false } = {}) {
  for (const y of axles) { tire(g, -out, y - tl / 2, tw, tl, { rim }); tire(g, W - tw + out, y - tl / 2, tw, tl, { rim }); }
}

function headlights(g, W, y, { w = 11, h = 6, inset = 4, color = '#fff6c8' } = {}) {
  [inset, W - inset - w].forEach((x, i) => {
    rr(g, x, y, w, h, 2.5);
    const lg = g.createLinearGradient(x, y, x + w, y + h);
    lg.addColorStop(0, '#ffffff'); lg.addColorStop(0.5, color); lg.addColorStop(1, '#c9c2a0');
    g.fillStyle = lg; g.fill();
    // 렌즈 안쪽 크롬 원
    const cx = x + w * (i ? 0.62 : 0.38);
    circle(g, cx, y + h / 2, Math.min(w, h) * 0.32); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill();
    circle(g, cx, y + h / 2, Math.min(w, h) * 0.32); g.lineWidth = 0.6; g.strokeStyle = 'rgba(120,120,120,0.7)'; g.stroke();
    rr(g, x, y, w, h, 2.5); g.lineWidth = 0.9; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
  });
}
function taillights(g, W, y, { w = 10, h = 4.5, inset = 4 } = {}) {
  [inset, W - inset - w].forEach(x => {
    rr(g, x, y, w, h, 2);
    const tg = g.createLinearGradient(0, y, 0, y + h);
    tg.addColorStop(0, '#ff6b6b'); tg.addColorStop(0.5, '#d81e25'); tg.addColorStop(1, '#7a0c10');
    g.fillStyle = tg; g.fill();
    rr(g, x + 1.2, y + 0.8, w * 0.45, h * 0.35, 1); g.fillStyle = 'rgba(255,210,210,0.8)'; g.fill();
    rr(g, x, y, w, h, 2); g.lineWidth = 0.7; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
  });
}
function mirrors(g, W, y, color) {
  [-4.5, W + 0.5].forEach((x, i) => {
    g.save(); g.translate(x + 2, y);
    g.beginPath(); g.ellipse(0, 0, 2.8, 4.2, i ? 0.3 : -0.3, 0, Math.PI * 2);
    const mg = g.createLinearGradient(-3, 0, 3, 0);
    mg.addColorStop(0, shade(color, -0.4)); mg.addColorStop(0.5, shade(color, 0.15)); mg.addColorStop(1, shade(color, -0.45));
    g.fillStyle = mg; g.fill(); g.lineWidth = 0.8; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
    g.restore();
  });
}
function grille(g, W, y, color) {
  rr(g, W * 0.3, y, W * 0.4, 4, 1.5); g.fillStyle = '#16181c'; g.fill();
  g.strokeStyle = 'rgba(220,225,235,0.55)'; g.lineWidth = 0.7;
  for (let x = W * 0.33; x < W * 0.68; x += 2.4) { g.beginPath(); g.moveTo(x, y + 0.8); g.lineTo(x, y + 3.2); g.stroke(); }
  rr(g, W * 0.3, y, W * 0.4, 4, 1.5); g.lineWidth = 0.8; g.strokeStyle = 'rgba(230,235,240,0.8)'; g.stroke();
  void color;
}
function plate(g, W, y) {
  rr(g, W / 2 - 7, y, 14, 4, 1); g.fillStyle = '#f4f4f0'; g.fill(); g.lineWidth = 0.6; g.strokeStyle = '#555'; g.stroke();
}
function line(g, x0, y0, x1, y1, color = 'rgba(0,0,0,0.25)', w = 1) {
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = color; g.lineWidth = w; g.stroke();
}
function lightbar(g, W, y, colors = ['#ff2a2a', '#2a6bff']) {
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5;
  rr(g, W * 0.2, y, W * 0.6, 7, 3); g.fillStyle = '#1b1b1e'; g.fill(); g.restore();
  [[0.22, colors[0]], [0.51, colors[1]]].forEach(([k, c]) => {
    rr(g, W * k, y + 1, W * 0.27, 5, 2);
    const lg = g.createLinearGradient(0, y + 1, 0, y + 6);
    lg.addColorStop(0, shade(c, 0.5)); lg.addColorStop(1, shade(c, -0.3));
    g.fillStyle = lg; g.fill();
    rr(g, W * (k + 0.03), y + 1.5, W * 0.1, 1.6, 0.8); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill();
  });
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
function roofPanel(g, x, y, w, h, r, c) {
  if (STYLE === 2) {
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 3; g.shadowOffsetX = 0.8; g.shadowOffsetY = 1.6;
    rr(g, x, y, w, h, r); g.fillStyle = shade(c, -0.2); g.fill(); g.restore();
  }
  rr(g, x, y, w, h, r);
  const rg = g.createLinearGradient(x, 0, x + w, 0);
  rg.addColorStop(0, shade(c, -0.35)); rg.addColorStop(0.15, shade(c, 0.02)); rg.addColorStop(0.4, shade(c, 0.22));
  rg.addColorStop(0.75, shade(c, 0)); rg.addColorStop(1, shade(c, -0.4));
  g.fillStyle = rg; g.fill();
  g.save(); rr(g, x, y, w, h, r); g.clip();
  const sg = g.createLinearGradient(x, y, x + w, y + h);
  sg.addColorStop(0, 'rgba(255,255,255,0.3)'); sg.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.fillStyle = sg; g.fillRect(x, y, w, h);
  g.restore();
  rr(g, x, y, w, h, r); g.lineWidth = 0.9; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
}

// ── 승용차 계열 공통 ────────────────────────────────────────
/**
 * 섹션 길이는 140 기준 픽셀. 아래(앞)부터: 범퍼 → 보닛(hood) → 앞유리(ws) → 지붕(roof) → 뒷유리(rear) → 트렁크
 * 유리 영역(greenhouse)을 진한 유리로 먼저 깔고, 그 위에 지붕을 올려서 옆 창문이 자연스럽게 보이게 한다.
 */
function passenger(g, W, c, o = {}) {
  const H = VEH_LEN;
  const hood = o.hood ?? 38, ws = o.ws ?? 18, roof = o.roof ?? 36, rear = o.rear ?? 14;
  const r = o.r ?? W * 0.3;
  if ((o.tw ?? 8) > 0.5) wheels(g, W, [H * (o.ax2 ?? 0.24), H * (o.ax1 ?? 0.77)], { tw: o.tw ?? 8, tl: o.tl ?? 23, rim: o.rim });
  paint(g, 0, 2, W, H - 4, r, c, { shadow: true, metal: o.metal, rf: o.rf ?? r, rt: o.rt ?? r * 0.8 });
  fenders(g, W, [H * (o.ax2 ?? 0.24), H * (o.ax1 ?? 0.77)], c, o.tl ?? 23);
  const yHood = H - 6 - hood, yWs = yHood - ws, yRoof = yWs - roof, yRear = yRoof - rear;
  // 보닛 주름
  line(g, W * 0.28, yHood + 5, W * 0.24, H - 13, 'rgba(0,0,0,0.18)');
  line(g, W * 0.72, yHood + 5, W * 0.76, H - 13, 'rgba(0,0,0,0.18)');
  line(g, W * 0.29, yHood + 5, W * 0.25, H - 13, 'rgba(255,255,255,0.12)');
  if (!o.noGrille) grille(g, W, H - 9, c);
  headlights(g, W, H - 12, o.lamp);
  taillights(g, W, 4);
  plate(g, W, H - 5);
  mirrors(g, W, yHood - 3, c);
  if (o.open) {
    // 오픈카: 앞유리 + 실내(좌석)
    glass(g, () => trap(g, 6, W - 6, yHood - 6, 4, W - 4, yHood), 4, yHood - 6, W - 8, 6, { light: true });
    rr(g, 5, yRear, W - 10, yHood - 6 - yRear, 8);
    const ig = g.createLinearGradient(5, 0, W - 5, 0);
    ig.addColorStop(0, '#1d1512'); ig.addColorStop(0.5, '#3b2a22'); ig.addColorStop(1, '#1d1512');
    g.fillStyle = ig; g.fill();
    const seat = (sx, sy) => {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5;
      rr(g, sx, sy, W * 0.34, 17, 5); g.fillStyle = o.seat ?? '#c9a77c'; g.fill(); g.restore();
      rr(g, sx + 2, sy + 2, W * 0.34 - 4, 5, 2); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fill();
      line(g, sx + W * 0.17, sy + 3, sx + W * 0.17, sy + 15, 'rgba(0,0,0,0.25)');
    };
    seat(W * 0.11, yHood - 31); seat(W * 0.55, yHood - 31);
    if (o.rearSeat !== false) { seat(W * 0.11, yRear + 6); seat(W * 0.55, yRear + 6); }
    circle(g, W * 0.28, yHood - 12, 5.5); g.lineWidth = 2; g.strokeStyle = '#111'; g.stroke();
    circle(g, W * 0.28, yHood - 12, 1.8); g.fillStyle = '#888'; g.fill();
  } else {
    const gi = o.gi ?? Math.max(3.5, W * 0.08);      // 유리 영역 안쪽 여백
    const ri = o.ri ?? Math.max(6, W * 0.15);        // 지붕 안쪽 여백 (클수록 옆 창문이 넓게 보임)
    const greenhouse = () => {
      g.beginPath();
      g.moveTo(gi, yHood);
      g.quadraticCurveTo(W / 2, yHood + 3, W - gi, yHood);
      g.lineTo(W - gi - 2.5, yWs);
      g.lineTo(W - gi - 2.5, yRoof);
      g.lineTo(W - gi - (rear > 0 ? 5 : 2.5), yRear);
      g.quadraticCurveTo(W / 2, yRear - 2, gi + (rear > 0 ? 5 : 2.5), yRear);
      g.lineTo(gi + 2.5, yRoof);
      g.lineTo(gi + 2.5, yWs);
      g.closePath();
    };
    // 지붕이 차체 위로 솟은 그림자
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 5; g.shadowOffsetX = 1.5; g.shadowOffsetY = 3;
    greenhouse(); g.fillStyle = '#10161e'; g.fill(); g.restore();
    glass(g, greenhouse, gi, yRear, W - gi * 2, yHood - yRear);
    // 지붕
    const rc = o.roofColor ?? c;
    roofPanel(g, ri, yRoof - 1, W - ri * 2, roof + 2, Math.min(7, roof / 3), rc);
    if (o.bpillar !== false && roof > 26) {      // B필러 (문 두 개짜리 느낌)
      g.fillStyle = shade(rc, -0.35);
      g.fillRect(gi + 1.5, yWs - roof * 0.45, ri - gi - 1, 3); g.fillRect(W - ri, yWs - roof * 0.45, ri - gi - 1, 3);
    }
    if (o.sunroof) glass(g, () => rr(g, W * 0.3, yRoof + roof * 0.3, W * 0.4, roof * 0.35, 3), W * 0.3, yRoof + roof * 0.3, W * 0.4, roof * 0.35);
    if (o.panorama) glass(g, () => rr(g, ri + 3, yRoof + 4, W - ri * 2 - 6, roof - 8, 5), ri + 3, yRoof + 4, W - ri * 2 - 6, roof - 8);
    if (o.rails) {
      g.fillStyle = '#26282c';
      rr(g, ri + 1.5, yRoof + 2, 2.6, roof - 4, 1); g.fill(); rr(g, W - ri - 4.1, yRoof + 2, 2.6, roof - 4, 1); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(ri + 2, yRoof + 3, 0.8, roof - 6); g.fillRect(W - ri - 3.6, yRoof + 3, 0.8, roof - 6);
    }
    if (o.antenna !== false) { line(g, W - ri - 3, yRear + 3, W - ri - 6, yRear - 4, '#222', 1); }
    // 와이퍼
    line(g, W * 0.24, yHood - 1.5, W * 0.47, yHood - 4.5, 'rgba(0,0,0,0.75)', 1);
    line(g, W * 0.56, yHood - 1.5, W * 0.79, yHood - 4.5, 'rgba(0,0,0,0.75)', 1);
  }
  // 트렁크 선, 문 틈, 손잡이
  if (yRear > 14) line(g, 8, yRear - 3, W - 8, yRear - 3, 'rgba(0,0,0,0.25)');
  [[1.6], [W - 1.6]].forEach(([x]) => {
    line(g, x, yWs + 4, x, yRoof + roof * 0.95, 'rgba(0,0,0,0.3)');
    g.fillStyle = 'rgba(230,235,240,0.7)'; g.fillRect(x - 0.6, yWs - roof * 0.25, 1.2, 4);
  });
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
  paint(g, 0, y, W, len + 2, 7, c, { shadow: true, rt: 4, rf: 9 });
  const wsY = y + len - ws - 6;
  // 운전석 지붕이 솟은 그림자 + 진한 유리
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
  rr(g, 3, y + 2, W - 6, len - 6, 5); g.fillStyle = '#10161e'; g.fill(); g.restore();
  glass(g, () => trap(g, 5, W - 5, wsY, 3, W - 3, y + len - 6), 3, wsY, W - 6, ws);
  roofPanel(g, 5.5, y + 2, W - 11, len - ws - 9, 4, roofColor ?? c);
  headlights(g, W, H - 9, { w: 10, h: 5 });
  grille(g, W, H - 7, c);
  mirrors(g, W, y + len - 10, c);
  line(g, W * 0.25, y + len - 7, W * 0.47, y + len - 9.5, 'rgba(0,0,0,0.75)');
  line(g, W * 0.55, y + len - 7, W * 0.77, y + len - 9.5, 'rgba(0,0,0,0.75)');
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
  // 지붕은 차 색을 살짝 밝게 (위에서 볼 때 이름의 색이 보이게)
  const roofC = o.roof ?? tint(c);
  rg.addColorStop(0, shade(roofC, -0.15)); rg.addColorStop(0.45, roofC); rg.addColorStop(1, shade(roofC, -0.25));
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
    passenger(g, W, c, { hood: 18, ws: 18, roof: 82, rear: 12, r: 14, roofColor: tint(c), ax2: 0.2 });
    rr(g, W * 0.26, 44, W * 0.48, 22, 4); g.fillStyle = '#c4c9d1'; g.fill();
    for (let y = 48; y < 64; y += 4) line(g, W * 0.3, y, W * 0.7, y, 'rgba(0,0,0,0.2)');
  },
};
T.truck = {
  name: '트럭', W: 62, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    // 짐칸 상자
    paint(g, 1, 3, W - 2, H - 46, 3, o.box ?? c, { shadow: true });
    for (let y = 12; y < H - 46; y += 10) line(g, 4, y, W - 4, y, 'rgba(0,0,0,0.1)');
    g.save(); g.fillStyle = '#f4f6f8'; g.fillRect(W / 2 - 8, 14, 16, 68); g.restore();
    text(g, o.label ?? '택배', W / 2, 48, 9, '#2b2f36', -Math.PI / 2);
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.dump = {
  name: '덤프트럭', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 10, tl: 23 });
    paint(g, 0, 3, W, H - 46, 4, c, { shadow: true });
    rr(g, 7, 10, W - 14, H - 62, 3); g.fillStyle = '#8a6a44'; g.fill();
    // 모래 더미
    for (let i = 0; i < 26; i++) {
      const x = 11 + ((i * 37) % (W - 22)), y = 15 + ((i * 53) % (H - 72));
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
    paint(g, 2, 3, W - 4, H - 46, (W - 4) / 2, c, { shadow: true, metal: true });
    g.save(); rr(g, 2, 3, W - 4, H - 46, (W - 4) / 2); g.clip(); g.fillStyle = '#f4f6f8'; g.fillRect(0, 46, W, 6); g.restore();
    [20, 60].forEach(y => { circle(g, W / 2, y, 6); g.fillStyle = '#9aa0a8'; g.fill(); g.lineWidth = 1; g.strokeStyle = '#555'; g.stroke(); });
    line(g, W / 2, 8, W / 2, H - 48, 'rgba(0,0,0,0.25)', 1.5);
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.garbage = {
  name: '청소차', W: 62, fixed: ['#2f9e57', '#f2f3f5'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    const other = c === '#f2f3f5' ? '#2f9e57' : '#f2f3f5';
    paint(g, 0, 3, W, H - 46, 8, c, { shadow: true });
    for (let y = 10; y < H - 48; y += 8) line(g, 4, y, W - 4, y, 'rgba(0,0,0,0.18)', 2);
    rr(g, 6, 3, W - 12, 12, 3); g.fillStyle = '#555'; g.fill();
    text(g, '♻', W / 2, 52, 16, other);
    cab(g, W, other, { len: 38, y: H - 42 });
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
    { // 입체용: 무한궤도 자리 기록
      const m = g.getTransform(), X = [x - 2, x + 14].map(v => m.a * v + m.e), Y = [4, H - 4].map(v => m.d * v + m.f);
      (g.canvas._tires ||= []).push({ x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y), track: true });
    }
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
    passenger(g, W, c, { hood: 16, ws: 18, roof: 88, rear: 10, r: 14, roofColor: tint(c), ax2: 0.18, ax1: 0.8 });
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
    paint(g, 0, 2, W, H - 4, 12, c, { shadow: true });
    glass(g, () => trap(g, 6, W - 6, H - 24, 3, W - 3, H - 10), 3, H - 24, W - 6, 14);
    g.save(); rr(g, 0, 2, W, H - 4, 12); g.clip(); g.fillStyle = '#f4f1ea'; g.fillRect(0, 70, W, 6); g.fillRect(0, 80, W, 3); g.restore();
    rr(g, W * 0.2, 16, W * 0.6, 24, 3); g.fillStyle = '#d5d2ca'; g.fill();   // 루프 박스
    glass(g, () => rr(g, W * 0.3, 48, W * 0.4, 14, 3), W * 0.3, 48, W * 0.4, 14); // 선루프
    rr(g, 8, 92, W - 16, 10, 2); g.fillStyle = '#bfbbb0'; g.fill();
    for (let x = 10; x < W - 10; x += 6) line(g, x, 92, x, 102, 'rgba(0,0,0,0.15)');
    headlights(g, W, H - 9, { w: 10, h: 4 });
    taillights(g, W, 4);
    mirrors(g, W, H - 18, c);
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
    paint(g, 3, 2, W - 6, H - 40, 4, c, { shadow: true });
    rr(g, 8, 6, W - 16, H - 48, 3); g.fillStyle = '#6d7178'; g.fill();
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
    paint(g, 2, 3, W - 4, H - 46, 3, c, { shadow: true });
    for (let i = 0; i < 5; i++) {
      const x = 8 + i * (W - 16) / 5, w = (W - 16) / 5 - 1;
      rr(g, x, 4, w, H - 50, w / 2);
      const lg = g.createLinearGradient(x, 0, x + w, 0);
      lg.addColorStop(0, '#6b4226'); lg.addColorStop(0.5, '#a06a3e'); lg.addColorStop(1, '#5a3620');
      g.fillStyle = lg; g.fill();
      circle(g, x + w / 2, 8, w / 2 - 1); g.fillStyle = '#e2b47c'; g.fill();
      circle(g, x + w / 2, 8, w / 4); g.lineWidth = 0.8; g.strokeStyle = '#8a5a30'; g.stroke();
    }
    [26, 60].forEach(y => line(g, 2, y, W - 2, y, '#222', 2.5));
    for (const y of [10, 44, 82]) { rr(g, 1, y, 6, 8, 2); g.fillStyle = shade(c, -0.2); g.fill(); rr(g, W - 7, y, 6, 8, 2); g.fill(); }   // 기둥
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.container = {
  name: '컨테이너트럭', W: 62, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.1, H * 0.24, H * 0.82], { tw: 9, tl: 18 });
    paint(g, 1, 2, W - 2, H - 42, 2, tint(c, 0.1), { shadow: true });
    for (let x = 6; x < W - 4; x += 5) line(g, x, 4, x, H - 42, 'rgba(0,0,0,0.18)', 1.5);
    g.fillStyle = '#2b2d33';
    for (const [x, y] of [[2, 3], [W - 6, 3], [2, H - 47], [W - 6, H - 47]]) g.fillRect(x, y, 4, 4);   // 모서리 쇠붙이
    rr(g, W / 2 - 14, 40, 28, 14, 2); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill();
    text(g, 'BOX', W / 2, 47.5, 8, '#333');
    cab(g, W, c, { len: 36, y: H - 40 });
  },
};
T.snowplow = {
  name: '제설차', W: 64, fixed: ['#fb8c00', '#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.68], { tw: 9, tl: 20 });
    paint(g, 3, 4, W - 6, H - 62, 4, c, { shadow: true });
    rr(g, 14, 12, W - 28, H - 80, 3); g.fillStyle = '#e8eef5'; g.fill();                       // 염화칼슘
    for (let i = 0; i < 20; i++) { circle(g, 17 + (i * 37) % (W - 34), 15 + (i * 23) % (H - 86), 1.5); g.fillStyle = '#b8c4d0'; g.fill(); }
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
    rr(g, 6, 22, W - 12, H - 44, 4); g.fillStyle = tint(c); g.fill();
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
    vanBody(g, W, c, { roofColor: tint(c) });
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

// ── 추가 차종 2 (100종 넘기기) ──────────────────────────────
function trailerBed(g, W, y0, y1, color) {
  paint(g, 2, y0, W - 4, y1 - y0, 3, color, { shadow: true });
}
function camo(g, W, x0 = 0, y0 = 0, w = W, h = VEH_LEN) {
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  const cols = ['rgba(60,70,30,0.55)', 'rgba(110,95,55,0.5)', 'rgba(30,40,20,0.5)'];
  for (let i = 0; i < 18; i++) {
    const x = x0 + ((i * 37) % w), y = y0 + ((i * 53) % h);
    g.fillStyle = cols[i % 3]; g.beginPath(); g.ellipse(x, y, 7 + (i % 4) * 2, 5 + (i % 3) * 2, i, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
function seatTop(g, x, y, w, h, color = '#2b2b2b') {
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5;
  rr(g, x, y, w, h, 4); g.fillStyle = color; g.fill(); g.restore();
  rr(g, x + 2, y + 2, w - 4, h * 0.3, 2); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill();
}
function helmet(g, x, y, r, color = '#ffffff', visor = '#223') {
  circle(g, x, y, r);
  const hg = g.createRadialGradient(x - r * 0.35, y - r * 0.4, 1, x, y, r);
  hg.addColorStop(0, '#ffffff'); hg.addColorStop(0.4, color); hg.addColorStop(1, shade(color, -0.4));
  g.fillStyle = hg; g.fill();
  rr(g, x - r * 0.75, y + r * 0.2, r * 1.5, r * 0.5, 2); g.fillStyle = visor; g.fill();
}

T.hyper = {
  name: '하이퍼카', W: 66, size: 0.95, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 52, ws: 20, roof: 18, rear: 10, r: 14, rf: 24, rt: 10, tw: 10, tl: 28, metal: true, gi: 10, ri: 16, bpillar: false, antenna: false, lamp: { w: 13, h: 4, inset: 5 } });
    // 옆 공기 흡입구
    [3, W - 11].forEach(x => { rr(g, x, 40, 8, 22, 3); g.fillStyle = '#111'; g.fill(); for (let y = 43; y < 60; y += 3) line(g, x + 1, y, x + 7, y, 'rgba(255,255,255,0.2)'); });
    // 큰 뒷날개
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4; g.shadowOffsetY = 3;
    rr(g, -2, 6, W + 4, 9, 3); g.fillStyle = shade(c, -0.5); g.fill(); g.restore();
    rr(g, 0, 7, W, 3, 1.5); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fill();
    if (o.stripe) stripes(g, W, o.stripe, 20, 60);
  },
};
T.roadster = {
  name: '로드스터', W: 58, size: 0.85, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 52, ws: 6, roof: 36, rear: 0, open: true, rearSeat: false, r: 22, seat: o.seat ?? '#8b2b2b' });
    // 롤 후프
    [W * 0.22, W * 0.66].forEach(x => { rr(g, x, 40, W * 0.12, 6, 3); g.fillStyle = '#c9ced6'; g.fill(); });
  },
};
T.vintage = {
  name: '클래식카', W: 64, size: 0.95, draw: (g, W, c) => {
    const H = VEH_LEN;
    // 분리된 흙받기
    [[0.22], [0.78]].forEach(([k]) => {
      const y = H * k;
      paint(g, -2, y - 18, 14, 36, 7, c, { shadow: true }); paint(g, W - 12, y - 18, 14, 36, 7, c, { shadow: true });
    });
    rr(g, 2, 36, 6, 70, 2); g.fillStyle = '#222'; g.fill(); rr(g, W - 8, 36, 6, 70, 2); g.fill();   // 발판
    scaledPassenger(g, 8, 0, 1, W - 16, c, { hood: 40, ws: 14, roof: 40, rear: 10, r: 10, tw: 0.01, gi: 3, ri: 6, lamp: { w: 9, h: 9, inset: 2 } });
    // 스페어 타이어
    circle(g, W / 2, 6, 9); g.fillStyle = '#111'; g.fill(); circle(g, W / 2, 6, 5); g.fillStyle = '#ccc'; g.fill();
  },
};
T.kei = {
  name: '경차', W: 60, size: 0.76, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 18, ws: 18, roof: 72, rear: 14, r: 10, rf: 12, rt: 6, ax2: 0.18, ax1: 0.82, tw: 9, tl: 20, ri: 7 });
  },
};
T.smart = {
  name: '초소형차', W: 62, size: 0.62, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 22, ws: 30, roof: 44, rear: 26, r: 26, tw: 10, tl: 22, ax2: 0.16, ax1: 0.84, roofColor: o.roof ?? '#2b2f36', ri: 9 });
  },
};
T.ev = {
  name: '전기차', W: 60, size: 0.95, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 34, ws: 22, roof: 40, rear: 18, r: 22, noGrille: true, panorama: true, metal: true, rim: true, lamp: { w: 16, h: 3, inset: 3, color: '#e6f4ff' } });
    rr(g, W * 0.18, VEH_LEN - 9, W * 0.64, 2, 1); g.fillStyle = '#bfe4ff'; g.fill();       // 일자 라이트
    text(g, '⚡', W / 2, 112, 10, 'rgba(255,255,255,0.8)');
  },
};
T.crossover = {
  name: '쿠페SUV', W: 62, size: 0.97, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 34, ws: 16, roof: 38, rear: 22, r: 16, tw: 10, tl: 26, rim: true });
  },
};
T.crewcab = {
  name: '더블캡픽업', W: 64, size: 1.0, draw: (g, W, c, o) => {
    const p = passenger(g, W, c, { hood: 30, ws: 14, roof: 38, rear: 8, r: 8, tw: 10, tl: 26 });
    rr(g, 5, 7, W - 10, p.yRear - 11, 3); g.fillStyle = '#1d1f23'; g.fill();
    for (let y = 12; y < p.yRear - 6; y += 6) line(g, 7, y, W - 7, y, 'rgba(255,255,255,0.1)', 1.5);
    if (o.cargo) { rr(g, 12, 12, W - 24, 16, 3); g.fillStyle = '#2e7d32'; g.fill(); line(g, 12, 20, W - 12, 20, 'rgba(0,0,0,0.3)'); }
  },
};
T.hotrod = {
  name: '핫로드', W: 62, size: 0.9, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    tire(g, -3, 14, 15, 32); tire(g, W - 12, 14, 15, 32);       // 큰 뒷바퀴
    tire(g, 2, 100, 9, 22); tire(g, W - 11, 100, 9, 22);
    paint(g, 8, 8, W - 16, H - 12, 10, c, { shadow: true, metal: true });
    // 크롬 엔진 블로어
    rr(g, W / 2 - 11, 96, 22, 30, 4);
    const cg = g.createLinearGradient(W / 2 - 11, 0, W / 2 + 11, 0); cg.addColorStop(0, '#777'); cg.addColorStop(0.5, '#fff'); cg.addColorStop(1, '#666');
    g.fillStyle = cg; g.fill();
    for (let y = 99; y < 124; y += 4) line(g, W / 2 - 10, y, W / 2 + 10, y, 'rgba(0,0,0,0.3)');
    // 불꽃 무늬
    g.fillStyle = '#ff8a1e';
    [W * 0.2, W * 0.8].forEach(x => { g.beginPath(); g.moveTo(x, 92); g.quadraticCurveTo(x + 4, 76, x, 64); g.quadraticCurveTo(x - 4, 76, x, 92); g.fill(); });
    glass(g, () => trap(g, 13, W - 13, 70, 12, W - 12, 84), 12, 70, W - 24, 14);
    roofPanel(g, 14, 40, W - 28, 30, 5, o.roof ?? '#1d1d1f');
    taillights(g, W, 10, { inset: 10, w: 8 });
  },
};
T.surf = {
  name: '서핑카', W: 58, size: 0.95, draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 32, ws: 18, roof: 52, rear: 12, rails: true, ax2: 0.2 });
    // 서핑보드 두 장
    [['#ff9fd0', -1], ['#7cd6ff', 1]].forEach(([bc, k]) => {
      g.save(); g.translate(W / 2 + k * 8, p.yRoof + 26); g.rotate(k * 0.06);
      g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 3; g.shadowOffsetY = 2;
      g.beginPath(); g.ellipse(0, 0, 6, 34, 0, 0, Math.PI * 2); g.fillStyle = bc; g.fill(); g.restore();
      line(g, W / 2 + k * 8, p.yRoof - 6, W / 2 + k * 8, p.yRoof + 58, 'rgba(255,255,255,0.7)', 1);
    });
  },
};
T.interceptor = {
  name: '경찰스포츠카', W: 62, size: 0.92, fixed: ['#2b2f36', '#f4f6f8'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 46, ws: 20, roof: 24, rear: 16, r: 18, tw: 10, tl: 26, metal: true, roofColor: c });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 18); g.clip(); g.fillStyle = c === '#2b2f36' ? '#f4f6f8' : '#1e63d0'; g.fillRect(0, p.yHood + 14, W, 6); g.restore();
    lightbar(g, W, p.yRoof + 8);
    text(g, 'POLICE', W / 2, p.yHood + 30, 7, c === '#2b2f36' ? '#f4f6f8' : '#1f3b73');
  },
};
T.blackcab = {
  name: '블랙캡', W: 60, size: 0.92, fixed: ['#1d1d1f', '#8e24aa', '#1e63d0'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 28, ws: 14, roof: 58, rear: 12, r: 18, rf: 22, rt: 14, ri: 8 });
    rr(g, W * 0.3, p.yRoof + 8, W * 0.4, 10, 3); g.fillStyle = '#ffc928'; g.fill();
    text(g, 'TAXI', W / 2, p.yRoof + 13.5, 6.5, '#222');
  },
};
T.pizza = {
  name: '피자배달차', W: 58, size: 0.82, fixed: ['#e53935', '#2e7d32'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 26, ws: 18, roof: 50, rear: 14, r: 18, ax2: 0.2 });
    // 지붕 위 피자 조각 간판
    g.save(); g.translate(W / 2, p.yRoof + 26);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
    g.beginPath(); g.moveTo(-16, -14); g.lineTo(16, -14); g.lineTo(0, 18); g.closePath(); g.fillStyle = '#ffcf5c'; g.fill(); g.restore();
    g.save(); g.translate(W / 2, p.yRoof + 26);
    rr(g, -17, -17, 34, 6, 3); g.fillStyle = '#c98a3a'; g.fill();
    [[-6, -6], [5, -4], [0, 4]].forEach(([x, y]) => { circle(g, x, y, 3.2); g.fillStyle = '#d6332a'; g.fill(); });
    g.restore();
  },
};
T.swat = {
  name: '특공대차', W: 64, size: 1.0, fixed: ['#2b2f36', '#3a4a6b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.8], { tw: 11, tl: 26, out: 2.5 });
    paint(g, 0, 4, W, H - 8, 6, c, { shadow: true, rf: 10, rt: 4 });
    glass(g, () => trap(g, 8, W - 8, H - 34, 6, W - 6, H - 22), 6, H - 34, W - 12, 12);
    roofPanel(g, 6, 14, W - 12, H - 52, 4, shade(c, 0.1));
    rr(g, W / 2 - 10, 46, 20, 20, 3); g.fillStyle = '#1b1b1e'; g.fill();        // 해치
    circle(g, W / 2, 56, 6); g.fillStyle = '#444'; g.fill();
    text(g, 'SWAT', W / 2, 90, 10, '#f4f6f8');
    lightbar(g, W, H - 40);
    headlights(g, W, H - 10, { w: 9, h: 5 });
    rr(g, 2, H - 8, W - 4, 5, 2); g.fillStyle = '#111'; g.fill();               // 범퍼
  },
};
T.policebike = {
  name: '경찰오토바이', W: 40, size: 0.68, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    T.moto.draw(g, W, c);
    rr(g, W / 2 - 14, 18, 28, 18, 4); g.fillStyle = '#1f3b73'; g.fill();          // 짐통
    text(g, '경찰', W / 2, 27, 7, '#fff');
    circle(g, W / 2 - 8, 40, 3); g.fillStyle = '#ff2a2a'; g.fill();
    circle(g, W / 2 + 8, 40, 3); g.fillStyle = '#2a6bff'; g.fill();
  },
};
T.airportfire = {
  name: '공항소방차', W: 70, size: 1.18, fixed: ['#c6e03a', '#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.4, H * 0.78], { tw: 11, tl: 24, out: 2.5 });
    paint(g, 0, 4, W, H - 10, 10, c, { shadow: true, rf: 16, rt: 8 });
    glass(g, () => trap(g, 8, W - 8, H - 30, 4, W - 4, H - 14), 4, H - 30, W - 8, 16);
    roofPanel(g, 8, 10, W - 16, H - 44, 6, shade(c, 0.12));
    // 물대포 (터렛)
    circle(g, W / 2, H - 42, 9); g.fillStyle = '#888'; g.fill();
    rr(g, W / 2 - 3, H - 42, 6, 30, 2); g.fillStyle = '#ddd'; g.fill();
    for (let y = 20; y < H - 60; y += 14) line(g, 12, y, W - 12, y, 'rgba(0,0,0,0.15)', 2);
    lightbar(g, W, 14, ['#ff2a2a', '#ff2a2a']);
    headlights(g, W, H - 10, { w: 10, h: 5 });
  },
};
T.rescue = {
  name: '구조공작차', W: 64, size: 1.08, fixed: ['#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 0, 4, W, H - 44, 4, c, { shadow: true });
    // 장비함들
    for (let y = 8; y < H - 46; y += 16) { rr(g, 3, y, 10, 13, 2); g.fillStyle = '#b81d22'; g.fill(); rr(g, W - 13, y, 10, 13, 2); g.fill(); }
    // 크레인 붐
    rr(g, W / 2 - 7, 10, 14, 74, 3); g.fillStyle = '#f4f6f8'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    circle(g, W / 2, 80, 8); g.fillStyle = '#555'; g.fill();
    circle(g, W / 2, 12, 4); g.fillStyle = '#222'; g.fill();
    cab(g, W, c, { len: 36, y: H - 40 });
    lightbar(g, W, H - 40, ['#ff2a2a', '#ff2a2a']);
  },
};
T.coastguard = {
  name: '보트트레일러', W: 62, size: 1.1, draw: (g, W, c) => {
    const H = VEH_LEN;
    // 보트 (뒤)
    tire(g, 2, 26, 7, 14); tire(g, W - 9, 26, 7, 14);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.beginPath(); g.moveTo(10, 6); g.lineTo(W - 10, 6); g.lineTo(W - 8, 46); g.quadraticCurveTo(W / 2, 80, 8, 46); g.closePath();
    g.fillStyle = '#f4f6f8'; g.fill(); g.restore();
    g.beginPath(); g.moveTo(14, 10); g.lineTo(W - 14, 10); g.lineTo(W - 12, 44); g.quadraticCurveTo(W / 2, 72, 12, 44); g.closePath(); g.fillStyle = '#1e63d0'; g.fill();
    rr(g, W / 2 - 9, 20, 18, 14, 3); g.fillStyle = '#e8e8e8'; g.fill();
    line(g, W / 2, 62, W / 2, 76, '#555', 2.5);
    // 끄는 차 (앞)
    scaledPassenger(g, 4, 66, 0.52, (W - 8) / 0.52, c, { hood: 34, ws: 16, roof: 50, rear: 10, r: 12, tw: 9, tl: 26, rails: true });
  },
};
T.armytruck = {
  name: '군용트럭', W: 64, size: 1.08, fixed: ['#556b2f'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 11, tl: 22, out: 2.5 });
    paint(g, 1, 3, W - 2, H - 46, 10, '#6b7a45', { shadow: true });
    for (let y = 10; y < H - 46; y += 14) line(g, 2, y, W - 2, y, 'rgba(0,0,0,0.25)', 2);      // 천막 갈비뼈
    camo(g, W, 1, 3, W - 2, H - 46);
    cab(g, W, c, { len: 38, y: H - 42 });
    camo(g, W, 0, H - 42, W, 40);
  },
};
T.humvee = {
  name: '군용지프', W: 70, size: 0.98, fixed: ['#6b7a45', '#c9b27c'], draw: (g, W, c) => {
    passenger(g, W, c, { hood: 40, ws: 12, roof: 44, rear: 6, r: 8, tw: 12, tl: 28, ri: 10, gi: 6 });
    camo(g, W, 0, 0, W, VEH_LEN);
    rr(g, W / 2 - 8, 40, 16, 16, 3); g.fillStyle = '#333'; g.fill();
  },
};
T.armored = {
  name: '장갑차', W: 68, size: 1.1, fixed: ['#556b2f'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.18, H * 0.48, H * 0.78], { tw: 12, tl: 26, out: 3 });
    g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 9; g.shadowOffsetY = 5;
    g.beginPath(); g.moveTo(8, 4); g.lineTo(W - 8, 4); g.lineTo(W, 20); g.lineTo(W, H - 24); g.lineTo(W - 14, H - 4); g.lineTo(14, H - 4); g.lineTo(0, H - 24); g.lineTo(0, 20); g.closePath();
    g.fillStyle = c; g.fill(); g.restore();
    g.save();
    g.beginPath(); g.moveTo(8, 4); g.lineTo(W - 8, 4); g.lineTo(W, 20); g.lineTo(W, H - 24); g.lineTo(W - 14, H - 4); g.lineTo(14, H - 4); g.lineTo(0, H - 24); g.lineTo(0, 20); g.closePath(); g.clip();
    camo(g, W, 0, 0, W, H);
    g.restore();
    circle(g, W / 2, 58, 18); g.fillStyle = shade(c, -0.2); g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
    rr(g, W / 2 - 3, 58, 6, 60, 2); g.fillStyle = '#333'; g.fill();               // 포신
    glass(g, () => rr(g, W * 0.3, H - 26, W * 0.4, 8, 2), W * 0.3, H - 26, W * 0.4, 8);
  },
};
T.loader = {
  name: '휠로더', W: 66, size: 1.05, fixed: ['#fdd835', '#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -3, 12, 16, 30); tire(g, W - 13, 12, 16, 30);
    tire(g, -3, 68, 16, 30); tire(g, W - 13, 68, 16, 30);
    paint(g, 10, 6, W - 20, 40, 8, c, { shadow: true });                          // 뒤 엔진부
    rr(g, 16, 10, W - 32, 16, 4); g.fillStyle = '#333'; g.fill();
    paint(g, 12, 48, W - 24, 52, 8, c, { shadow: true });                         // 앞 운전석부 (꺾임)
    glass(g, () => rr(g, 18, 56, W - 36, 30, 5), 18, 56, W - 36, 30);
    roofPanel(g, 20, 58, W - 40, 22, 4, shade(c, 0.1));
    rr(g, 18, 100, 6, 18, 2); g.fillStyle = '#444'; g.fill(); rr(g, W - 24, 100, 6, 18, 2); g.fill();
    // 큰 버킷
    rr(g, 0, 114, W, 20, 4);
    const bg = g.createLinearGradient(0, 114, 0, 134); bg.addColorStop(0, '#9aa0a8'); bg.addColorStop(1, '#4a4d54');
    g.fillStyle = bg; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
    g.fillStyle = '#ddd'; for (let x = 4; x < W - 4; x += 8) g.fillRect(x, 132, 4, 4);
  },
};
T.backhoe = {
  name: '굴삭로더', W: 64, size: 1.05, fixed: ['#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -3, 22, 15, 30); tire(g, W - 12, 22, 15, 30);
    tire(g, 2, 86, 10, 20); tire(g, W - 12, 86, 10, 20);
    paint(g, 8, 20, W - 16, 86, 8, c, { shadow: true });
    glass(g, () => rr(g, 14, 30, W - 28, 32, 5), 14, 30, W - 28, 32);
    roofPanel(g, 16, 32, W - 32, 26, 4, shade(c, 0.1));
    // 앞 버킷
    rr(g, 2, 112, W - 4, 18, 4); g.fillStyle = '#7a7f87'; g.fill();
    // 뒤 굴삭 팔
    rr(g, W / 2 - 5, 0, 10, 28, 3); g.fillStyle = shade(c, -0.1); g.fill();
    rr(g, W / 2 - 9, -2, 18, 10, 3); g.fillStyle = '#555'; g.fill();
  },
};
T.bigcrane = {
  name: '대형크레인', W: 66, size: 1.2, fixed: ['#e53935', '#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.1, H * 0.24, H * 0.38, H * 0.62, H * 0.84], { tw: 9, tl: 16 });
    paint(g, 0, 2, W, H - 4, 5, '#5b6068', { shadow: true });
    cab(g, W, c, { len: 26, y: H - 30 });
    circle(g, W / 2, 40, 20); g.fillStyle = '#3a3d42'; g.fill();
    paint(g, 6, 22, W - 12, 34, 6, c);
    // 긴 텔레스코픽 붐
    [[16, 0], [12, 0.15], [9, 0.3]].forEach(([w, k]) => {
      rr(g, W / 2 - w / 2, 30, w, 104, 3);
      const bg = g.createLinearGradient(W / 2 - w / 2, 0, W / 2 + w / 2, 0);
      bg.addColorStop(0, shade(c, -0.3 + k)); bg.addColorStop(0.5, shade(c, 0.2 + k)); bg.addColorStop(1, shade(c, -0.35 + k));
      g.fillStyle = bg; g.fill();
    });
    rr(g, 0, 50, 6, 20, 2); g.fillStyle = '#333'; g.fill(); rr(g, W - 6, 50, 6, 20, 2); g.fill();   // 아웃트리거
  },
};
T.paver = {
  name: '아스팔트피니셔', W: 68, size: 1.0, fixed: ['#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tracks(g, W, H * 0.72);
    rr(g, 4, 96, W - 8, 40, 4); g.fillStyle = '#5a5d63'; g.fill();               // 호퍼
    for (let i = 0; i < 22; i++) { circle(g, 10 + (i * 31) % (W - 20), 100 + (i * 17) % 32, 2.5); g.fillStyle = '#2a2a2a'; g.fill(); }
    paint(g, 10, 30, W - 20, 64, 6, c, { shadow: true });
    seatTop(g, 20, 44, 14, 14); seatTop(g, W - 34, 44, 14, 14);
    rr(g, -4, 2, W + 8, 18, 3); g.fillStyle = '#3a3d42'; g.fill();               // 스크리드
  },
};
T.skidsteer = {
  name: '스키드로더', W: 60, size: 0.72, fixed: ['#fdd835', '#fb8c00', '#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -3, 30, 16, 30); tire(g, W - 13, 30, 16, 30);
    tire(g, -3, 70, 16, 30); tire(g, W - 13, 70, 16, 30);
    paint(g, 9, 22, W - 18, 84, 10, c, { shadow: true });
    glass(g, () => rr(g, 15, 54, W - 30, 34, 5), 15, 54, W - 30, 34);
    roofPanel(g, 16, 56, W - 32, 26, 4, '#2b2b2b');
    rr(g, 6, 104, 6, 16, 2); g.fillStyle = '#444'; g.fill(); rr(g, W - 12, 104, 6, 16, 2); g.fill();
    rr(g, 0, 116, W, 18, 4); g.fillStyle = '#7a7f87'; g.fill();
  },
};
T.bucket = {
  name: '고소작업차', W: 62, size: 1.05, fixed: ['#f4f6f8', '#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.16, H * 0.3, H * 0.8], { tw: 9, tl: 20 });
    paint(g, 1, 3, W - 2, H - 44, 4, '#8a8f98', { shadow: true });
    circle(g, W / 2, 24, 12); g.fillStyle = '#555'; g.fill();
    rr(g, W / 2 - 5, 22, 10, 90, 3); g.fillStyle = '#f4f6f8'; g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    rr(g, W / 2 - 12, 104, 24, 18, 3); g.fillStyle = '#fdd835'; g.fill();       // 작업 바스켓
    helmet(g, W / 2, 113, 5, '#fdd835');
    cab(g, W, c, { len: 36, y: H - 40 });
    lightbar(g, W, H - 40, ['#ffb300', '#ffb300']);
  },
};
T.drill = {
  name: '천공기', W: 64, size: 1.05, fixed: ['#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tracks(g, W, H * 0.8);
    paint(g, 10, 10, W - 20, 70, 8, c, { shadow: true });
    glass(g, () => rr(g, W * 0.5, 50, W * 0.3, 24, 4), W * 0.5, 50, W * 0.3, 24);
    // 긴 드릴 마스트
    rr(g, W * 0.18, 60, 12, 76, 2); g.fillStyle = '#9aa0a8'; g.fill();
    g.strokeStyle = '#555'; g.lineWidth = 1;
    for (let y = 64; y < 134; y += 6) { g.beginPath(); g.moveTo(W * 0.18, y); g.lineTo(W * 0.18 + 12, y + 4); g.stroke(); }
  },
};
T.reefer = {
  name: '냉동탑차', W: 62, size: 1.05, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 1, 3, W - 2, H - 46, 4, c, { shadow: true });
    rr(g, 8, H - 56, W - 16, 10, 3); g.fillStyle = '#5a5d63'; g.fill();           // 냉동기
    for (let x = 12; x < W - 12; x += 4) line(g, x, H - 55, x, H - 47, 'rgba(255,255,255,0.3)');
    circle(g, W / 2, 40, 13); g.fillStyle = '#ffffff'; g.fill();
    text(g, '❄', W / 2, 40, 20, '#4fc3f7');
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.semi = {
  name: '트레일러', W: 60, size: 1.22, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.06, H * 0.14, H * 0.22, H * 0.72, H * 0.86], { tw: 8, tl: 12 });
    paint(g, 1, 0, W - 2, H - 40, 2, tint(c, 0.1), { shadow: true });
    for (let y = 8; y < H - 40; y += 10) line(g, 3, y, W - 3, y, 'rgba(0,0,0,0.1)');
    rr(g, W / 2 - 3, H - 42, 6, 6, 2); g.fillStyle = '#222'; g.fill();           // 연결부
    cab(g, W, c, { len: 32, y: H - 34 });
    rr(g, 2, H - 40, 6, 10, 2); g.fillStyle = '#ccc'; g.fill(); rr(g, W - 8, H - 40, 6, 10, 2); g.fill();  // 배기통
  },
};
T.moving = {
  name: '이삿짐차', W: 62, size: 1.05, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 1, 3, W - 2, H - 46, 4, c, { shadow: true });
    // 사다리차 붙음
    rr(g, W - 18, 6, 12, H - 52, 2); g.fillStyle = '#fdd835'; g.fill();
    g.fillStyle = '#c98a00'; for (let y = 10; y < H - 48; y += 6) g.fillRect(W - 16, y, 8, 1.5);
    // 상자들
    [[6, 10, 20, 16, '#c8945a'], [6, 30, 22, 20, '#b07b44'], [8, 54, 18, 14, '#d9a35b']].forEach(([x, y, w, h, bc]) => {
      rr(g, x, y, w, h, 2); g.fillStyle = bc; g.fill(); line(g, x, y + h / 2, x + w, y + h / 2, 'rgba(0,0,0,0.3)');
    });
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.bakery = {
  name: '빵배달밴', W: 60, size: 0.95, draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: tint(c) });
    // 지붕 위 빵
    g.save(); g.translate(W / 2, 60);
    g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
    g.beginPath(); g.ellipse(0, 0, 14, 26, 0, 0, Math.PI * 2);
    const bg = g.createRadialGradient(-4, -8, 2, 0, 0, 26); bg.addColorStop(0, '#f2c27a'); bg.addColorStop(1, '#a8652a');
    g.fillStyle = bg; g.fill(); g.restore();
    g.strokeStyle = 'rgba(255,240,210,0.7)'; g.lineWidth = 2;
    [-12, -2, 8].forEach(y => { g.beginPath(); g.moveTo(W / 2 - 8, 60 + y); g.lineTo(W / 2 + 8, 60 + y + 5); g.stroke(); });
  },
};
T.cargobike = {
  name: '짐자전거', W: 48, size: 0.7, draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, W / 2 - 3, 6, 6, 26);
    tire(g, 0, 96, 6, 24); tire(g, W - 6, 96, 6, 24);
    paint(g, 4, 84, W - 8, 46, 4, c, { shadow: true });                             // 앞 짐칸
    rr(g, 8, 88, W - 16, 38, 3); g.fillStyle = shade(c, -0.3); g.fill();
    [[10, 92, 12, '#c8945a'], [24, 100, 14, '#e2b47c']].forEach(([x, y, s, bc]) => { rr(g, x, y, s, s, 2); g.fillStyle = bc; g.fill(); });
    rr(g, W / 2 - 2, 30, 4, 56, 2); g.fillStyle = '#444'; g.fill();
    rr(g, 2, 76, W - 4, 4, 2); g.fillStyle = '#333'; g.fill();                      // 핸들
    helmet(g, W / 2, 58, 9, '#4fc3f7');
  },
};
T.milk = {
  name: '우유탱크차', W: 60, size: 1.05, fixed: ['#1e63d0'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.28, H * 0.8], { tw: 9, tl: 21 });
    paint(g, 2, 3, W - 4, H - 46, (W - 4) / 2, '#ffffff', { shadow: true, metal: true });
    g.save(); rr(g, 2, 3, W - 4, H - 46, (W - 4) / 2); g.clip();
    g.fillStyle = '#1d1d1f';
    [[14, 20, 9], [40, 34, 7], [20, 60, 10], [44, 76, 8], [12, 86, 6]].forEach(([x, y, r]) => { g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0.5, 0, Math.PI * 2); g.fill(); });
    g.restore();
    text(g, 'MILK', W / 2, 48, 9, '#1e63d0', -Math.PI / 2);
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.gastruck = {
  name: '가스배달트럭', W: 60, size: 0.95, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.8], { tw: 9, tl: 22 });
    trailerBed(g, W, 4, H - 46, '#8a8f98');
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) {
      const x = 12 + k * (W - 24) / 2, y = 14 + r * 22;
      circle(g, x, y, 8);
      const cg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 8); cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#9aa0a8');
      g.fillStyle = cg; g.fill(); circle(g, x, y, 3); g.fillStyle = '#e53935'; g.fill();
    }
    cab(g, W, c, { len: 40, y: H - 44 });
  },
};
T.doubledecker = {
  name: '2층버스', W: 58, size: 1.12, fixed: ['#e53935', '#1e63d0'], draw: (g, W, c) => {
    bus(g, W, c, { roof: shade(c, 0.1) });
    // 2층 창문 지붕 위
    for (let y = 18; y < VEH_LEN - 34; y += 16) glass(g, () => rr(g, 9, y, W - 18, 11, 3), 9, y, W - 18, 11);
    rr(g, W * 0.6, 20, W * 0.25, 18, 3); g.fillStyle = '#2b2b2b'; g.fill();          // 계단 해치
  },
};
T.bendybus = {
  name: '굴절버스', W: 54, size: 1.22, fixed: ['#2e7d32', '#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.1, H * 0.48, H * 0.84], { tw: 7, tl: 14, out: 1.2 });
    paint(g, 0, 2, W, 64, 8, c, { shadow: true, rf: 3 });
    paint(g, 0, 74, W, 64, 8, c, { shadow: true, rt: 3 });
    // 주름 연결부
    rr(g, 3, 64, W - 6, 12, 2); g.fillStyle = '#2b2b2b'; g.fill();
    for (let y = 66; y < 76; y += 2.5) line(g, 4, y, W - 4, y, 'rgba(255,255,255,0.2)');
    roofPanel(g, 5, 8, W - 10, 52, 4, tint(c)); roofPanel(g, 5, 80, W - 10, 40, 4, tint(c));
    glass(g, () => trap(g, 5, W - 5, H - 18, 3, W - 3, H - 7), 3, H - 18, W - 6, 11);
    for (let y = 8; y < H - 20; y += 13) if (y < 60 || y > 78) { glass(g, () => rr(g, 0.8, y, 3, 10, 1), 0.8, y, 3, 10); glass(g, () => rr(g, W - 3.8, y, 3, 10, 1), W - 3.8, y, 3, 10); }
    headlights(g, W, H - 6, { w: 8, h: 3 });
  },
};
T.stairtruck = {
  name: '공항계단차', W: 60, size: 1.0, fixed: ['#f4f6f8', '#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.8], { tw: 9, tl: 20 });
    paint(g, 2, 4, W - 4, H - 8, 6, '#8a8f98', { shadow: true });
    // 계단
    rr(g, 10, 6, W - 20, 92, 2); g.fillStyle = '#d5d8dd'; g.fill();
    g.fillStyle = '#9aa0a8'; for (let y = 10; y < 96; y += 6) g.fillRect(10, y, W - 20, 2);
    rr(g, 6, 6, 4, 92, 2); g.fillStyle = c; g.fill(); rr(g, W - 10, 6, 4, 92, 2); g.fill();      // 난간
    cab(g, W, c, { len: 32, y: H - 36 });
  },
};
T.tug = {
  name: '수하물견인차', W: 56, size: 0.95, fixed: ['#fdd835', '#2e7d32'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 짐 수레 2대
    [4, 38].forEach(y => {
      tire(g, 4, y + 4, 6, 10); tire(g, W - 10, y + 4, 6, 10);
      rr(g, 8, y, W - 16, 30, 3); g.fillStyle = '#9aa0a8'; g.fill();
      [['#e53935', 10, 3], ['#1e63d0', 28, 5], ['#8e24aa', 14, 16]].forEach(([bc, x, yy]) => { rr(g, x, y + yy, 14, 10, 2); g.fillStyle = bc; g.fill(); });
      line(g, W / 2, y + 30, W / 2, y + 36, '#333', 2);
    });
    // 견인차
    tire(g, 2, 84, 9, 16); tire(g, W - 11, 84, 9, 16); tire(g, 2, 116, 9, 16); tire(g, W - 11, 116, 9, 16);
    paint(g, 6, 76, W - 12, 60, 8, c, { shadow: true });
    seatTop(g, W / 2 - 9, 88, 18, 14);
    headlights(g, W, H - 8, { w: 8, h: 4, inset: 8 });
  },
};
T.zamboni = {
  name: '정빙차', W: 62, size: 0.95, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.24, H * 0.72], { tw: 9, tl: 20 });
    paint(g, 2, 4, W - 4, H - 8, 10, c, { shadow: true });
    rr(g, 8, 10, W - 16, 56, 6); g.fillStyle = '#4fc3f7'; g.fill();               // 물탱크
    for (let i = 0; i < 6; i++) { circle(g, 14 + i * 7, 20 + (i % 2) * 20, 3); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill(); }
    seatTop(g, W / 2 - 10, 76, 20, 16, '#1e63d0');
    rr(g, 0, H - 16, W, 10, 3); g.fillStyle = '#5a5d63'; g.fill();              // 정빙 판
    text(g, '❄', W / 2, 40, 18, '#ffffff');
  },
};
T.mower = {
  name: '잔디깎이차', W: 58, size: 0.72, fixed: ['#2e7d32', '#e53935', '#fdd835'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -2, 14, 14, 28); tire(g, W - 12, 14, 14, 28);
    tire(g, 4, 100, 9, 18); tire(g, W - 13, 100, 9, 18);
    rr(g, -2, 56, W + 4, 32, 6); g.fillStyle = '#5a5d63'; g.fill();               // 깎는 날 덮개
    paint(g, 8, 10, W - 16, 120, 12, c, { shadow: true });
    seatTop(g, W / 2 - 12, 22, 24, 22, '#1d1d1f');
    circle(g, W / 2, 62, 7); g.lineWidth = 2.5; g.strokeStyle = '#111'; g.stroke();
    for (let y = 84; y < 124; y += 5) line(g, 14, y, W - 14, y, 'rgba(0,0,0,0.25)');
  },
};
T.atv = {
  name: '사륜바이크', W: 60, size: 0.7, draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -2, 18, 15, 30); tire(g, W - 13, 18, 15, 30);
    tire(g, -2, 92, 15, 28); tire(g, W - 13, 92, 15, 28);
    paint(g, 6, 8, W - 12, 34, 10, c, { shadow: true });
    paint(g, 6, 90, W - 12, 40, 12, c, { shadow: true });
    rr(g, W / 2 - 10, 34, 20, 60, 8); g.fillStyle = '#2b2b2b'; g.fill();
    rr(g, 4, 86, W - 8, 4, 2); g.fillStyle = '#333'; g.fill();                     // 핸들
    helmet(g, W / 2, 66, 10, c);
    headlights(g, W, H - 14, { w: 9, h: 5, inset: 12 });
  },
};
T.snowmobile = {
  name: '스노모빌', W: 56, size: 0.75, draw: (g, W, c) => {
    const H = VEH_LEN;
    rr(g, W / 2 - 14, 4, 28, 70, 6); g.fillStyle = '#1d1d1f'; g.fill();           // 궤도
    g.strokeStyle = 'rgba(255,255,255,0.18)'; for (let y = 8; y < 72; y += 5) line(g, W / 2 - 13, y, W / 2 + 13, y, 'rgba(255,255,255,0.18)', 1.2);
    // 스키 두 개
    [4, W - 12].forEach(x => { rr(g, x, 92, 8, 46, 4); g.fillStyle = '#c9ced6'; g.fill(); rr(g, x, 132, 8, 6, 3); g.fillStyle = '#888'; g.fill(); });
    paint(g, W / 2 - 16, 40, 32, 90, 14, c, { shadow: true });
    glass(g, () => trap(g, W / 2 - 10, W / 2 + 10, 88, W / 2 - 14, W / 2 + 14, 98), W / 2 - 14, 88, 28, 10, { light: true });
    seatTop(g, W / 2 - 9, 44, 18, 36, '#1d1d1f');
    helmet(g, W / 2, 68, 9, '#ffffff');
  },
};
T.minitrain = {
  name: '꼬마기차', W: 56, size: 0.95, fixed: ['#e53935', '#1e63d0', '#2e7d32'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.48, H * 0.76], { tw: 8, tl: 14 });
    paint(g, 2, 50, W - 4, 86, 8, c, { shadow: true });
    roofPanel(g, 6, 50, W - 12, 34, 4, '#1d1d1f');                                 // 운전실 지붕
    // 보일러 + 굴뚝
    rr(g, 8, 86, W - 16, 44, 18); const bg2 = g.createLinearGradient(8, 0, W - 8, 0);
    bg2.addColorStop(0, '#222'); bg2.addColorStop(0.5, '#555'); bg2.addColorStop(1, '#222'); g.fillStyle = bg2; g.fill();
    circle(g, W / 2, 118, 8); g.fillStyle = '#111'; g.fill(); circle(g, W / 2, 118, 5); g.fillStyle = '#333'; g.fill();
    circle(g, W / 2, 100, 4); g.fillStyle = '#ffd24d'; g.fill();
    // 뒤 객차
    paint(g, 6, 2, W - 12, 42, 6, tint(c, 0.12), { shadow: true });
    seatTop(g, 12, 10, W - 24, 10, '#8b2b2b'); seatTop(g, 12, 26, W - 24, 10, '#8b2b2b');
    line(g, W / 2, 44, W / 2, 50, '#333', 3);
    headlights(g, W, H - 6, { w: 10, h: 4, inset: W / 2 - 5 });
  },
};
T.lowrider = {
  name: '컨버터블SUV', W: 62, size: 0.95, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 34, ws: 6, roof: 64, rear: 0, open: true, r: 12, tw: 10, tl: 26, seat: o.seat ?? '#3b3b3b' });
    rr(g, 4, 52, W - 8, 5, 2); g.fillStyle = '#2b2b2b'; g.fill();                  // 롤바
  },
};
T.wrecker = {
  name: '대형견인차', W: 64, size: 1.1, fixed: ['#fb8c00', '#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.26, H * 0.8], { tw: 10, tl: 20 });
    paint(g, 0, 10, W, H - 50, 5, '#3a3d42', { shadow: true });
    rr(g, W / 2 - 6, 0, 12, 70, 3); g.fillStyle = '#fdd835'; g.fill();
    rr(g, W / 2 - 14, -2, 28, 8, 3); g.fillStyle = '#333'; g.fill();
    for (let y = 8; y < 68; y += 8) line(g, W / 2 - 6, y, W / 2 + 6, y + 4, 'rgba(0,0,0,0.4)', 1.5);
    cab(g, W, c, { len: 40, y: H - 44 });
    lightbar(g, W, H - 44, ['#ffb300', '#ffb300']);
  },
};
T.vanpolice = {
  name: '경찰승합차', W: 60, size: 1.0, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: '#f4f6f8' });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 12); g.clip(); g.fillStyle = '#1f3b73'; g.fillRect(0, 70, W, 8); g.fillRect(0, 100, 4, 30); g.fillRect(W - 4, 100, 4, 30); g.restore();
    lightbar(g, W, 92);
    text(g, '경찰', W / 2, 50, 11, '#1f3b73');
  },
};
T.campervan = {
  name: '캠핑밴', W: 60, size: 0.98, draw: (g, W, c) => {
    vanBody(g, W, c);
    rr(g, 8, 22, W - 16, 52, 6); g.fillStyle = tint(c, 0.3); g.fill();             // 팝업 지붕
    g.save(); rr(g, 8, 22, W - 16, 52, 6); g.clip(); for (let y = 22; y < 74; y += 6) line(g, 8, y, W - 8, y, 'rgba(0,0,0,0.12)'); g.restore();
    rr(g, 10, 78, W - 20, 10, 3); g.fillStyle = '#2b2b2b'; g.fill();               // 자전거 거치대
  },
};
T.supercar2 = {
  name: '레이싱GT', W: 64, size: 0.95, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 44, ws: 20, roof: 22, rear: 18, r: 16, rf: 22, tw: 11, tl: 28, metal: true, rim: true, ri: 15, bpillar: false });
    stripes(g, W, o.stripe ?? '#ffffff');
    circle(g, W / 2, 98, 9); g.fillStyle = '#fff'; g.fill();
    text(g, String(o.num ?? 8), W / 2, 98.5, 11, '#111');
    rr(g, 0, 6, W, 7, 2); g.fillStyle = '#1d1d1f'; g.fill();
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


// 차종별 크기 느낌 (명시 안 한 것)
// ── 토미카 목록에서 영감 받은 차들 (상표 없음) · 배치 1: 맛있는·재미난 트럭 ──
/** 짐칸 위 둥근 장식(케이크·도넛 등)이 차체 위에 떠 있는 그림자 */
function propShadow(g, draw) {
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 5; g.shadowOffsetX = 1.5; g.shadowOffsetY = 3;
  draw(); g.restore();
}
function sprinkle(g, cx, cy, r, n, seed = 1) {
  const cols = ['#ff5a8a', '#ffd23f', '#5ad1ff', '#7cdb6a', '#ffffff', '#b07cff'];
  for (let i = 0; i < n; i++) {
    const a = (i * 2.399 + seed) % (Math.PI * 2), d = r * (0.25 + ((i * 0.618 + seed) % 1) * 0.7);
    g.save(); g.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.rotate(a * 3);
    g.fillStyle = cols[i % cols.length]; g.fillRect(-2, -0.7, 4, 1.4); g.restore();
  }
}
/** 트럭 앞 운전석 + 평평한 짐칸 바닥. 반환: 짐칸 영역 */
function flatbed(g, W, c, { bed = '#6b5a48', cabLen = 36 } = {}) {
  const H = VEH_LEN;
  wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
  // 짐칸 테두리는 차 색, 안쪽 바닥은 짐에 어울리는 색 (아이가 '이 차는 무슨 색'을 짐과 헷갈리지 않게)
  paint(g, 2, 3, W - 4, H - 44, 3, c, { shadow: true });
  rr(g, 7, 8, W - 14, H - 54, 2); g.fillStyle = bed; g.fill();
  for (let y = 14; y < H - 46; y += 8) line(g, 8, y, W - 8, y, 'rgba(0,0,0,0.18)');
  cab(g, W, c, { len: cabLen, y: H - cabLen - 4 });
  return { x: 7, y: 8, w: W - 14, h: H - 54 };
}

T.cake = {
  name: '케이크트럭', W: 60, draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: tint(c) });
    const cx = W / 2, cy = 58;
    propShadow(g, () => { circle(g, cx, cy, 22); g.fillStyle = '#f7c6d0'; g.fill(); });
    circle(g, cx, cy, 22); const cg = g.createRadialGradient(cx - 7, cy - 7, 3, cx, cy, 22);
    cg.addColorStop(0, '#ffe3ea'); cg.addColorStop(1, '#e895a8'); g.fillStyle = cg; g.fill();
    // 생크림 물결
    g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = 16 + (i % 2 ? 2.2 : 0); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#fffaf5'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 0.6; g.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; circle(g, cx + Math.cos(a) * 11, cy + Math.sin(a) * 11, 3.4); g.fillStyle = '#e8283c'; g.fill(); circle(g, cx + Math.cos(a) * 11 - 1, cy + Math.sin(a) * 11 - 1, 1); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill(); }
    rr(g, cx - 1.6, cy - 6, 3.2, 10, 1); g.fillStyle = '#5ab0ff'; g.fill();
    circle(g, cx, cy - 7.5, 2.2); g.fillStyle = '#ffcf3a'; g.fill();
  },
};
T.donut = {
  name: '도넛트럭', W: 60, draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: '#f7f1e6' });
    const cx = W / 2, cy = 60;
    propShadow(g, () => { circle(g, cx, cy, 23); g.fillStyle = '#c98a4b'; g.fill(); });
    circle(g, cx, cy, 23); const dg = g.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 24);
    dg.addColorStop(0, '#e9b277'); dg.addColorStop(1, '#a86a33'); g.fillStyle = dg; g.fill();
    // 분홍 아이싱 (가장자리 울퉁불퉁)
    g.beginPath();
    for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2, r = 19 + Math.sin(i * 2.3) * 1.6; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ff8fb8'; g.fill();
    sprinkle(g, cx, cy, 17, 26, 3);
    circle(g, cx, cy, 7.5); g.fillStyle = shade(c, -0.2); g.fill();
    circle(g, cx, cy, 7.5); g.strokeStyle = '#a86a33'; g.lineWidth = 2; g.stroke();
  },
};
T.burger = {
  name: '햄버거트럭', W: 60, draw: (g, W, c) => {
    vanBody(g, W, c, { roofColor: '#ffffff' });
    awning(g, W, '#ffd23f', '#e53935', 92, 112);
    const cx = W / 2, cy = 56;
    propShadow(g, () => { circle(g, cx, cy, 23); g.fillStyle = '#7cb342'; g.fill(); });
    // 상추가 빵 밖으로 살짝
    g.beginPath();
    for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, r = 23 + (i % 2 ? 1.8 : -0.5); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#6cc04a'; g.fill();
    circle(g, cx, cy, 21); const bg = g.createRadialGradient(cx - 7, cy - 8, 3, cx, cy, 21);
    bg.addColorStop(0, '#f6c77a'); bg.addColorStop(1, '#c47a2c'); g.fillStyle = bg; g.fill();
    g.fillStyle = '#fff6dc';
    for (let i = 0; i < 14; i++) { const a = i * 2.4, d = 4 + (i * 5.3) % 13; g.save(); g.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 1.6, 0.8, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  },
};
T.fries = {
  name: '감자튀김트럭', W: 62, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#d6d9de' });
    const cx = W / 2, cy = b.y + b.h / 2;
    propShadow(g, () => { rr(g, cx - 20, cy - 30, 40, 52, 6); g.fillStyle = '#d62828'; g.fill(); });
    // 감자튀김 (위에서 본 막대들)
    const cols = ['#ffd54f', '#ffca28', '#ffe082', '#f9b931'];
    for (let i = 0; i < 18; i++) {
      const x = cx - 16 + (i * 7.3) % 32, y = cy - 34 + (i * 11.7) % 14;
      g.save(); g.translate(x, y); g.rotate(((i * 37) % 30 - 15) / 60);
      rr(g, -2.4, -9, 4.8, 18, 1.2); g.fillStyle = cols[i % 4]; g.fill(); g.strokeStyle = 'rgba(150,90,0,0.4)'; g.lineWidth = 0.5; g.stroke(); g.restore();
    }
    rr(g, cx - 20, cy - 20, 40, 42, 6); const pg = g.createLinearGradient(cx - 20, 0, cx + 20, 0);
    pg.addColorStop(0, '#a51717'); pg.addColorStop(0.4, '#ef3b3b'); pg.addColorStop(1, '#a51717'); g.fillStyle = pg; g.fill();
    // 웃는 얼굴 (상표 대신)
    circle(g, cx, cy + 2, 9); g.fillStyle = '#ffd23f'; g.fill();
    circle(g, cx - 3, cy, 1.3); g.fillStyle = '#7a3a00'; g.fill(); circle(g, cx + 3, cy, 1.3); g.fill();
    g.beginPath(); g.arc(cx, cy + 2.5, 4, 0.2, Math.PI - 0.2); g.strokeStyle = '#7a3a00'; g.lineWidth = 1.2; g.stroke();
  },
};
T.aquarium = {
  name: '수족관트럭', W: 62, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#8a939e' });
    rr(g, b.x, b.y, b.w, b.h, 4);
    const wg = g.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    wg.addColorStop(0, '#9fe3ff'); wg.addColorStop(0.5, '#3fb6e8'); wg.addColorStop(1, '#1a7fb8'); g.fillStyle = wg; g.fill();
    g.save(); rr(g, b.x, b.y, b.w, b.h, 4); g.clip();
    // 물결 무늬
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2;
    for (let y = b.y + 6; y < b.y + b.h; y += 9) { g.beginPath(); for (let x = b.x; x <= b.x + b.w; x += 4) g.lineTo(x, y + Math.sin(x / 4) * 1.5); g.stroke(); }
    // 물고기
    const fish = (x, y, s, col, rot) => {
      g.save(); g.translate(x, y); g.rotate(rot);
      g.beginPath(); g.ellipse(0, 0, 6 * s, 3.4 * s, 0, 0, Math.PI * 2); g.fillStyle = col; g.fill();
      g.beginPath(); g.moveTo(-5 * s, 0); g.lineTo(-10 * s, -3.5 * s); g.lineTo(-10 * s, 3.5 * s); g.closePath(); g.fill();
      circle(g, 3 * s, -0.8 * s, 0.9 * s); g.fillStyle = '#111'; g.fill(); g.restore();
    };
    fish(20, 20, 1.2, '#ff8a1e', 0.3); fish(40, 34, 1, '#ffd23f', 3.4); fish(24, 52, 1.1, '#ff5a8a', 1.5);
    fish(42, 66, 0.9, '#ffffff', -0.6); fish(18, 78, 1.3, '#ff8a1e', 0.1);
    for (let i = 0; i < 10; i++) { circle(g, b.x + 6 + (i * 13) % (b.w - 10), b.y + 8 + (i * 19) % (b.h - 12), 1.2 + (i % 3) * 0.6); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 0.7; g.stroke(); }
    // 유리 반사
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(b.x + 6, b.y + b.h); g.lineTo(b.x + 16, b.y + b.h); g.lineTo(b.x + 30, b.y); g.lineTo(b.x + 20, b.y); g.closePath(); g.fill();
    g.restore();
    rr(g, b.x, b.y, b.w, b.h, 4); g.lineWidth = 2.2; g.strokeStyle = '#c9d2dc'; g.stroke();
  },
};
T.bottle = {
  name: '음료병트럭', W: 62, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: shade(c, -0.25) });
    const cx = W / 2;
    propShadow(g, () => { rr(g, cx - 17, b.y + 4, 34, b.h - 8, 14); g.fillStyle = '#fff'; g.fill(); });
    // 누워 있는 큰 병 (입구가 뒤쪽)
    g.beginPath();
    g.moveTo(cx - 6, b.y + 2); g.lineTo(cx + 6, b.y + 2); g.lineTo(cx + 6, b.y + 14);
    g.quadraticCurveTo(cx + 17, b.y + 20, cx + 17, b.y + 32); g.lineTo(cx + 17, b.y + b.h - 10);
    g.quadraticCurveTo(cx + 17, b.y + b.h - 2, cx, b.y + b.h - 2); g.quadraticCurveTo(cx - 17, b.y + b.h - 2, cx - 17, b.y + b.h - 10);
    g.lineTo(cx - 17, b.y + 32); g.quadraticCurveTo(cx - 17, b.y + 20, cx - 6, b.y + 14); g.closePath();
    const bg = g.createLinearGradient(cx - 17, 0, cx + 17, 0);
    bg.addColorStop(0, '#c9d6e6'); bg.addColorStop(0.35, '#ffffff'); bg.addColorStop(1, '#b7c4d6'); g.fillStyle = bg; g.fill();
    g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.stroke();
    // 물방울 무늬 띠
    rr(g, cx - 17, b.y + 40, 34, 26, 2); g.fillStyle = '#2f6fd0'; g.fill();
    for (let i = 0; i < 9; i++) { circle(g, cx - 12 + (i % 3) * 12, b.y + 45 + Math.floor(i / 3) * 8, 2.2); g.fillStyle = '#ffffff'; g.fill(); }
    rr(g, cx - 6.5, b.y, 13, 6, 2); g.fillStyle = '#2f6fd0'; g.fill();
  },
};
T.animaltruck = {
  name: '동물운반차', W: 62, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#7a6a52' });
    rr(g, b.x, b.y, b.w, b.h, 3); g.fillStyle = '#c9b27c'; g.fill();
    for (let i = 0; i < 40; i++) { line(g, b.x + 2 + (i * 7) % (b.w - 4), b.y + 2 + (i * 13) % (b.h - 4), b.x + 5 + (i * 7) % (b.w - 4), b.y + 3 + (i * 13) % (b.h - 4), 'rgba(140,110,40,0.6)', 1); }
    // 기린 (목이 앞으로)
    const gx = W / 2, gy = b.y + 50;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
    g.beginPath(); g.ellipse(gx, gy, 11, 17, 0, 0, Math.PI * 2); g.fillStyle = '#f2c14e'; g.fill();
    rr(g, gx - 3.5, gy + 8, 7, 26, 3.5); g.fill();
    g.beginPath(); g.ellipse(gx, gy + 36, 5, 7, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = '#b5762a';
    for (const [dx, dy, r] of [[-4, -8, 3], [4, -2, 3.4], [-5, 5, 2.6], [5, 9, 2.8], [0, -13, 2.4], [-1, 2, 2.2], [0, 18, 1.8], [0, 26, 1.6]]) { circle(g, gx + dx, gy + dy, r); g.fill(); }
    for (const s of [-1, 1]) { circle(g, gx + s * 2.6, gy + 41, 1.4); g.fillStyle = '#6b4a1f'; g.fill(); }
    // 울타리
    g.strokeStyle = '#f4f1e1'; g.lineWidth = 2;
    rr(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 3); g.stroke();
    for (let y = b.y + 10; y < b.y + b.h; y += 12) { line(g, b.x + 1, y, b.x + 4, y, '#f4f1e1', 2); line(g, b.x + b.w - 4, y, b.x + b.w - 1, y, '#f4f1e1', 2); }
  },
};
T.fossil = {
  name: '화석운반차', W: 62, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#5b4a3a' });
    rr(g, b.x + 2, b.y + 2, b.w - 4, b.h - 4, 3); g.fillStyle = '#b89a6e'; g.fill();
    const cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 3; g.shadowOffsetY = 1.5;
    g.strokeStyle = '#f6f0e0'; g.lineCap = 'round';
    // 등뼈 (꼬리는 뒤쪽으로 휘어짐)
    g.lineWidth = 3; g.beginPath(); g.moveTo(cx, b.y + b.h - 8); g.bezierCurveTo(cx + 2, b.y + 50, cx - 6, b.y + 25, cx + 8, b.y + 6); g.stroke();
    // 갈비뼈
    g.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) { const y = b.y + b.h - 26 - i * 6; g.beginPath(); g.moveTo(cx - 13 + i * 0.5, y + 3); g.quadraticCurveTo(cx, y - 4, cx + 13 - i * 0.5, y + 3); g.stroke(); }
    // 머리뼈
    g.fillStyle = '#f6f0e0'; g.beginPath(); g.ellipse(cx, b.y + b.h - 6, 7, 5, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    circle(g, cx - 2.5, b.y + b.h - 6, 1.4); g.fillStyle = '#4a3a2a'; g.fill(); circle(g, cx + 2.5, b.y + b.h - 6, 1.4); g.fill();
    // 다리뼈
    g.strokeStyle = '#efe6cf'; g.lineWidth = 2;
    for (const [x, y] of [[-12, 40], [12, 40], [-10, 70], [10, 70]]) { line(g, cx + x * 0.4, b.y + y, cx + x, b.y + y + 8, '#efe6cf', 2.2); }
  },
};
T.snackwagon = {
  name: '과자왜건', W: 58, draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 30, ws: 16, roof: 52, rear: 10, r: 14, ax2: 0.2 });
    // 지붕 위 큰 간판
    const y = p.yRoof + 4;
    propShadow(g, () => { rr(g, 6, y, W - 12, 40, 6); g.fillStyle = '#fff'; g.fill(); });
    rr(g, 6, y, W - 12, 40, 6); g.fillStyle = '#ffffff'; g.fill();
    g.save(); rr(g, 6, y, W - 12, 40, 6); g.clip();
    for (let i = -6; i < 10; i++) { g.fillStyle = i % 2 ? '#e53935' : '#ffffff'; g.beginPath(); g.moveTo(6 + i * 8, y); g.lineTo(14 + i * 8, y); g.lineTo(14 + i * 8 + 14, y + 40); g.lineTo(6 + i * 8 + 14, y + 40); g.closePath(); g.fill(); }
    g.restore();
    rr(g, 12, y + 10, W - 24, 20, 4); g.fillStyle = '#ffd23f'; g.fill();
    text(g, '과자', W / 2, y + 20.5, 11, '#c62828');
    rr(g, 6, y, W - 12, 40, 6); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
  },
};

// ── 배치 2: 특수 작업차 ──
/** 큰 트레일러 (앞 트랙터 머리 + 긴 짐칸). 반환: 짐칸 영역 */
function trailerBase(g, W, c, { deck = '#4a4f57', cabLen = 30 } = {}) {
  const H = VEH_LEN;
  wheels(g, W, [H * 0.08, H * 0.18, H * 0.28, H * 0.84], { tw: 9, tl: 18 });
  paint(g, 1, 2, W - 2, H - 40, 3, c, { shadow: true });
  rr(g, 6, 7, W - 12, H - 50, 2); g.fillStyle = deck; g.fill();
  cab(g, W, c, { len: cabLen, y: H - cabLen - 4 });
  return { x: 6, y: 7, w: W - 12, h: H - 50 };
}
T.wing = {
  name: '윙바디트럭', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 1, 3, W - 2, H - 46, 3, c, { shadow: true, metal: true });
    // 날개처럼 열리는 지붕 가운데 이음매
    line(g, W / 2, 6, W / 2, H - 46, 'rgba(0,0,0,0.35)', 1.2);
    for (let y = 12; y < H - 46; y += 12) { line(g, 5, y, W / 2 - 3, y, 'rgba(0,0,0,0.08)'); line(g, W / 2 + 3, y, W - 5, y, 'rgba(0,0,0,0.08)'); }
    g.save(); g.fillStyle = '#f4f6f8'; g.globalAlpha = 0.9; g.fillRect(4, 30, W - 8, 6); g.restore();
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.roadsafety = {
  name: '도로작업차', W: 60, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#5a5f68' });
    // 화살표 전광판
    rr(g, b.x + 2, b.y + 2, b.w - 4, 34, 3); g.fillStyle = '#16181c'; g.fill();
    g.fillStyle = '#ffb300';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { circle(g, b.x + 10 + i * 8, b.y + 10 + j * 9, 2); g.fill(); }
    g.beginPath(); g.moveTo(b.x + 8, b.y + 19); g.lineTo(b.x + b.w - 14, b.y + 19); g.moveTo(b.x + b.w - 20, b.y + 12); g.lineTo(b.x + b.w - 12, b.y + 19); g.lineTo(b.x + b.w - 20, b.y + 26);
    g.strokeStyle = '#ffe082'; g.lineWidth = 2.6; g.stroke();
    // 고깔 (라바콘)
    for (let i = 0; i < 4; i++) {
      const x = b.x + 9 + i * 13, y = b.y + 58 + (i % 2) * 14;
      circle(g, x, y, 5.5); g.fillStyle = '#ff6d00'; g.fill(); circle(g, x, y, 3.2); g.fillStyle = '#ffffff'; g.fill(); circle(g, x, y, 1.6); g.fillStyle = '#ff6d00'; g.fill();
    }
    // 빗금 띠
    g.save(); rr(g, 2, VEH_LEN - 46, W - 4, 6, 1); g.clip();
    for (let x = -10; x < W + 10; x += 6) { g.fillStyle = (x / 6) % 2 ? '#111' : '#ffd23f'; g.beginPath(); g.moveTo(x, VEH_LEN - 46); g.lineTo(x + 3, VEH_LEN - 46); g.lineTo(x + 9, VEH_LEN - 40); g.lineTo(x + 6, VEH_LEN - 40); g.fill(); }
    g.restore();
  },
};
T.sprinkler = {
  name: '살수차', W: 62, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    // 둥근 물탱크 (위에서 보면 긴 원통)
    paint(g, 3, 4, W - 6, H - 48, (W - 6) / 2, c, { shadow: true, metal: true });
    circle(g, W / 2, 30, 6); g.fillStyle = '#c9d2dc'; g.fill(); g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke();
    for (const y of [16, 50, 80]) line(g, 5, y, W - 5, y, 'rgba(0,0,0,0.2)', 1.5);
    // 뒤쪽 물 뿌림
    g.fillStyle = 'rgba(160,215,255,0.55)';
    g.beginPath(); g.moveTo(10, 3); g.quadraticCurveTo(W / 2, -10, W - 10, 3); g.lineTo(W - 16, 5); g.quadraticCurveTo(W / 2, -2, 16, 5); g.closePath(); g.fill();
    circle(g, W / 2, 64, 9); g.fillStyle = '#ffffff'; g.fill();
    text(g, '물', W / 2, 64.5, 10, '#2f86d6');
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.deicer = {
  name: '제설제살포차', W: 62, fixed: ['#fb8c00', '#ffffff'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 10, tl: 23 });
    paint(g, 2, 4, W - 4, H - 48, 4, shade(c, -0.1), { shadow: true });
    // 깔때기 모양 호퍼 + 하얀 제설제
    trap(g, 6, W - 6, 10, 14, W - 14, H - 56); g.fillStyle = '#3d4249'; g.fill();
    for (let i = 0; i < 30; i++) { circle(g, 12 + (i * 7.7) % (W - 24), 14 + (i * 11.3) % (H - 74), 2 + (i % 3)); g.fillStyle = i % 2 ? '#ffffff' : '#dfe8f2'; g.fill(); }
    // 뒤쪽 회전 살포기
    circle(g, W / 2, 6, 5); g.fillStyle = '#222'; g.fill();
    for (let a = 0; a < 6; a++) line(g, W / 2, 6, W / 2 + Math.cos(a) * 8, 6 + Math.sin(a) * 8, '#888', 1.4);
    // 앞 제설 날
    rr(g, -4, H - 4, W + 8, 6, 2); g.fillStyle = '#ffd23f'; g.fill(); g.strokeStyle = '#333'; g.lineWidth = 1; g.stroke();
    cab(g, W, c, { len: 36, y: H - 42 });
    lightbar(g, W, H - 36, ['#ffb300', '#ffb300']);
  },
};
T.landscaping = {
  name: '조경트럭', W: 60, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#6b5a48' });
    // 화분과 나무
    const pots = [[18, 24, 13], [42, 26, 11], [20, 58, 10], [42, 62, 13], [30, 84, 9]];
    for (const [x, y, r] of pots) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
      circle(g, x, y, r); const tg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      tg.addColorStop(0, '#8fd16a'); tg.addColorStop(1, '#2e7d32'); g.fillStyle = tg; g.fill(); g.restore();
      for (let k = 0; k < 5; k++) { circle(g, x + Math.cos(k * 1.3) * r * 0.5, y + Math.sin(k * 1.3) * r * 0.5, r * 0.35); g.fillStyle = 'rgba(160,230,120,0.45)'; g.fill(); }
    }
    rr(g, b.x, b.y, b.w, b.h, 3); g.strokeStyle = '#f4f1e1'; g.lineWidth = 1.6; g.stroke();
  },
};
T.keitruck = {
  name: '경트럭', W: 52, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.22, H * 0.82], { tw: 7, tl: 18 });
    paint(g, 2, 6, W - 4, H - 46, 2, '#c9ced6', { shadow: true });
    rr(g, 5, 9, W - 10, H - 52, 2); g.fillStyle = '#8f969f'; g.fill();
    for (let y = 16; y < H - 46; y += 9) line(g, 6, y, W - 6, y, 'rgba(0,0,0,0.2)');
    // 짐: 수박 몇 통
    for (const [x, y] of [[16, 24], [34, 30], [22, 50], [36, 62]]) {
      circle(g, x, y, 7); g.fillStyle = '#2e7d32'; g.fill();
      g.strokeStyle = '#0f3d14'; g.lineWidth = 1.2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(x + k * 2.4, y, 1, 6.5, 0, 0, Math.PI * 2); g.stroke(); }
    }
    cab(g, W, c, { len: 36, y: H - 40 });
  },
};
T.concretepump = {
  name: '콘크리트펌프카', W: 64, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.25, H * 0.38, H * 0.82], { tw: 9, tl: 20 });
    paint(g, 2, 3, W - 4, H - 44, 4, '#8a9099', { shadow: true });
    // 다리(아웃리거)
    for (const [x, y, dx] of [[2, 20, -9], [W - 2, 20, 9], [2, 76, -9], [W - 2, 76, 9]]) { line(g, x, y, x + dx, y - 6, '#333', 3); circle(g, x + dx, y - 6, 2.5); g.fillStyle = '#ffd23f'; g.fill(); }
    // 접힌 붐 (여러 마디)
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
    for (const [x, col] of [[W / 2 - 9, c], [W / 2, shade(c, 0.15)], [W / 2 + 9, c]]) { paint(g, x - 4, 8, 8, H - 50, 3, col, {}); }
    g.restore();
    rr(g, W / 2 - 13, 86, 26, 12, 4); g.fillStyle = '#4a4f57'; g.fill();
    line(g, W / 2, 10, W / 2, 84, 'rgba(0,0,0,0.6)', 1.5);
    cab(g, W, c, { len: 32, y: H - 36 });
  },
};
T.trailerdump = {
  name: '트레일러덤프', W: 62, draw: (g, W, c) => {
    const b = trailerBase(g, W, c, { deck: shade(c, -0.25) });
    rr(g, b.x + 3, b.y + 3, b.w - 6, b.h - 8, 3); g.fillStyle = '#6d6a66'; g.fill();
    for (let i = 0; i < 40; i++) { circle(g, b.x + 7 + (i * 7.3) % (b.w - 14), b.y + 7 + (i * 9.1) % (b.h - 16), 2.2 + (i % 3)); g.fillStyle = ['#a7a29b', '#8c8780', '#c3beb6'][i % 3]; g.fill(); }
  },
};
T.lowboy = {
  name: '중장비운반차', W: 64, draw: (g, W, c) => {
    const b = trailerBase(g, W, c, { deck: '#3a3f46' });
    for (let y = b.y + 6; y < b.y + b.h; y += 7) line(g, b.x + 2, y, b.x + b.w - 2, y, 'rgba(255,255,255,0.08)');
    // 실린 작은 불도저
    g.save(); g.translate(0, 8); g.scale(1, 0.78);
    rr(g, 14, 16, W - 28, 56, 6); g.fillStyle = '#ffb300'; g.fill(); g.strokeStyle = '#7a5600'; g.lineWidth = 1; g.stroke();
    rr(g, 12, 14, 7, 62, 2); g.fillStyle = '#222'; g.fill(); rr(g, W - 19, 14, 7, 62, 2); g.fill();
    rr(g, 22, 26, W - 44, 22, 3); g.fillStyle = '#1e2a38'; g.fill();
    rr(g, 8, 78, W - 16, 7, 2); g.fillStyle = '#b8860b'; g.fill();
    g.restore();
  },
};
T.shinkansen = {
  name: '고속열차운반차', W: 62, draw: (g, W, c) => {
    const b = trailerBase(g, W, c, { deck: '#4a4f57' });
    // 실린 고속열차 머리 (긴 코가 뒤쪽)
    const cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    g.beginPath(); g.moveTo(cx - 18, b.y + b.h - 2); g.lineTo(cx + 18, b.y + b.h - 2); g.lineTo(cx + 18, b.y + 40);
    g.bezierCurveTo(cx + 18, b.y + 10, cx + 4, b.y + 2, cx, b.y + 2); g.bezierCurveTo(cx - 4, b.y + 2, cx - 18, b.y + 10, cx - 18, b.y + 40); g.closePath();
    const tg = g.createLinearGradient(cx - 18, 0, cx + 18, 0); tg.addColorStop(0, shade(c, -0.3)); tg.addColorStop(0.4, shade(c, 0.1)); tg.addColorStop(1, shade(c, -0.35));
    g.fillStyle = tg; g.fill(); g.restore();
    g.fillStyle = tint(c); g.beginPath(); g.moveTo(cx - 18, b.y + b.h - 2); g.lineTo(cx - 18, b.y + 46); g.bezierCurveTo(cx - 18, b.y + 30, cx - 8, b.y + 22, cx, b.y + 20); g.bezierCurveTo(cx + 8, b.y + 22, cx + 18, b.y + 30, cx + 18, b.y + 46); g.lineTo(cx + 18, b.y + b.h - 2); g.closePath(); g.globalAlpha = 0.95; g.fill(); g.globalAlpha = 1;
    g.beginPath(); g.ellipse(cx, b.y + 30, 7, 9, 0, 0, Math.PI * 2); g.fillStyle = '#16212e'; g.fill();
    line(g, cx - 18, b.y + 60, cx + 18, b.y + 60, '#e0457a', 2);
  },
};

// ── 배치 3: 긴급·안전 ──
T.unmarked = {
  name: '잠복경찰차', W: 58, fixed: ['#2b2f36', '#b0b7c0', '#283593'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 36, ws: 18, roof: 34, rear: 14 });
    // 지붕에 붙인 빨간 경광등 하나 (운전석 쪽)
    const x = W * 0.3, y = p.yRoof + 10;
    g.save(); g.shadowColor = 'rgba(255,40,40,0.8)'; g.shadowBlur = 8;
    circle(g, x, y, 5.5); const rg = g.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, 5.5);
    rg.addColorStop(0, '#ffd0d0'); rg.addColorStop(0.4, '#ff3030'); rg.addColorStop(1, '#a00000'); g.fillStyle = rg; g.fill();
    g.restore();
    circle(g, x, y, 5.5); g.lineWidth = 0.8; g.strokeStyle = '#300'; g.stroke();
  },
};
T.bigambulance = {
  name: '대형구급차', W: 66, fixed: ['#f6f8fa'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.25, H * 0.82], { tw: 10, tl: 20 });
    paint(g, 0, 2, W, H - 40, 6, c, { shadow: true });
    g.save(); rr(g, 0, 2, W, H - 40, 6); g.clip();
    g.fillStyle = '#2e7d32'; g.fillRect(0, 2, 4, H - 40); g.fillRect(W - 4, 2, 4, H - 40);
    g.restore();
    // 지붕 십자 + 경광등들
    cross(g, W / 2, 46, 20, '#2e7d32');
    rr(g, 8, 6, W - 16, 6, 2); g.fillStyle = '#e53935'; g.fill();
    for (const x of [10, W - 16]) { rr(g, x, 84, 6, 6, 2); g.fillStyle = '#ff3b30'; g.fill(); }
    cab(g, W, c, { len: 34, y: H - 38 });
    lightbar(g, W, H - 34);
  },
};
T.racecontrol = {
  name: '레이스관리차', W: 56, fixed: ['#ffffff'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 34, ws: 18, roof: 40, rear: 12, ax2: 0.2, r: 14 });
    // 체크무늬 띠 + 노란 경광등
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 14); g.clip();
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * (W / 12), p.yHood + 10 + j * 4, W / 12, 4); }
    g.restore();
    lightbar(g, W, p.yRoof + 16, ['#ffb300', '#ffb300']);
    rr(g, W / 2 - 4, 6, 8, 8, 1.5); g.fillStyle = '#e53935'; g.fill();
  },
};
T.disasterjeep = {
  name: '재난대응지프', W: 58, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    T.jeep.draw(g, W, c);
    g.save(); rr(g, 0, 6, W, VEH_LEN - 10, 8); g.clip();
    g.fillStyle = '#e53935'; g.fillRect(0, 96, W, 7); g.fillRect(0, 22, W, 5);
    g.restore();
    lightbar(g, W, 56);
    // 지붕 짐받이 + 들것
    rr(g, 10, 66, W - 20, 22, 2); g.strokeStyle = '#333'; g.lineWidth = 1.6; g.stroke();
    rr(g, 14, 69, W - 28, 16, 2); g.fillStyle = '#ff8a1e'; g.fill();
  },
};
T.mistblower = {
  name: '대형송풍소방차', W: 64, fixed: ['#e0262b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.27, H * 0.82], { tw: 9, tl: 20 });
    paint(g, 1, 2, W - 2, H - 42, 4, '#c8ccd2', { shadow: true });
    // 큰 송풍 팬 (위에서 본 둥근 통)
    const cx = W / 2, cy = 46;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    circle(g, cx, cy, 26); g.fillStyle = shade(c, -0.1); g.fill(); g.restore();
    circle(g, cx, cy, 21); g.fillStyle = '#1c1f24'; g.fill();
    for (let a = 0; a < 6; a++) { g.save(); g.translate(cx, cy); g.rotate(a * Math.PI / 3); g.beginPath(); g.ellipse(9, 0, 9, 3.6, 0.4, 0, Math.PI * 2); g.fillStyle = '#9aa3ad'; g.fill(); g.restore(); }
    circle(g, cx, cy, 4); g.fillStyle = '#ddd'; g.fill();
    cab(g, W, c, { len: 36, y: H - 40 });
    lightbar(g, W, H - 36);
  },
};
T.ladybug = {
  name: '무당벌레소방차', W: 50, fixed: ['#e0262b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.24, H * 0.5, H * 0.76], { tw: 10, tl: 20, out: 4 });
    paint(g, 2, 14, W - 4, H - 26, 16, c, { shadow: true });
    // 무당벌레 점
    for (const [x, y, r] of [[14, 40, 5], [W - 14, 40, 5], [W / 2, 62, 6], [14, 84, 4.5], [W - 14, 84, 4.5]]) { circle(g, x, y, r); g.fillStyle = '#1b1b1e'; g.fill(); }
    // 앞 유리 + 경광등
    glass(g, () => rr(g, 8, H - 40, W - 16, 14, 5), 8, H - 40, W - 16, 14);
    rr(g, 12, H - 48, W - 24, 6, 2); g.fillStyle = '#ff3030'; g.fill();
    headlights(g, W, H - 18, { w: 8, h: 5 });
  },
};
T.scrumforce = {
  name: '대형구조차', W: 66, fixed: ['#e0262b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.1, H * 0.22, H * 0.34, H * 0.82], { tw: 9, tl: 18 });
    paint(g, 1, 2, W - 2, H - 42, 3, '#ffb300', { shadow: true });
    // 컨테이너 무늬 + 실린 로봇 팔
    for (let x = 5; x < W - 3; x += 5) line(g, x, 4, x, H - 42, 'rgba(0,0,0,0.15)');
    rr(g, 10, 14, W - 20, 50, 5); g.fillStyle = '#e8ebef'; g.fill(); g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke();
    line(g, W / 2, 20, W / 2, 56, '#e0262b', 5); circle(g, W / 2, 20, 6); g.fillStyle = '#333'; g.fill(); circle(g, W / 2, 56, 7); g.fill();
    text(g, '구조', W / 2, 78, 10, '#7a1010');
    cab(g, W, c, { len: 36, y: H - 40 });
    lightbar(g, W, H - 36);
  },
};
T.recovery = {
  name: '군용구난차', W: 66, fixed: ['#556b2f'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.12, H * 0.25, H * 0.66, H * 0.84], { tw: 11, tl: 21, out: 2 });
    paint(g, 1, 4, W - 2, H - 46, 4, shade(c, -0.1), { shadow: true });
    // 크레인 붐 (뒤로 길게)
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
    paint(g, W / 2 - 6, -6, 12, 74, 4, shade(c, 0.1), {}); g.restore();
    circle(g, W / 2, 66, 10); g.fillStyle = shade(c, -0.3); g.fill();
    line(g, W / 2, -4, W / 2, 60, 'rgba(0,0,0,0.4)', 1.2);
    // 위장 무늬 (차체 안에서만)
    g.save(); rr(g, 1, 4, W - 2, H - 46, 4); g.clip();
    for (const [x, y, r, col] of [[10, 20, 8, '#3c4a24'], [W - 12, 40, 9, '#6b5a3a'], [12, 70, 7, '#3c4a24']]) { g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0.5, 0, Math.PI * 2); g.fillStyle = col; g.fill(); }
    g.restore();
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};

// ── 배치 4: 큰 중장비 ──
/** 굴착기 몸통 + 팔 (팔 개수, 끝 도구 모양) */
function digger(g, W, c, { arms = 1, tool = 'bucket', big = false } = {}) {
  const H = VEH_LEN;
  tracks(g, W, H * (big ? 0.8 : 0.7));
  paint(g, 8, 8, W - 16, big ? 86 : 74, 10, c, { shadow: true });
  rr(g, 10, 10, W - 20, 18, 6); g.fillStyle = '#444'; g.fill();
  for (let x = 14; x < W - 14; x += 5) line(g, x, 13, x, 25, 'rgba(255,255,255,0.15)');
  glass(g, () => rr(g, W * 0.56, 44, W * 0.28, 26, 4), W * 0.56, 44, W * 0.28, 26);
  const xs = arms === 2 ? [W * 0.26, W * 0.48] : [W * 0.36];
  for (const ax of xs) {
    g.save(); g.translate(ax, big ? 84 : 72);
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
    rr(g, -5.5, 0, 11, 46, 3); g.fillStyle = shade(c, -0.05); g.fill(); g.shadowColor = 'transparent';
    g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.4)'; g.stroke();
    if (tool === 'bucket') { rr(g, -12, 44, 24, 16, 4); g.fillStyle = '#5a5d63'; g.fill(); g.fillStyle = '#ccc'; for (let x = -10; x < 12; x += 5) g.fillRect(x, 58, 3, 4); }
    else if (tool === 'claw') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 44); g.quadraticCurveTo(s * 14, 50, s * 6, 62); g.strokeStyle = '#3a3d42'; g.lineWidth = 4; g.stroke(); } circle(g, 0, 44, 4); g.fillStyle = '#222'; g.fill(); }
    else if (tool === 'crusher') { rr(g, -10, 44, 20, 18, 3); g.fillStyle = '#3a3d42'; g.fill(); line(g, 0, 46, 0, 62, '#888', 2); }
    g.restore();
  }
}
T.bigshovel = {
  name: '초대형굴착기', W: 70, fixed: ['#ff8a1e'], size: 1.12, draw: (g, W, c) => {
    digger(g, W, c, { big: true });
    rr(g, W * 0.12, 32, W * 0.3, 8, 2); g.fillStyle = '#f4f6f8'; g.fill();          // 계단·난간
    for (let y = 34; y < 90; y += 6) line(g, W - 10, y, W - 6, y, '#f4f6f8', 1.2);
  },
};
T.doublearm = {
  name: '쌍팔굴착기', W: 68, fixed: ['#ff8a1e'], draw: (g, W, c) => digger(g, W, c, { arms: 2, tool: 'claw' }),
};
T.demolition = {
  name: '해체굴착기', W: 66, fixed: ['#4a4f57', '#ffb300'], draw: (g, W, c) => digger(g, W, c, { tool: 'crusher' }),
};
T.minicrawler = {
  name: '미니크롤러크레인', W: 50, fixed: ['#e53935', '#ffffff'], size: 0.82, draw: (g, W, c) => {
    const H = VEH_LEN;
    tracks(g, W, H * 0.6);
    paint(g, 6, 24, W - 12, 80, 8, c, { shadow: true });
    // 다리 4개 펼침
    for (const [x, y, dx, dy] of [[8, 30, -10, -12], [W - 8, 30, 10, -12], [8, 98, -10, 12], [W - 8, 98, 10, 12]]) { line(g, x, y, x + dx, y + dy, '#333', 3); circle(g, x + dx, y + dy, 3); g.fillStyle = '#ffd23f'; g.fill(); }
    // 붐
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 3;
    paint(g, W / 2 - 5, 12, 10, 96, 3, '#f4f6f8', {}); g.restore();
    circle(g, W / 2, 16, 4); g.fillStyle = '#333'; g.fill();
    line(g, W / 2, 16, W / 2, 6, '#222', 1); circle(g, W / 2, 5, 2.5); g.fillStyle = '#ffd23f'; g.fill();
  },
};
T.minedump = {
  name: '초대형덤프', W: 74, fixed: ['#ffb300'], size: 1.12, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.78], { tw: 14, tl: 30, out: 3 });
    // 커다란 적재함 (앞쪽 운전석 위까지 덮는 차양)
    paint(g, 4, 4, W - 8, H - 26, 6, shade(c, -0.05), { shadow: true });
    rr(g, 9, 9, W - 18, H - 52, 4); g.fillStyle = '#7a6250'; g.fill();
    for (let i = 0; i < 34; i++) { circle(g, 13 + (i * 9.7) % (W - 26), 13 + (i * 13.1) % (H - 60), 3 + (i % 3)); g.fillStyle = ['#9c836c', '#6f5a48', '#b49a80'][i % 3]; g.fill(); }
    for (let x = 8; x < W - 6; x += 8) line(g, x, H - 40, x, H - 24, 'rgba(0,0,0,0.25)', 2);
    // 왼쪽 앞 운전석
    rr(g, 6, H - 22, 22, 18, 3); g.fillStyle = shade(c, -0.15); g.fill();
    glass(g, () => rr(g, 8, H - 16, 18, 8, 2), 8, H - 16, 18, 8);
    headlights(g, W, H - 8, { w: 9, h: 5, inset: 34 });
  },
};
T.cattle = {
  name: '소운반차', W: 62, draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#6b5a48' });
    rr(g, b.x, b.y, b.w, b.h, 3); g.fillStyle = '#c9b27c'; g.fill();
    // 소 두 마리 (위에서 본 등)
    for (const [cx, cy] of [[W / 2, b.y + 24], [W / 2, b.y + 64]]) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
      g.beginPath(); g.ellipse(cx, cy, 13, 18, 0, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.restore();
      for (const [dx, dy, r] of [[-5, -6, 5], [6, 4, 6], [-3, 9, 3.5]]) { g.beginPath(); g.ellipse(cx + dx, cy + dy, r, r * 0.8, 0.4, 0, Math.PI * 2); g.fillStyle = '#1b1b1e'; g.fill(); }
      g.beginPath(); g.ellipse(cx, cy + 20, 6, 5, 0, 0, Math.PI * 2); g.fillStyle = '#f2c8b8'; g.fill();
      for (const s of [-1, 1]) { line(g, cx + s * 4, cy + 17, cx + s * 8, cy + 14, '#e8e0c8', 2); }
    }
    g.strokeStyle = '#8a6a44'; g.lineWidth = 2; rr(g, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 3); g.stroke();
  },
};

// ── 배치 5: 승용·버스·탈것 ──
T.superSUV = {
  name: '슈퍼SUV', W: 64, size: 0.98, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 40, ws: 18, roof: 40, rear: 16, r: 18, tw: 10, tl: 26, metal: true, ax2: 0.2 });
    g.save(); g.globalAlpha = 0.35; line(g, W * 0.3, 104, W * 0.26, 128, '#000', 1.2); line(g, W * 0.7, 104, W * 0.74, 128, '#000', 1.2); g.restore();
  },
};
T.boxsuv = {
  name: '각진SUV', W: 62, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 30, ws: 12, roof: 62, rear: 6, r: 5, tw: 10, tl: 26, ax2: 0.2, rails: true });
    // 뒤에 단 스페어 타이어
    circle(g, W / 2, 2, 9); g.fillStyle = '#16171a'; g.fill(); circle(g, W / 2, 2, 5); g.fillStyle = '#9aa3ad'; g.fill();
  },
};
T.minijeep = {
  name: '꼬마지프', W: 54, size: 0.82, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 26, ws: 12, roof: 54, rear: 6, r: 8, tw: 10, tl: 24, ax2: 0.2, ax1: 0.8 });
    circle(g, W / 2, 3, 8); g.fillStyle = '#16171a'; g.fill(); circle(g, W / 2, 3, 4.5); g.fillStyle = shade(c, 0.1); g.fill();
    for (const x of [W * 0.3, W * 0.7]) { circle(g, x, 128, 4); g.fillStyle = '#fff6c8'; g.fill(); }
  },
};
T.bigsuv = {
  name: '대형SUV', W: 68, size: 1.05, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 32, ws: 14, roof: 58, rear: 10, r: 8, tw: 12, tl: 28, ax2: 0.2, rails: true });
    for (let x = W * 0.3; x < W * 0.7; x += 4) line(g, x, 128, x, 134, 'rgba(230,235,240,0.7)', 1.6);
  },
};
T.kinderbus = {
  name: '유치원버스', W: 58, fixed: ['#ffc928', '#ff8fb8', '#7cdb6a'], draw: (g, W, c) => {
    passenger(g, W, c, { hood: 16, ws: 16, roof: 86, rear: 10, r: 16, ax2: 0.18, ax1: 0.82, roofColor: tint(c) });
    // 지붕 위 동물 얼굴 (곰)
    const cx = W / 2, cy = 62;
    for (const s of [-1, 1]) { circle(g, cx + s * 11, cy - 11, 6); g.fillStyle = '#b5762a'; g.fill(); }
    circle(g, cx, cy, 15); g.fillStyle = '#d99a52'; g.fill();
    circle(g, cx - 5, cy - 3, 1.8); g.fillStyle = '#222'; g.fill(); circle(g, cx + 5, cy - 3, 1.8); g.fill();
    g.beginPath(); g.ellipse(cx, cy + 5, 5, 3.6, 0, 0, Math.PI * 2); g.fillStyle = '#f6e2c4'; g.fill();
    circle(g, cx, cy + 4, 1.4); g.fillStyle = '#222'; g.fill();
    for (const [x, col] of [[10, '#e53935'], [W - 10, '#1e63d0']]) { circle(g, x, 100, 3.5); g.fillStyle = col; g.fill(); }
  },
};
T.coach = {
  name: '관광버스', W: 62, size: 1.08, draw: (g, W, c) => {
    bus(g, W, c);
    // 옆면 물결 무늬
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 9); g.clip();
    g.fillStyle = '#f4f6f8';
    g.beginPath(); g.moveTo(0, 30); g.quadraticCurveTo(W * 0.5, 50, W, 30); g.lineTo(W, 38); g.quadraticCurveTo(W * 0.5, 58, 0, 38); g.closePath(); g.fill();
    g.restore();
    rr(g, W / 2 - 12, 10, 24, 10, 3); g.fillStyle = '#c9d2dc'; g.fill();   // 지붕 에어컨
  },
};
T.motorhome = {
  name: '모터홈', W: 64, size: 1.05, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.18, H * 0.3, H * 0.82], { tw: 9, tl: 20 });
    paint(g, 1, 2, W - 2, H - 34, 10, c, { shadow: true });
    g.save(); rr(g, 1, 2, W - 2, H - 34, 10); g.clip(); g.fillStyle = '#f4f1e1'; g.fillRect(0, 70, W, 8); g.fillRect(0, 82, W, 3); g.restore();
    glass(g, () => rr(g, 12, 14, 18, 14, 3), 12, 14, 18, 14);
    glass(g, () => rr(g, W - 30, 40, 18, 14, 3), W - 30, 40, 18, 14);
    rr(g, 10, 50, 22, 14, 2); g.fillStyle = '#16212e'; g.fill();      // 태양광 패널
    for (let x = 13; x < 32; x += 5) line(g, x, 51, x, 63, 'rgba(150,190,255,0.4)');
    cab(g, W, c, { len: 32, y: H - 34 });
  },
};
T.kitchentrailer = {
  name: '키친트레일러', W: 58, draw: (g, W, c) => {
    const H = VEH_LEN;
    // 앞 작은 경트럭 + 뒤 둥근 트레일러
    wheels(g, W, [H * 0.18, H * 0.66, H * 0.86], { tw: 7, tl: 16 });
    paint(g, 4, 4, W - 8, 64, 22, '#f4f6f8', { shadow: true, metal: true });
    rr(g, 8, 24, W - 16, 14, 3); g.fillStyle = c; g.fill();
    awning(g, W, '#ffffff', c, 46, 66);
    line(g, W / 2, 68, W / 2, 80, '#333', 2.5);
    paint(g, 6, 80, W - 12, 52, 8, c, { shadow: true });
    glass(g, () => trap(g, 10, W - 10, 112, 8, W - 8, 124), 8, 112, W - 16, 12);
    roofPanel(g, 10, 86, W - 20, 24, 4, c);
    headlights(g, W, 126, { w: 8, h: 4, inset: 8 });
  },
};
T.heli = {
  name: '헬리콥터', W: 64, fixed: ['#e53935', '#ffffff', '#1e63d0'], draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2;
    // 꼬리 (뒤쪽 길게)
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetX = 6; g.shadowOffsetY = 12;
    rr(g, cx - 4, 4, 8, 60, 4); g.fillStyle = c; g.fill();
    g.beginPath(); g.ellipse(cx, 90, 17, 32, 0, 0, Math.PI * 2); g.fill(); g.restore();
    rr(g, cx - 12, 6, 24, 6, 3); g.fillStyle = shade(c, -0.2); g.fill();
    paint(g, cx - 17, 58, 34, 64, 17, c, {});
    glass(g, () => { g.beginPath(); g.ellipse(cx, 106, 13, 14, 0, 0, Math.PI * 2); }, cx - 13, 92, 26, 28, { light: true });
    // 스키드
    for (const s of [-1, 1]) { rr(g, cx + s * 20 - 2, 66, 4, 50, 2); g.fillStyle = '#333'; g.fill(); }
    // 로터 (얇은 날개 + 흐린 원)
    circle(g, cx, 82, 46); g.fillStyle = 'rgba(30,30,30,0.12)'; g.fill();
    for (const a of [0.3, 0.3 + Math.PI / 2]) { g.save(); g.translate(cx, 82); g.rotate(a); rr(g, -48, -2.2, 96, 4.4, 2); g.fillStyle = '#2b2f36'; g.fill(); g.restore(); }
    circle(g, cx, 82, 5); g.fillStyle = '#555'; g.fill();
  },
};
T.jet = {
  name: '비행기', W: 70, fixed: ['#f4f6f8'], size: 1.1, draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 10; g.shadowOffsetX = 8; g.shadowOffsetY = 14;
    // 날개
    g.beginPath(); g.moveTo(cx - 4, 74); g.lineTo(-2, 60); g.lineTo(-2, 54); g.lineTo(cx - 4, 60); g.lineTo(cx + 4, 60); g.lineTo(W + 2, 54); g.lineTo(W + 2, 60); g.lineTo(cx + 4, 74); g.closePath();
    g.fillStyle = shade(c, -0.08); g.fill();
    // 꼬리날개
    g.beginPath(); g.moveTo(cx - 3, 16); g.lineTo(cx - 18, 6); g.lineTo(cx - 18, 2); g.lineTo(cx + 18, 2); g.lineTo(cx + 18, 6); g.lineTo(cx + 3, 16); g.closePath(); g.fill();
    g.restore();
    paint(g, cx - 8, 2, 16, H - 4, 8, c, { metal: true });
    glass(g, () => { g.beginPath(); g.ellipse(cx, H - 18, 6, 7, 0, 0, Math.PI * 2); }, cx - 6, H - 25, 12, 14);
    g.fillStyle = '#1e63d0'; g.fillRect(cx - 1.2, 20, 2.4, H - 50);
    for (const s of [-1, 1]) { rr(g, cx + s * 18 - 4, 50, 8, 18, 4); g.fillStyle = '#9aa3ad'; g.fill(); }
  },
};
T.patrolship = {
  name: '순시선', W: 62, fixed: ['#f4f6f8'], size: 1.1, draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,40,80,0.4)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 6;
    g.beginPath(); g.moveTo(4, 4); g.lineTo(W - 4, 4); g.lineTo(W - 2, 80); g.quadraticCurveTo(W - 4, 118, cx, H); g.quadraticCurveTo(4, 118, 2, 80); g.closePath();
    g.fillStyle = c; g.fill(); g.restore();
    g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
    // 갑판·조타실
    rr(g, 12, 36, W - 24, 46, 6); g.fillStyle = '#e8ebef'; g.fill(); g.strokeStyle = '#888'; g.lineWidth = 0.8; g.stroke();
    glass(g, () => rr(g, 16, 70, W - 32, 9, 2), 16, 70, W - 32, 9);
    circle(g, cx, 54, 6); g.fillStyle = '#c9d2dc'; g.fill(); line(g, cx, 48, cx, 60, '#555', 1.5);
    // 파란 띠 + 헬기 착륙장
    g.save(); g.beginPath(); g.moveTo(4, 4); g.lineTo(W - 4, 4); g.lineTo(W - 2, 80); g.quadraticCurveTo(W - 4, 118, cx, H); g.quadraticCurveTo(4, 118, 2, 80); g.closePath(); g.clip();
    g.fillStyle = '#1e63d0'; g.beginPath(); g.moveTo(0, 96); g.lineTo(W, 84); g.lineTo(W, 92); g.lineTo(0, 104); g.closePath(); g.fill(); g.restore();
    circle(g, cx, 18, 10); g.strokeStyle = '#ffd23f'; g.lineWidth = 1.5; g.stroke(); text(g, 'H', cx, 18.5, 9, '#ffd23f');
  },
};
T.train = {
  name: '전철', W: 56, fixed: ['#2f9e57', '#1e63d0', '#ffb300'], size: 1.05, draw: (g, W, c) => {
    const H = VEH_LEN;
    paint(g, 2, 2, W - 4, H - 4, 10, c, { shadow: true, metal: true, rf: 22 });
    g.save(); rr2(g, 2, 2, W - 4, H - 4, 10, 22); g.clip(); g.fillStyle = '#f4f6f8'; g.fillRect(4, 2, 3, H); g.fillRect(W - 7, 2, 3, H); g.restore();
    glass(g, () => rr2(g, 8, H - 22, W - 16, 14, 2, 10), 8, H - 22, W - 16, 14);
    for (let y = 16; y < H - 30; y += 22) { rr(g, W / 2 - 9, y, 18, 10, 2); g.fillStyle = '#b8c0ca'; g.fill(); }
    // 팬터그래프
    line(g, W / 2 - 10, 30, W / 2 + 10, 40, '#333', 1.4); line(g, W / 2 + 10, 30, W / 2 - 10, 40, '#333', 1.4);
    headlights(g, W, H - 7, { w: 7, h: 3.5, inset: 8 });
  },
};
T.locomotive = {
  name: '증기기관차', W: 56, fixed: ['#2b2f36', '#1e63d0', '#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2;
    wheels(g, W, [H * 0.2, H * 0.45, H * 0.62, H * 0.79], { tw: 8, tl: 16 });
    // 보일러 (긴 원통) + 운전실
    paint(g, 6, 40, W - 12, H - 44, (W - 12) / 2, c, { shadow: true, metal: true });
    paint(g, 2, 2, W - 4, 40, 6, shade(c, -0.1), { shadow: true });
    roofPanel(g, 6, 6, W - 12, 30, 5, '#5a1a1a');
    // 굴뚝·증기돔
    circle(g, cx, H - 20, 7); g.fillStyle = '#1b1b1e'; g.fill(); circle(g, cx, H - 20, 4); g.fillStyle = '#000'; g.fill();
    circle(g, cx, 80, 7); g.fillStyle = '#d4af37'; g.fill();
    for (const [x, y, r] of [[cx - 2, H - 30, 7], [cx + 4, H - 40, 9], [cx - 3, H - 52, 10]]) { circle(g, x, y, r); g.fillStyle = 'rgba(240,240,245,0.75)'; g.fill(); }
    rr(g, cx - 12, H - 4, 24, 4, 2); g.fillStyle = '#e53935'; g.fill();
  },
};

// ── 2차 배치 6: 하늘·군용·레이싱 ──
/** 위에서 본 비행기: 몸통 폭 bw, 날개 폭(=W), 날개 위치 wy */
function plane(g, W, c, { bw = 16, wy = 56, wingD = 22, sweep = 10, tailW = 36, nose = 'round', stripe = null } = {}) {
  const H = VEH_LEN, cx = W / 2;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 10; g.shadowOffsetX = 8; g.shadowOffsetY = 14;
  g.beginPath(); g.moveTo(cx - bw * 0.3, wy + wingD); g.lineTo(-1, wy + sweep * 0.2); g.lineTo(-1, wy - 4); g.lineTo(cx - bw * 0.3, wy - sweep);
  g.lineTo(cx + bw * 0.3, wy - sweep); g.lineTo(W + 1, wy - 4); g.lineTo(W + 1, wy + sweep * 0.2); g.lineTo(cx + bw * 0.3, wy + wingD); g.closePath();
  g.fillStyle = shade(c, -0.08); g.fill();
  g.beginPath(); g.moveTo(cx - 3, 20); g.lineTo(cx - tailW / 2, 8); g.lineTo(cx - tailW / 2, 3); g.lineTo(cx + tailW / 2, 3); g.lineTo(cx + tailW / 2, 8); g.lineTo(cx + 3, 20); g.closePath(); g.fill();
  g.restore();
  paint(g, cx - bw / 2, 2, bw, H - 4, nose === 'sharp' ? bw * 0.3 : bw / 2, c, { metal: true, rf: nose === 'sharp' ? 2 : bw / 2 });
  if (stripe) { g.fillStyle = stripe; g.fillRect(cx - 1.5, 14, 3, H - 40); }
  return { cx, H };
}
T.tank = {
  name: '전차', W: 70, size: 1.12, fixed: ['#556b2f', '#c9b27c'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tracks(g, W, H * 0.9);
    paint(g, 8, 10, W - 16, H - 22, 6, c, { shadow: true });
    // 포탑 + 긴 포신 (앞쪽)
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 4;
    paint(g, 14, 36, W - 28, 46, 12, shade(c, 0.08), {}); g.restore();
    paint(g, W / 2 - 3.5, 78, 7, 62, 3, shade(c, -0.1), {});
    circle(g, W * 0.36, 52, 6); g.fillStyle = shade(c, -0.25); g.fill();
    circle(g, W * 0.62, 56, 4); g.fillStyle = shade(c, -0.25); g.fill();
    g.save(); rr(g, 8, 10, W - 16, H - 22, 6); g.clip();
    for (const [x, y, r, col] of [[16, 24, 9, '#3c4a24'], [W - 18, 96, 10, '#6b5a3a'], [18, 104, 7, '#2f3a1c']]) { g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0.6, 0, Math.PI * 2); g.fillStyle = col; g.globalAlpha = 0.8; g.fill(); }
    g.restore();
  },
};
T.combatvehicle = {
  name: '기동전투차', W: 68, size: 1.1, fixed: ['#556b2f'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.16, H * 0.36, H * 0.6, H * 0.8], { tw: 11, tl: 20, out: 3 });
    paint(g, 2, 4, W - 4, H - 8, 8, c, { shadow: true, rf: 16 });
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 4;
    paint(g, 14, 30, W - 28, 40, 10, shade(c, 0.1), {}); g.restore();
    paint(g, W / 2 - 3, 66, 6, 72, 3, shade(c, -0.12), {});
    glass(g, () => rr(g, 12, H - 22, 16, 8, 2), 12, H - 22, 16, 8);
  },
};
T.bluejet = {
  name: '곡예비행기', W: 64, fixed: ['#1e63d0'], draw: (g, W, c) => {
    const p = plane(g, W, c, { bw: 14, wy: 62, wingD: 18, sweep: 8, tailW: 30, nose: 'sharp', stripe: '#ffffff' });
    glass(g, () => { g.beginPath(); g.ellipse(p.cx, p.H - 34, 5, 12, 0, 0, Math.PI * 2); }, p.cx - 5, p.H - 46, 10, 24, { light: true });
    for (const s of [-1, 1]) { rr(g, p.cx + s * 22 - 6, 58, 12, 3, 1); g.fillStyle = '#ffffff'; g.fill(); }
    // 꼬리에서 나오는 하얀 연기
    for (let i = 0; i < 5; i++) { circle(g, p.cx + Math.sin(i) * 2, -2 - i * 5, 3 + i); g.fillStyle = `rgba(255,255,255,${0.6 - i * 0.1})`; g.fill(); }
  },
};
T.fighter = {
  name: '전투기', W: 66, fixed: ['#8a939e'], draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 10; g.shadowOffsetX = 8; g.shadowOffsetY = 14;
    // 큰 삼각 날개 + 꼬리날개
    g.beginPath(); g.moveTo(cx, 96); g.lineTo(0, 46); g.lineTo(2, 36); g.lineTo(cx - 6, 40); g.lineTo(cx - 20, 14); g.lineTo(cx - 20, 4); g.lineTo(cx + 20, 4); g.lineTo(cx + 20, 14); g.lineTo(cx + 6, 40); g.lineTo(W - 2, 36); g.lineTo(W, 46); g.closePath();
    g.fillStyle = shade(c, -0.05); g.fill(); g.restore();
    paint(g, cx - 9, 6, 18, H - 8, 4, c, { metal: true, rf: 9 });
    glass(g, () => { g.beginPath(); g.ellipse(cx, H - 36, 5, 11, 0, 0, Math.PI * 2); }, cx - 5, H - 47, 10, 22);
    for (const s of [-1, 1]) line(g, cx + s * 8, 20, cx + s * 8, 60, 'rgba(0,0,0,0.3)', 1);
    for (const s of [-1, 1]) { circle(g, cx + s * 4, 4, 3.5); g.fillStyle = '#2b2f36'; g.fill(); }
  },
};
T.airliner = {
  name: '여객기', W: 74, size: 1.15, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    const p = plane(g, W, c, { bw: 18, wy: 64, wingD: 20, sweep: 18, tailW: 34 });
    glass(g, () => { g.beginPath(); g.ellipse(p.cx, p.H - 14, 6, 5, 0, 0, Math.PI * 2); }, p.cx - 6, p.H - 19, 12, 10);
    g.fillStyle = '#1e63d0'; g.fillRect(p.cx - 9, 12, 18, 6);
    for (let y = 24; y < p.H - 26; y += 6) { circle(g, p.cx - 6.5, y, 1); g.fillStyle = '#2b3b55'; g.fill(); circle(g, p.cx + 6.5, y, 1); g.fill(); }
    for (const s of [-1, 1]) for (const d of [16, 28]) { rr(g, p.cx + s * d - 4, 66, 8, 16, 4); g.fillStyle = '#b8c0ca'; g.fill(); g.strokeStyle = '#666'; g.lineWidth = 0.6; g.stroke(); }
  },
};
T.doctorheli = {
  name: '닥터헬기', W: 64, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    T.heli.draw(g, W, c);
    g.save(); g.beginPath(); g.ellipse(W / 2, 90, 17, 32, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#e53935'; g.fillRect(0, 70, W, 6); g.restore();
    cross(g, W / 2, 34, 10, '#e53935');
  },
};
T.silhouette = {
  name: '실루엣레이서', W: 68, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 50, ws: 18, roof: 26, rear: 10, r: 14, tw: 12, tl: 28, metal: true, ax2: 0.2 });
    // 커다란 앞 스포일러와 뒤 날개
    rr(g, -3, VEH_LEN - 6, W + 6, 7, 3); g.fillStyle = '#16171a'; g.fill();
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 4; g.shadowOffsetY = 3;
    rr(g, -2, 0, W + 4, 12, 3); g.fillStyle = shade(c, -0.2); g.fill(); g.restore();
    g.fillStyle = '#ffd23f'; g.fillRect(0, 70, W, 5);
    circle(g, W / 2, 104, 9); g.fillStyle = '#fff'; g.fill(); text(g, String((o.num ?? 7)), W / 2, 104.5, 10, '#111');
  },
};
T.lemans = {
  name: '내구레이스카', W: 66, draw: (g, W, c, o) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.78], { tw: 11, tl: 26, out: 0 });
    paint(g, 2, 4, W - 4, H - 8, 22, c, { shadow: true, metal: true, rt: 10, rf: 26 });
    // 가운데 조종석 물방울
    glass(g, () => { g.beginPath(); g.ellipse(W / 2, 80, 11, 18, 0, 0, Math.PI * 2); }, W / 2 - 11, 62, 22, 36);
    // 뒤쪽 긴 꼬리 날개 + 상어 지느러미
    rr(g, 2, 2, W - 4, 8, 2); g.fillStyle = shade(c, -0.3); g.fill();
    rr(g, W / 2 - 1.5, 10, 3, 50, 1); g.fillStyle = shade(c, -0.25); g.fill();
    g.fillStyle = '#ff8a1e'; g.fillRect(8, 110, W - 16, 4);
    circle(g, W / 2, 40, 8); g.fillStyle = '#fff'; g.fill(); text(g, String(o.num ?? 18), W / 2, 40.5, 9, '#111');
  },
};
T.sixwheel = {
  name: '6바퀴경주차', W: 60, draw: (g, W, c) => {
    const H = VEH_LEN;
    // 앞바퀴 4개(작게) + 뒷바퀴 2개(크게)
    tire(g, 2, 98, 9, 14); tire(g, W - 11, 98, 9, 14); tire(g, 2, 116, 9, 14); tire(g, W - 11, 116, 9, 14);
    tire(g, 0, 12, 13, 26); tire(g, W - 13, 12, 13, 26);
    rr(g, 6, 2, W - 12, 9, 2); g.fillStyle = shade(c, -0.2); g.fill();
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 6; g.shadowOffsetY = 3;
    g.beginPath(); g.moveTo(W / 2 - 8, 136); g.lineTo(W / 2 + 8, 136); g.lineTo(W / 2 + 12, 90); g.lineTo(W / 2 + 16, 60); g.lineTo(W / 2 + 15, 16); g.lineTo(W / 2 - 15, 16); g.lineTo(W / 2 - 16, 60); g.lineTo(W / 2 - 12, 90); g.closePath();
    const bg = g.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, shade(c, -0.4)); bg.addColorStop(0.45, shade(c, 0.2)); bg.addColorStop(1, shade(c, -0.45));
    g.fillStyle = bg; g.fill(); g.restore();
    circle(g, W / 2, 60, 7); g.fillStyle = '#ffd23f'; g.fill();
    rr(g, W / 2 - 14, 128, 28, 6, 2); g.fillStyle = shade(c, -0.2); g.fill();
  },
};
T.raceteam = {
  name: '경주차운반트럭', W: 64, draw: (g, W, c) => {
    const b = trailerBase(g, W, c, { deck: shade(c, 0.6), cabLen: 32 });
    g.save(); rr(g, 1, 2, W - 2, VEH_LEN - 40, 3); g.clip();
    g.fillStyle = c; g.beginPath(); g.moveTo(0, 20); g.lineTo(W, 60); g.lineTo(W, 74); g.lineTo(0, 34); g.closePath(); g.fill();
    g.restore();
    // 지붕 위 작은 경주차 그림 (팀 로고 대신 체크무늬)
    for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(b.x + 6 + i * ((b.w - 12) / 8), b.y + b.h - 14 + j * 4, (b.w - 12) / 8, 4); }
  },
};
T.mini4wd = {
  name: '미니카', W: 50, size: 0.72, draw: (g, W, c) => {
    const H = VEH_LEN;
    // 커다란 바퀴 + 옆 롤러
    tire(g, -2, 14, 12, 26); tire(g, W - 10, 14, 12, 26); tire(g, -2, 96, 12, 26); tire(g, W - 10, 96, 12, 26);
    for (const [x, y] of [[-6, 4], [W + 6, 4], [-6, 134], [W + 6, 134]]) { circle(g, x, y, 4); g.fillStyle = '#e8ebef'; g.fill(); g.strokeStyle = '#666'; g.lineWidth = 0.8; g.stroke(); }
    line(g, -6, 4, 6, 8, '#888', 2); line(g, W + 6, 4, W - 6, 8, '#888', 2); line(g, -6, 134, 6, 128, '#888', 2); line(g, W + 6, 134, W - 6, 128, '#888', 2);
    paint(g, 6, 8, W - 12, H - 14, 10, c, { shadow: true, metal: true, rf: 18 });
    g.beginPath(); g.moveTo(W / 2, H - 12); g.lineTo(W - 10, 70); g.lineTo(W - 12, 30); g.lineTo(12, 30); g.lineTo(10, 70); g.closePath(); g.fillStyle = shade(c, 0.25); g.fill();
    glass(g, () => rr(g, W / 2 - 6, 56, 12, 20, 5), W / 2 - 6, 56, 12, 20);
    rr(g, 2, 4, W - 4, 8, 2); g.fillStyle = '#16171a'; g.fill();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(W / 2, 90); g.lineTo(W / 2 + 6, 100); g.lineTo(W / 2 - 6, 100); g.closePath(); g.fill();
  },
};

// ── 2차 배치 7: 스포츠카 종류·도로 서비스 ──
T.popup = {
  name: '팝업라이트스포츠카', W: 60, draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 46, ws: 18, roof: 28, rear: 16, r: 10, ax2: 0.22, noGrille: true, lamp: { w: 1, h: 1, inset: -20 } });
    // 본넷 위로 올라온 네모 전조등 두 개
    for (const x of [7, W - 21]) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 3; g.shadowOffsetY = 2;
      rr(g, x, VEH_LEN - 22, 14, 9, 2); g.fillStyle = shade(c, -0.1); g.fill(); g.restore();
      rr(g, x + 1.5, VEH_LEN - 15.5, 11, 2.5, 1); g.fillStyle = '#fff6c8'; g.fill();
    }
    rr(g, 4, 4, W - 8, 5, 2); g.fillStyle = '#16171a'; g.fill();      // 뒤 날개
  },
};
T.classicmini = {
  name: '꼬마클래식카', W: 52, size: 0.75, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 26, ws: 16, roof: 56, rear: 10, r: 14, ax2: 0.16, ax1: 0.84, roofColor: '#f4f6f8', tw: 7, tl: 18 });
    // 동그란 전조등, 크롬 범퍼
    for (const x of [11, W - 11]) { circle(g, x, VEH_LEN - 9, 4.5); g.fillStyle = '#fff6c8'; g.fill(); g.strokeStyle = '#ccc'; g.lineWidth = 1.2; g.stroke(); }
    rr(g, 2, VEH_LEN - 3, W - 4, 3, 1.5); g.fillStyle = '#d9dee4'; g.fill();
    rr(g, 2, 0, W - 4, 3, 1.5); g.fill();
  },
};
T.steeltruck = {
  name: '각진전기트럭', W: 64, fixed: ['#c9ced6'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.2, H * 0.78], { tw: 10, tl: 26 });
    // 삼각형 지붕선: 앞에서 가운데로 올라갔다가 뒤로 길게 내려옴
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 8; g.shadowOffsetX = 2; g.shadowOffsetY = 5;
    g.beginPath(); g.moveTo(2, 4); g.lineTo(W - 2, 4); g.lineTo(W - 2, H - 8); g.lineTo(W - 8, H - 2); g.lineTo(8, H - 2); g.lineTo(2, H - 8); g.closePath();
    const mg = g.createLinearGradient(0, 0, W, 0); mg.addColorStop(0, '#8d949d'); mg.addColorStop(0.35, '#e8ebef'); mg.addColorStop(0.5, '#b7bec7'); mg.addColorStop(1, '#7a818a');
    g.fillStyle = mg; g.fill(); g.restore();
    g.lineWidth = 1; g.strokeStyle = '#555'; g.stroke();
    // 큰 유리 지붕 (각진)
    glass(g, () => trap(g, 10, W - 10, 40, 8, W - 8, 96), 8, 40, W - 16, 56);
    line(g, 2, 96, W - 2, 96, 'rgba(0,0,0,0.4)', 1.2);
    rr(g, 6, H - 7, W - 12, 3, 1); g.fillStyle = '#ffffff'; g.fill();      // 한 줄 전조등
    rr(g, 6, 5, W - 12, 2.5, 1); g.fillStyle = '#ff3030'; g.fill();
    rr(g, 8, 10, W - 16, 26, 2); g.fillStyle = '#5a6068'; g.fill();          // 짐칸 덮개
  },
};
T.safetycar = {
  name: '세이프티카', W: 60, fixed: ['#f4f6f8', '#ffb300'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 42, ws: 18, roof: 30, rear: 14, r: 16, metal: true, ax2: 0.22 });
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 16); g.clip();
    g.fillStyle = '#e53935'; g.fillRect(W * 0.38, 4, 5, VEH_LEN); g.fillStyle = '#1e63d0'; g.fillRect(W * 0.52, 4, 5, VEH_LEN);
    g.restore();
    lightbar(g, W, p.yRoof + 10, ['#ffb300', '#3ad04a']);
    text(g, 'SAFETY', W / 2, p.yHood + 24, 7, '#111');
  },
};
T.signcar = {
  name: '표지판차', W: 60, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#f4f6f8' });
    // 위로 세운 큰 전광 표지판
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    rr(g, b.x + 2, b.y + 8, b.w - 4, 44, 3); g.fillStyle = '#16181c'; g.fill(); g.restore();
    text(g, '공사중', W / 2, b.y + 22, 10, '#ffb300'); text(g, '천천히', W / 2, b.y + 38, 10, '#ff6d00');
    for (const x of [b.x + 6, b.x + b.w - 6]) { circle(g, x, b.y + 58, 3.5); g.fillStyle = '#ffb300'; g.fill(); }
    g.save(); rr(g, 2, VEH_LEN - 46, W - 4, 6, 1); g.clip();
    for (let x = -10; x < W + 10; x += 6) { g.fillStyle = (x / 6) % 2 ? '#e53935' : '#ffffff'; g.beginPath(); g.moveTo(x, VEH_LEN - 46); g.lineTo(x + 3, VEH_LEN - 46); g.lineTo(x + 9, VEH_LEN - 40); g.lineTo(x + 6, VEH_LEN - 40); g.fill(); }
    g.restore();
  },
};
T.mountainrescue = {
  name: '산악구조차', W: 64, fixed: ['#e0262b'], draw: (g, W, c) => {
    passenger(g, W, c, { hood: 28, ws: 14, roof: 62, rear: 8, r: 8, tw: 12, tl: 28, ax2: 0.2, roofColor: '#f4f6f8' });
    // 지붕 짐받이 + 로프·들것
    rr(g, 12, 42, W - 24, 50, 3); g.strokeStyle = '#2b2f36'; g.lineWidth = 2; g.stroke();
    rr(g, 16, 48, W - 32, 18, 3); g.fillStyle = '#ff8a1e'; g.fill();
    circle(g, W / 2, 80, 7); g.strokeStyle = '#ffd23f'; g.lineWidth = 2.5; g.stroke();
    lightbar(g, W, 96);
    rr(g, -2, VEH_LEN - 4, W + 4, 5, 2); g.fillStyle = '#2b2f36'; g.fill();      // 앞 윈치 범퍼
  },
};
T.roadservice = {
  name: '긴급출동서비스카', W: 62, fixed: ['#ffc928'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.14, H * 0.3, H * 0.8], { tw: 9, tl: 22 });
    paint(g, 2, 4, W - 4, H - 46, 4, '#3a3f46', { shadow: true });
    // 작은 견인 붐 + 고리
    paint(g, W / 2 - 5, 6, 10, 70, 3, '#f4f6f8', {});
    line(g, W / 2, 6, W / 2, -6, '#222', 1.5); circle(g, W / 2, -6, 3); g.strokeStyle = '#222'; g.lineWidth = 1.5; g.stroke();
    for (const x of [8, W - 16]) { rr(g, x, 20, 8, 40, 2); g.fillStyle = '#5a6068'; g.fill(); }
    cab(g, W, c, { len: 38, y: H - 42 });
    lightbar(g, W, H - 36, ['#ffb300', '#ffb300']);
  },
};
T.roadpatrol = {
  name: '도로순찰차', W: 58, fixed: ['#ffc928'], draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 30, ws: 14, roof: 54, rear: 12, r: 12, tw: 9, tl: 25, ax2: 0.2 });
    // 지붕 위 화살표 전광판
    rr(g, 10, p.yRoof + 8, W - 20, 26, 3); g.fillStyle = '#16181c'; g.fill();
    g.beginPath(); g.moveTo(16, p.yRoof + 21); g.lineTo(W - 20, p.yRoof + 21); g.moveTo(W - 26, p.yRoof + 14); g.lineTo(W - 18, p.yRoof + 21); g.lineTo(W - 26, p.yRoof + 28);
    g.strokeStyle = '#ffb300'; g.lineWidth = 2.6; g.stroke();
    lightbar(g, W, p.yRoof + 38, ['#ffb300', '#ffb300']);
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 12); g.clip(); g.fillStyle = '#16181c'; g.fillRect(0, p.yHood + 8, W, 4); g.restore();
  },
};

// ── 2차 배치 8: 기프트 세트 테마 ──
T.fishtruck = {
  name: '생선트럭', W: 60, fixed: ['#1e63d0', '#f4f6f8'], draw: (g, W, c) => {
    const b = flatbed(g, W, c, { bed: '#c9d2dc' });
    // 얼음 위 생선 상자
    rr(g, b.x, b.y, b.w, b.h, 3); g.fillStyle = '#e6f4fb'; g.fill();
    for (let i = 0; i < 18; i++) { rr(g, b.x + 3 + (i * 11) % (b.w - 8), b.y + 3 + (i * 17) % (b.h - 8), 5, 4, 1); g.fillStyle = 'rgba(160,210,240,0.7)'; g.fill(); }
    const fish = (x, y, rot, col) => {
      g.save(); g.translate(x, y); g.rotate(rot);
      g.beginPath(); g.ellipse(0, 0, 4, 13, 0, 0, Math.PI * 2); const fg = g.createLinearGradient(-4, 0, 4, 0);
      fg.addColorStop(0, shade(col, -0.3)); fg.addColorStop(0.5, shade(col, 0.4)); fg.addColorStop(1, shade(col, -0.3)); g.fillStyle = fg; g.fill();
      g.beginPath(); g.moveTo(0, -11); g.lineTo(-5, -18); g.lineTo(5, -18); g.closePath(); g.fillStyle = col; g.fill();
      circle(g, 0, 9, 1.2); g.fillStyle = '#111'; g.fill(); g.restore();
    };
    fish(18, 26, 0.2, '#8fa3b8'); fish(32, 30, -0.15, '#e5735b'); fish(44, 24, 0.1, '#8fa3b8');
    fish(20, 64, -0.1, '#e5735b'); fish(34, 70, 0.25, '#8fa3b8'); fish(46, 64, -0.2, '#d9a441');
  },
};
T.dinotruck = {
  name: '공룡운반차', W: 64, draw: (g, W, c) => {
    const b = trailerBase(g, W, c, { deck: '#5b4a3a', cabLen: 32 });
    // 초록 공룡 (위에서 본 등과 긴 꼬리)
    const cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    g.beginPath(); g.ellipse(cx, b.y + 50, 15, 22, 0, 0, Math.PI * 2); g.fillStyle = '#4caf50'; g.fill();
    g.beginPath(); g.moveTo(cx - 6, b.y + 32); g.quadraticCurveTo(cx + 10, b.y + 14, cx - 2, b.y + 2); g.quadraticCurveTo(cx + 2, b.y + 16, cx + 6, b.y + 32); g.fill();
    g.beginPath(); g.ellipse(cx, b.y + 78, 7, 10, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = '#2e7d32'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(cx - 3, b.y + 34 + i * 6); g.lineTo(cx, b.y + 30 + i * 6); g.lineTo(cx + 3, b.y + 34 + i * 6); g.fill(); }
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 15, b.y + 60, 4, 6, s * 0.3, 0, Math.PI * 2); g.fillStyle = '#43a047'; g.fill(); }
    circle(g, cx - 3, b.y + 82, 1.4); g.fillStyle = '#111'; g.fill(); circle(g, cx + 3, b.y + 82, 1.4); g.fill();
    // 묶은 줄
    for (const y of [b.y + 40, b.y + 62]) line(g, b.x, y, b.x + b.w, y, '#ffb300', 1.6);
  },
};
T.poletrailer = {
  name: '장대화물트레일러', W: 60, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.06, H * 0.16, H * 0.84], { tw: 9, tl: 16 });
    // 앞 트럭과 뒤 대차를 잇는 긴 철근 다발
    for (let i = 0; i < 7; i++) { const x = 10 + i * ((W - 20) / 6); rr(g, x - 2.5, 2, 5, H - 34, 2.5); const pg = g.createLinearGradient(x - 2.5, 0, x + 2.5, 0); pg.addColorStop(0, '#6b7178'); pg.addColorStop(0.5, '#d9dee4'); pg.addColorStop(1, '#5a6068'); g.fillStyle = pg; g.fill(); }
    for (const y of [24, 60, 92]) { rr(g, 6, y, W - 12, 4, 1); g.fillStyle = '#e53935'; g.fill(); }
    rr(g, 4, 0, W - 8, 6, 2); g.fillStyle = '#ffb300'; g.fill();
    cab(g, W, c, { len: 30, y: H - 34 });
  },
};
T.icetrailer = {
  name: '아이스크림트레일러', W: 62, fixed: ['#5ab0ff'], draw: (g, W, c) => {
    const b = trailerBase(g, W, c, { deck: '#e8f4ff', cabLen: 32 });
    // 커다란 막대 아이스크림 그림
    const cx = W / 2;
    rr(g, cx - 3, b.y + 2, 6, 18, 2); g.fillStyle = '#e8c48a'; g.fill();
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
    rr(g, cx - 16, b.y + 16, 32, 62, 12); g.fillStyle = '#5ab0ff'; g.fill(); g.restore();
    rr(g, cx - 16, b.y + 62, 32, 16, 8); g.fillStyle = '#a7dcff'; g.fill();
    circle(g, cx - 6, b.y + 40, 2.5); g.fillStyle = '#123'; g.fill(); circle(g, cx + 6, b.y + 40, 2.5); g.fill();
    g.beginPath(); g.arc(cx, b.y + 30, 7, 0.2, Math.PI - 0.2, true); g.strokeStyle = '#123'; g.lineWidth = 1.6; g.stroke();
  },
};

// ── 우주 탈것 (우주 기지 테마) ─────────────────────────────
T.moonrover = {
  name: '달 탐사차', W: 66, size: 1.04, fixed: ['#f4f6f8', '#ffd23f'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 바퀴 6개 (철망 바퀴)
    for (const y of [24, 70, 116]) for (const x of [-3, W - 11]) {
      tire(g, x, y - 13, 14, 26);
      g.strokeStyle = 'rgba(200,200,210,0.5)'; g.lineWidth = 1;
      for (let k = 0; k < 4; k++) line(g, x + 2, y - 10 + k * 6, x + 12, y - 7 + k * 6, 'rgba(200,200,210,0.5)', 1);
    }
    // 바퀴 팔
    for (const y of [24, 70, 116]) { line(g, 10, y, 20, y, '#7d8794', 3); line(g, W - 10, y, W - 20, y, '#7d8794', 3); }
    paint(g, 12, 10, W - 24, H - 22, 10, c, { shadow: true, metal: true });
    // 태양광 판
    rr(g, 18, 16, W - 36, 38, 4); g.fillStyle = '#20407c'; g.fill();
    for (let x = 18; x < W - 18; x += 9) line(g, x, 16, x, 54, 'rgba(160,200,255,0.55)', 0.8);
    for (let y = 16; y < 54; y += 9) line(g, 18, y, W - 18, y, 'rgba(160,200,255,0.55)', 0.8);
    // 안테나 접시
    circle(g, W * 0.3, 86, 9); g.fillStyle = '#f4f6f8'; g.fill(); g.strokeStyle = '#9aa3ad'; g.lineWidth = 1.2; g.stroke();
    circle(g, W * 0.3, 86, 2.5); g.fillStyle = '#e53935'; g.fill();
    // 카메라 머리
    rr(g, W * 0.52, 92, 16, 22, 4); g.fillStyle = '#5d6670'; g.fill();
    circle(g, W * 0.52 + 5, 110, 3.5); g.fillStyle = '#7fd0ff'; g.fill(); circle(g, W * 0.52 + 11, 110, 3.5); g.fill();
    headlights(g, W, H - 14, { w: 8, h: 5, inset: 16, color: '#bfe8ff' });
  },
};
T.rocketcar = {
  name: '로켓 자동차', W: 58, draw: (g, W, c) => {
    const H = VEH_LEN;
    // 뒤쪽 불꽃 (위쪽)
    for (const x of [W * 0.3, W * 0.7]) {
      const fg = g.createLinearGradient(0, 0, 0, 22);
      fg.addColorStop(0, 'rgba(255,240,120,0)'); fg.addColorStop(0.4, '#ffb020'); fg.addColorStop(1, '#fff6c8');
      g.fillStyle = fg; g.beginPath(); g.moveTo(x - 6, 22); g.quadraticCurveTo(x, -6, x + 6, 22); g.fill();
    }
    wheels(g, W, [H * 0.3, H * 0.76], { tw: 8, tl: 22, rim: true });
    paint(g, 4, 18, W - 8, H - 24, 16, c, { shadow: true, rf: 26 });
    // 로켓 엔진 두 개
    for (const x of [W * 0.3, W * 0.7]) { rr(g, x - 7, 16, 14, 26, 5); g.fillStyle = '#9aa3ad'; g.fill(); circle(g, x, 20, 4.5); g.fillStyle = '#2b2b2b'; g.fill(); }
    // 날개
    g.fillStyle = shade(c, -0.25);
    g.beginPath(); g.moveTo(4, 46); g.lineTo(-4, 62); g.lineTo(4, 64); g.fill();
    g.beginPath(); g.moveTo(W - 4, 46); g.lineTo(W + 4, 62); g.lineTo(W - 4, 64); g.fill();
    glass(g, () => rr2(g, 12, 66, W - 24, 34, 6, 14), 12, 66, W - 24, 34);
    // 줄무늬 + 별
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(W / 2 - 3, 104, 6, H - 116);
    text(g, '★', W / 2, 54, 12, '#ffd23f');
    headlights(g, W, H - 12, { w: 9, h: 5, inset: 8, color: '#bfe8ff' });
  },
};
T.shuttle = {
  name: '우주 왕복선', W: 74, fixed: ['#f4f6f8'], size: 1.16, draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetX = 6; g.shadowOffsetY = 12;
    // 삼각 날개
    g.beginPath(); g.moveTo(cx, 54); g.lineTo(-2, 30); g.lineTo(-2, 14); g.lineTo(cx - 10, 14); g.lineTo(cx + 10, 14); g.lineTo(W + 2, 14); g.lineTo(W + 2, 30); g.closePath();
    g.fillStyle = '#e3e7ec'; g.fill();
    g.restore();
    // 날개 아래 검은 단열판 테두리
    g.beginPath(); g.moveTo(-2, 30); g.lineTo(cx - 12, 60); g.lineTo(cx - 12, 54); g.lineTo(-2, 24); g.fillStyle = '#2b2f36'; g.fill();
    g.beginPath(); g.moveTo(W + 2, 30); g.lineTo(cx + 12, 60); g.lineTo(cx + 12, 54); g.lineTo(W + 2, 24); g.fill();
    // 몸통
    paint(g, cx - 13, 4, 26, H - 8, 13, c, { metal: true, rf: 13 });
    // 검은 코
    g.save(); rr(g, cx - 13, 4, 26, H - 8, 13); g.clip(); g.fillStyle = '#2b2f36'; g.fillRect(cx - 14, H - 22, 28, 22); g.restore();
    glass(g, () => rr(g, cx - 8, H - 40, 16, 12, 4), cx - 8, H - 40, 16, 12);
    // 화물칸 문 선 + 엔진 3개
    line(g, cx, 14, cx, H - 44, 'rgba(0,0,0,0.25)', 1);
    for (const x of [cx - 7, cx, cx + 7]) { circle(g, x, 6, 4); g.fillStyle = '#5d6670'; g.fill(); }
    text(g, '★', cx + 22, 24, 7, '#1e63d0'); text(g, '★', cx - 22, 24, 7, '#e53935');
  },
};
T.ufo = {
  name: '비행접시', W: 76, fixed: ['#c9ced6', '#7fe0a0', '#b39bff'], size: 1.0, draw: (g, W, c) => {
    const H = VEH_LEN, cx = W / 2, cy = H / 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 12; g.shadowOffsetX = 8; g.shadowOffsetY = 14;
    circle(g, cx, cy, W / 2 - 1); g.fillStyle = shade(c, -0.2); g.fill();
    g.restore();
    const gr = g.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, W / 2);
    gr.addColorStop(0, shade(c, 0.35)); gr.addColorStop(0.7, c); gr.addColorStop(1, shade(c, -0.4));
    circle(g, cx, cy, W / 2 - 1); g.fillStyle = gr; g.fill();
    circle(g, cx, cy, W / 2 - 1); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.stroke();
    // 테두리 불빛
    const cols = ['#ff5c7a', '#ffd23f', '#7fd0ff', '#7ee06a'];
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; circle(g, cx + Math.cos(a) * (W / 2 - 7), cy + Math.sin(a) * (W / 2 - 7), 3); g.fillStyle = cols[i % 4]; g.fill(); }
    circle(g, cx, cy, W / 2 - 14); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.5; g.stroke();
    // 유리 돔 + 외계인
    glass(g, () => circle(g, cx, cy, 17), cx - 17, cy - 17, 34, 34, { light: true });
    circle(g, cx, cy + 2, 8); g.fillStyle = '#7ee06a'; g.fill();
    circle(g, cx - 3, cy, 2); circle(g, cx + 3, cy, 2); g.fillStyle = '#111'; g.fill();
  },
};
T.moonbuggy = {
  name: '달 버기', W: 62, fixed: ['#ffd23f', '#f4f6f8', '#ff7a1a'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -3, 14, 15, 32); tire(g, W - 12, 14, 15, 32);
    tire(g, -3, 94, 15, 32); tire(g, W - 12, 94, 15, 32);
    rr(g, 10, 16, W - 20, 108, 10); g.fillStyle = c; g.fill();
    g.strokeStyle = '#c9ced6'; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(12, 124); g.lineTo(10, 30); g.lineTo(W - 10, 30); g.lineTo(W - 12, 124); g.closePath(); g.stroke();
    // 색 판 + 우주인 두 명 (헬멧)
    rr(g, 14, 40, W - 28, 20, 4); g.fillStyle = shade(c, -0.25); g.fill();
    for (const x of [W * 0.32, W * 0.68]) {
      circle(g, x, 80, 10); g.fillStyle = '#f4f6f8'; g.fill(); g.strokeStyle = '#9aa3ad'; g.lineWidth = 1; g.stroke();
      circle(g, x, 82, 6.5); g.fillStyle = '#e8a33a'; g.fill();
      circle(g, x - 2, 80, 2); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill();
    }
    // 안테나 + 깃발
    line(g, 16, 30, 16, 12, '#9aa3ad', 1.5); g.fillStyle = '#e53935'; g.fillRect(16, 12, 10, 6);
    headlights(g, W, H - 16, { w: 8, h: 5, inset: 14, color: '#bfe8ff' });
  },
};
T.spacebus = {
  name: '우주 셔틀버스', W: 60, size: 1.1, fixed: ['#7b5cd6', '#2f7dd1', '#f4f6f8'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 호버 패드 (바퀴 대신 빛)
    for (const y of [26, H - 28]) for (const x of [-2, W - 10]) {
      const hg = g.createRadialGradient(x + 6, y, 1, x + 6, y, 12);
      hg.addColorStop(0, 'rgba(127,208,255,0.95)'); hg.addColorStop(1, 'rgba(127,208,255,0)');
      g.fillStyle = hg; g.beginPath(); g.arc(x + 6, y, 12, 0, Math.PI * 2); g.fill();
      rr(g, x + 1, y - 8, 10, 16, 4); g.fillStyle = '#5d6670'; g.fill();
    }
    paint(g, 3, 4, W - 6, H - 8, 22, c, { shadow: true, metal: true });
    // 동그란 창문들
    for (let y = 22; y < H - 40; y += 18) for (const x of [W * 0.3, W * 0.7]) {
      glass(g, () => circle(g, x, y, 6), x - 6, y - 6, 12, 12, { light: true });
    }
    glass(g, () => rr2(g, 10, H - 30, W - 20, 18, 4, 14), 10, H - 30, W - 20, 18);
    rr(g, W / 2 - 10, 6, 20, 8, 3); g.fillStyle = '#7fd0ff'; g.fill();
  },
};
T.rockettruck = {
  name: '로켓 운반차', W: 64, size: 1.22, fixed: ['#2f5fb8', '#5d6670'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [16, 34, 62, 84, H - 24], { tw: 9, tl: 15 });
    // 운전석 (앞)
    paint(g, 4, H - 38, W - 8, 34, 10, c, { shadow: true });
    glass(g, () => rr2(g, 9, H - 20, W - 18, 12, 3, 8), 9, H - 20, W - 18, 12);
    headlights(g, W, H - 10, { w: 9, h: 5, inset: 6 });
    // 짐칸 + 로켓 (누워 있음)
    paint(g, 6, 4, W - 12, H - 46, 6, '#7d8794');
    g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 6; g.shadowOffsetX = 2; g.shadowOffsetY = 4;
    rr(g, W / 2 - 13, 2, 26, H - 50, 12); g.fillStyle = '#f4f6f8'; g.fill(); g.restore();
    const rg = g.createLinearGradient(W / 2 - 13, 0, W / 2 + 13, 0);
    rg.addColorStop(0, 'rgba(0,0,0,0.25)'); rg.addColorStop(0.4, 'rgba(255,255,255,0.2)'); rg.addColorStop(1, 'rgba(0,0,0,0.3)');
    rr(g, W / 2 - 13, 2, 26, H - 50, 12); g.fillStyle = rg; g.fill();
    // 빨간 코(앞쪽), 날개(뒤쪽)
    g.fillStyle = '#e53935';
    g.beginPath(); g.moveTo(W / 2 - 13, H - 66); g.quadraticCurveTo(W / 2, H - 40, W / 2 + 13, H - 66); g.lineTo(W / 2 + 13, H - 72); g.lineTo(W / 2 - 13, H - 72); g.fill();
    g.beginPath(); g.moveTo(W / 2 - 13, 10); g.lineTo(W / 2 - 22, 2); g.lineTo(W / 2 - 13, 22); g.fill();
    g.beginPath(); g.moveTo(W / 2 + 13, 10); g.lineTo(W / 2 + 22, 2); g.lineTo(W / 2 + 13, 22); g.fill();
    circle(g, W / 2, 50, 5); g.fillStyle = '#7fd0ff'; g.fill();
    text(g, 'KOREA', W / 2, 30, 5.5, '#1e63d0', -Math.PI / 2);
  },
};
T.hovercar = {
  name: '호버카', W: 60, fixed: ['#ff5c7a', '#00b8d9', '#c6e03a', '#f4f6f8'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 바닥 빛
    const hg = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, H / 2);
    hg.addColorStop(0, 'rgba(127,208,255,0.55)'); hg.addColorStop(1, 'rgba(127,208,255,0)');
    g.fillStyle = hg; g.fillRect(-10, 0, W + 20, H);
    paint(g, 2, 8, W - 4, H - 16, 26, c, { shadow: true, metal: true });
    // 옆 날개 빛줄기
    g.fillStyle = '#7fd0ff'; rr(g, 0, 40, 4, 60, 2); g.fill(); rr(g, W - 4, 40, 4, 60, 2); g.fill();
    glass(g, () => rr2(g, 10, 56, W - 20, 46, 8, 20), 10, 56, W - 20, 46);
    rr(g, W / 2 - 12, 14, 24, 10, 4); g.fillStyle = '#2b2b2b'; g.fill();
    rr(g, W / 2 - 9, 16, 18, 6, 3); g.fillStyle = '#7fd0ff'; g.fill();
    headlights(g, W, H - 18, { w: 10, h: 4, inset: 8, color: '#bfe8ff' });
  },
};

// ── 2026-12 추가: 우리 농촌 · 길거리 간식 · 바다 · 우리 동네 ─────────────
/** 붕어빵 한 마리 (머리가 +y) */
function fishBun(g, x, y, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.moveTo(-5, -9); g.lineTo(0, -4); g.lineTo(5, -9); g.closePath(); g.fillStyle = '#b8701f'; g.fill();   // 꼬리
  g.beginPath(); g.ellipse(0, 3, 6, 9, 0, 0, Math.PI * 2);
  const bg = g.createRadialGradient(-2, 0, 1, 0, 3, 9); bg.addColorStop(0, '#f2c46a'); bg.addColorStop(1, '#c47a22');
  g.fillStyle = bg; g.fill();
  g.strokeStyle = 'rgba(120,60,10,0.6)'; g.lineWidth = 0.8;
  for (const yy of [0, 3.5]) { g.beginPath(); g.arc(0, yy, 3, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
  circle(g, 2.2, 8, 1); g.fillStyle = '#5a2e0a'; g.fill();
  g.restore();
}
/** 배 몸통 (뱃머리 = 아래). 물결과 그림자 포함. 몸통 경로를 돌려줌 */
function boatHull(g, W, c, { bow = 36, stern = 8, side = 3, wake = true } = {}) {
  const H = VEH_LEN, cx = W / 2;
  const path = () => {
    g.beginPath(); g.moveTo(side + 2, stern); g.lineTo(W - side - 2, stern); g.lineTo(W - side, H - bow);
    g.quadraticCurveTo(W - side - 1, H - 8, cx, H - 1); g.quadraticCurveTo(side + 1, H - 8, side, H - bow); g.closePath();
  };
  if (wake) {   // 배 뒤 하얀 물거품
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { g.lineWidth = 3 - k * 0.7; g.beginPath(); g.moveTo(side + 4 - k * 3, stern + 2 - k * 4); g.quadraticCurveTo(cx, stern - 6 - k * 3, W - side - 4 + k * 3, stern + 2 - k * 4); g.stroke(); }
    g.restore();
  }
  g.save(); g.shadowColor = 'rgba(0,40,80,0.45)'; g.shadowBlur = 8; g.shadowOffsetX = 3; g.shadowOffsetY = 6;
  path(); g.fillStyle = c; g.fill(); g.restore();
  const gr = g.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, shade(c, -0.35)); gr.addColorStop(0.2, c); gr.addColorStop(0.45, shade(c, 0.18)); gr.addColorStop(0.8, c); gr.addColorStop(1, shade(c, -0.38));
  path(); g.fillStyle = gr; g.fill();
  path(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
  return path;
}
/** 물보라 (반투명 흰 동그라미 묶음) */
function spray(g, pts, color = 'rgba(255,255,255,0.7)') {
  g.save(); g.fillStyle = color;
  for (const [x, y, r] of pts) { circle(g, x, y, r); g.fill(); }
  g.restore();
}

// ── 우리 농촌 ──
T.tiller = {
  name: '경운기', W: 56, size: 0.92, fixed: ['#2c6fd6', '#e0262b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 뒤: 짐 싣는 수레
    tire(g, -1, 26, 8, 18); tire(g, W - 7, 26, 8, 18);
    paint(g, 3, 4, W - 6, 72, 4, c, { shadow: true });
    rr(g, 7, 8, W - 14, 64, 3); g.fillStyle = shade(c, -0.28); g.fill();
    for (const [x, y] of [[10, 14], [28, 16], [14, 38], [30, 42]]) { rr(g, x, y, 15, 18, 4); g.fillStyle = '#d8c08a'; g.fill(); line(g, x + 2, y + 9, x + 13, y + 9, 'rgba(90,60,20,0.5)', 1); }   // 쌀 포대
    seatTop(g, W / 2 - 9, 64, 18, 12, '#2b2b2b');
    helmet(g, W / 2, 70, 7, '#f0cf6a', '#c9a443');                                    // 밀짚모자 농부
    // 앞: 엔진과 큰 바퀴, 긴 손잡이
    line(g, 12, 76, 16, 100, '#555', 3); line(g, W - 12, 76, W - 16, 100, '#555', 3);
    tire(g, 0, 96, 11, 28); tire(g, W - 11, 96, 11, 28);
    paint(g, 12, 92, W - 24, 44, 8, c, { shadow: true });
    rr(g, 16, 96, W - 32, 14, 3); g.fillStyle = '#3a3d44'; g.fill();                 // 엔진
    circle(g, W / 2, 103, 4); g.fillStyle = '#9aa1ab'; g.fill();
    for (let y = 116; y < 132; y += 3) line(g, 17, y, W - 17, y, 'rgba(0,0,0,0.3)');   // 라디에이터
    headlights(g, W, H - 7, { w: 8, h: 4, inset: W / 2 - 4 });
  },
};
T.combine = {
  name: '콤바인', W: 68, size: 1.08, fixed: ['#e53935', '#2e7d32', '#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 무한궤도
    for (const x of [0, W - 13]) {
      rr(g, x, 6, 13, 96, 5); g.fillStyle = '#2b2b2b'; g.fill();
      for (let y = 9; y < 100; y += 5) line(g, x + 1, y, x + 12, y, 'rgba(255,255,255,0.18)', 1.5);
    }
    paint(g, 9, 4, W - 18, 100, 8, c, { shadow: true });
    paint(g, 13, 8, W * 0.46, 44, 6, tint(c, 0.15));                                   // 곡물 탱크
    for (let y = 14; y < 50; y += 6) line(g, 16, y, 13 + W * 0.46 - 3, y, 'rgba(0,0,0,0.15)');
    rr(g, W - 30, 8, 14, 60, 4); g.fillStyle = '#4a4f57'; g.fill();                    // 엔진 덮개
    for (let y = 12; y < 66; y += 4) line(g, W - 28, y, W - 18, y, 'rgba(255,255,255,0.15)');
    // 운전실
    paint(g, 14, 58, 30, 36, 6, tint(c, 0.1));
    glass(g, () => rr(g, 17, 80, 24, 11, 3), 17, 80, 24, 11);
    // 곡물 뽑는 관
    g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 3; g.shadowOffsetY = 2;
    rr(g, W - 8, 14, 7, 52, 3); g.fillStyle = shade(c, -0.15); g.fill(); g.restore();
    // 앞: 벼 베는 날과 릴
    paint(g, 0, 104, W, 32, 5, shade(c, -0.1), { shadow: true });
    rr(g, 3, 108, W - 6, 14, 6); g.fillStyle = '#d8dde3'; g.fill();
    for (let x = 6; x < W - 4; x += 5) line(g, x, 109, x, 121, 'rgba(0,0,0,0.35)', 1.2);
    g.fillStyle = '#9aa1ab';
    for (let x = 2; x < W; x += 9.5) { g.beginPath(); g.moveTo(x, 124); g.lineTo(x + 7, 124); g.lineTo(x + 3.5, 136); g.closePath(); g.fill(); }
  },
};
T.riceplanter = {
  name: '이앙기', W: 66, size: 0.92, fixed: ['#e53935', '#1e63d0', '#fb8c00'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 뒤: 모판 싣는 틀 (넓게)
    paint(g, 0, 4, W, 40, 4, c, { shadow: true });
    for (let i = 0; i < 4; i++) {
      const x = 3 + i * (W - 6) / 4;
      rr(g, x + 1, 8, (W - 6) / 4 - 2, 32, 2); g.fillStyle = '#6a4a2a'; g.fill();
      for (let k = 0; k < 14; k++) line(g, x + 3 + (k * 7) % ((W - 6) / 4 - 6), 10 + (k * 5) % 26, x + 4 + (k * 7) % ((W - 6) / 4 - 6), 14 + (k * 5) % 26, '#7cd04a', 1.6);   // 모
    }
    // 몸통
    tire(g, 6, 52, 12, 26); tire(g, W - 18, 52, 12, 26);
    tire(g, 10, 106, 10, 22); tire(g, W - 20, 106, 10, 22);
    paint(g, 16, 44, W - 32, 92, 10, c, { shadow: true });
    seatTop(g, W / 2 - 10, 54, 20, 18, '#2b2b2b');
    circle(g, W / 2, 84, 7); g.lineWidth = 2.5; g.strokeStyle = '#111'; g.stroke();
    rr(g, W / 2 - 12, 98, 24, 30, 5); g.fillStyle = shade(c, -0.2); g.fill();
    for (let y = 102; y < 126; y += 4) line(g, W / 2 - 9, y, W / 2 + 9, y, 'rgba(0,0,0,0.25)');
    headlights(g, W, H - 8, { w: 7, h: 4, inset: W / 2 - 14 });
  },
};
T.sprayer = {
  name: '방역차', W: 56, fixed: ['#2e7d32', '#1e63d0', '#f4f6f8'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 뒤로 뿜는 하얀 소독 연기
    spray(g, [[W / 2, 4, 12], [W / 2 - 14, 8, 9], [W / 2 + 14, 7, 9], [W / 2 - 6, -2, 8], [W / 2 + 8, -1, 7]], 'rgba(255,255,255,0.55)');
    wheels(g, W, [H * 0.25, H * 0.8], { tw: 7, tl: 19 });
    paint(g, 2, 8, W - 4, H - 50, 3, c, { shadow: true });
    paint(g, 7, 14, W - 14, 58, (W - 14) / 2, tint(c, 0.3), { metal: true });          // 약품 통
    line(g, 9, 43, W - 9, 43, 'rgba(0,0,0,0.2)', 2);
    circle(g, W / 2, 26, 5); g.fillStyle = '#5a5d63'; g.fill();
    rr(g, W / 2 - 4, 8, 8, 10, 2); g.fillStyle = '#5a5d63'; g.fill();                  // 분사구
    rr(g, 6, 76, W - 12, 12, 3); g.fillStyle = '#3a3d44'; g.fill();                     // 펌프
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};

// ── 길거리 간식 ──
T.bungeoppang = {
  name: '붕어빵트럭', W: 58, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.24, H * 0.8], { tw: 7, tl: 19 });
    paint(g, 1, 4, W - 2, H - 44, 4, c, { shadow: true });
    awning(g, W, '#ffffff', shade(c, -0.2), 8, H - 46);
    rr(g, 7, 10, W - 14, 74, 5); g.fillStyle = '#2f3136'; g.fill();                    // 붕어빵 틀
    for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) fishBun(g, 17 + k * (W - 34), 20 + r * 23, 0.95);
    rr(g, 8, 86, W - 16, 10, 3); g.fillStyle = '#fff3d6'; g.fill();
    text(g, '붕어빵', W / 2, 91.5, 8.5, '#8a4a12');
    cab(g, W, c, { len: 36, y: H - 40 });
  },
};
T.sweetpotato = {
  name: '군고구마 리어카', W: 54, size: 0.8, fixed: ['#8d6e63'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -1, 50, 7, 26); tire(g, W - 6, 50, 7, 26);
    paint(g, 3, 10, W - 6, 92, 4, c, { shadow: true });
    for (let x = 7; x < W - 6; x += 6) line(g, x, 12, x, 100, 'rgba(0,0,0,0.18)');
    // 드럼통 오븐
    g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
    rr(g, 8, 18, W - 16, 52, 8); g.fillStyle = '#26282d'; g.fill(); g.restore();
    rr(g, 11, 22, W - 22, 44, 6); g.fillStyle = '#3a3d44'; g.fill();
    for (const [x, y] of [[18, 32], [32, 30], [24, 46], [38, 50], [16, 56]]) {
      g.beginPath(); g.ellipse(x, y, 7, 4, 0.5, 0, Math.PI * 2); g.fillStyle = '#7a3b52'; g.fill();
      g.beginPath(); g.ellipse(x - 1, y - 1, 3, 1.5, 0.5, 0, Math.PI * 2); g.fillStyle = '#f0b44a'; g.fill();
    }
    // 연통과 김
    circle(g, W - 13, 82, 5); g.fillStyle = '#5a5d63'; g.fill();
    spray(g, [[W - 10, 76, 5], [W - 5, 70, 4], [W - 9, 64, 3]], 'rgba(255,255,255,0.6)');
    rr(g, 7, 86, 26, 12, 3); g.fillStyle = '#fff3d6'; g.fill();
    text(g, '군고구마', 20, 92, 6.5, '#7a3b10');
    // 앞 손잡이
    line(g, 8, 102, 8, 130, '#6b4a2a', 3); line(g, W - 8, 102, W - 8, 130, '#6b4a2a', 3);
    line(g, 6, 130, W - 6, 130, '#6b4a2a', 3);
  },
};
T.tteokbokki = {
  name: '떡볶이 포장마차', W: 62, fixed: ['#fb8c00', '#1e63d0', '#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.22, H * 0.8], { tw: 7, tl: 19 });
    // 포장마차 천막
    paint(g, 0, 3, W, H - 42, 8, c, { shadow: true });
    g.save(); rr(g, 0, 3, W, H - 42, 8); g.clip();
    for (let x = 6; x < W; x += 12) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 3, 6, H); }
    g.restore();
    line(g, W / 2, 6, W / 2, H - 42, 'rgba(0,0,0,0.25)', 2);
    // 큰 떡볶이 판
    propShadow(g, () => { circle(g, W / 2, 50, 22); g.fillStyle = '#333'; g.fill(); });
    circle(g, W / 2, 50, 22); g.fillStyle = '#2b2b2b'; g.fill();
    circle(g, W / 2, 50, 19); g.fillStyle = '#d9381e'; g.fill();
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7, rr0 = 4 + (k % 3) * 4.5;
      g.save(); g.translate(W / 2 + Math.cos(a) * rr0, 50 + Math.sin(a) * rr0); g.rotate(a * 1.7);
      rr(g, -6, -2.2, 12, 4.4, 2.2); g.fillStyle = '#fbe9d0'; g.fill(); g.restore();
    }
    g.beginPath(); g.moveTo(W / 2 + 4, 40); g.lineTo(W / 2 + 13, 44); g.lineTo(W / 2 + 6, 49); g.closePath(); g.fillStyle = '#f2c46a'; g.fill();   // 어묵
    spray(g, [[W / 2 - 8, 30, 4], [W / 2 + 6, 26, 3.5]], 'rgba(255,255,255,0.55)');
    rr(g, 8, 78, W - 16, 12, 3); g.fillStyle = '#fff3d6'; g.fill();
    text(g, '떡볶이', W / 2, 84.5, 9, '#c62828');
    cab(g, W, shade(c, -0.1), { len: 34, y: H - 38 });
  },
};
T.cottoncandy = {
  name: '솜사탕 수레', W: 54, size: 0.78, fixed: ['#f06292', '#4fc3f7'], draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, 0, 70, 7, 22); tire(g, W - 7, 70, 7, 22);
    paint(g, 6, 46, W - 12, 72, 6, '#ffffff', { shadow: true });
    line(g, 12, 118, 12, 134, '#888', 3); line(g, W - 12, 118, W - 12, 134, '#888', 3); line(g, 10, 134, W - 10, 134, '#888', 3);
    // 솜사탕 구름 (양옆으로 삐죽)
    spray(g, [[4, 98, 7], [8, 108, 6], [W - 4, 100, 7], [W - 8, 110, 6]], shade(c, 0.45));
    // 큰 파라솔
    const cx = W / 2, cy = 52, R = W / 2 + 2;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 7; g.shadowOffsetY = 4;
    circle(g, cx, cy, R); g.fillStyle = c; g.fill(); g.restore();
    for (let k = 0; k < 8; k++) {
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, k * Math.PI / 4, (k + 1) * Math.PI / 4); g.closePath();
      g.fillStyle = k % 2 ? shade(c, 0.12) : shade(c, -0.08); g.fill();
    }
    for (let k = 0; k < 8; k++) line(g, cx, cy, cx + Math.cos(k * Math.PI / 4) * R, cy + Math.sin(k * Math.PI / 4) * R, 'rgba(255,255,255,0.8)', 1.5);
    circle(g, cx, cy, 4); g.fillStyle = '#fff'; g.fill();
  },
};

// ── 바다 ──
T.sailboat = {
  name: '돛단배', W: 50, size: 0.95, draw: (g, W, c) => {
    boatHull(g, W, c, { bow: 44 });
    rr(g, 9, 14, W - 18, 92, 10); g.fillStyle = '#c79a5b'; g.fill();                   // 나무 갑판
    for (let x = 13; x < W - 10; x += 5) line(g, x, 16, x, 104, 'rgba(90,55,20,0.3)');
    // 돛 (위에서 보면 바람에 휜 천)
    g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 6; g.shadowOffsetX = 4; g.shadowOffsetY = 4;
    g.beginPath(); g.moveTo(W / 2, 86); g.quadraticCurveTo(W - 4, 54, W / 2 + 4, 14); g.lineTo(W / 2, 14); g.closePath();
    g.fillStyle = '#fbfbf6'; g.fill(); g.restore();
    line(g, W / 2, 86, W / 2, 14, '#6b4a2a', 2.5);                                       // 돛대·붐
    circle(g, W / 2, 86, 3.5); g.fillStyle = '#4a3a2a'; g.fill();
    helmet(g, W / 2 - 8, 30, 6, '#ffd23f');
  },
};
T.yacht = {
  name: '요트', W: 58, size: 1.05, draw: (g, W, c) => {
    boatHull(g, W, c, { bow: 46 });
    rr(g, 8, 12, W - 16, 30, 6); g.fillStyle = '#c79a5b'; g.fill();                    // 뒤 갑판
    for (let x = 12; x < W - 10; x += 5) line(g, x, 13, x, 41, 'rgba(90,55,20,0.3)');
    rr(g, 12, 16, 14, 18, 4); g.fillStyle = '#ffffff'; g.fill(); rr(g, W - 26, 16, 14, 18, 4); g.fill();   // 의자 쿠션
    paint(g, 9, 44, W - 18, 50, 14, tint(c, 0.25), { metal: true });                   // 선실 지붕
    glass(g, () => rr2(g, 12, 80, W - 24, 12, 3, 8), 12, 80, W - 24, 12);
    circle(g, W / 2, 60, 4); g.fillStyle = '#d0d6de'; g.fill();
    line(g, 6, 112, W - 6, 112, 'rgba(255,255,255,0.7)', 1.5);
  },
};
T.fireboat = {
  name: '소방정', W: 62, size: 1.1, fixed: ['#e53935'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 앞으로 쏘는 물줄기
    g.save(); g.strokeStyle = 'rgba(160,220,255,0.8)'; g.lineCap = 'round';
    for (const s of [-1, 1]) { g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2 + s * 10, 96); g.quadraticCurveTo(W / 2 + s * 34, 110, W / 2 + s * 30, 140); g.stroke(); }
    g.restore();
    boatHull(g, W, c, { bow: 40 });
    rr(g, 8, 14, W - 16, 26, 5); g.fillStyle = '#d0d6de'; g.fill();
    for (let x = 12; x < W - 10; x += 6) { circle(g, x + 2, 27, 2.5); g.fillStyle = '#9aa1ab'; g.fill(); }
    paint(g, 12, 42, W - 24, 40, 6, '#f4f6f8');                                          // 조타실
    glass(g, () => rr(g, 15, 70, W - 30, 9, 2), 15, 70, W - 30, 9);
    rr(g, W / 2 - 12, 48, 10, 5, 2); g.fillStyle = '#ff3b30'; g.fill(); rr(g, W / 2 + 2, 48, 10, 5, 2); g.fillStyle = '#2d7bff'; g.fill();   // 경광등
    for (const s of [-1, 1]) { circle(g, W / 2 + s * 10, 96, 6); g.fillStyle = '#c9ced6'; g.fill(); rr(g, W / 2 + s * 10 - 2, 96, 4, 12, 2); g.fillStyle = '#7a8088'; g.fill(); }   // 물대포
    text(g, '119', W / 2, 116, 10, '#ffffff');
  },
};
T.cargoship = {
  name: '화물선', W: 66, size: 1.3, fixed: ['#1f3b73'], draw: (g, W, c) => {
    boatHull(g, W, c, { bow: 34, stern: 6 });
    rr(g, 7, 8, W - 14, 26, 4); g.fillStyle = '#f4f6f8'; g.fill();                      // 선교
    glass(g, () => rr(g, 10, 27, W - 20, 5, 1), 10, 27, W - 20, 5);
    rr(g, W / 2 - 6, 11, 12, 10, 2); g.fillStyle = '#e53935'; g.fill();                  // 굴뚝
    const cols = ['#e53935', '#1e63d0', '#2e7d32', '#fb8c00', '#fdd835', '#8e24aa'];
    let k = 0;
    for (let y = 38; y < 102; y += 16) for (let x = 7; x < W - 8; x += (W - 14) / 3) {
      rr(g, x + 1, y, (W - 14) / 3 - 2, 14, 1.5); g.fillStyle = cols[k++ % cols.length]; g.fill();
      for (let yy = y + 3; yy < y + 13; yy += 3) line(g, x + 2, yy, x + (W - 14) / 3 - 3, yy, 'rgba(0,0,0,0.2)');
    }
    circle(g, W / 2, 118, 5); g.fillStyle = '#d0d6de'; g.fill();
  },
};
T.submarine = {
  name: '잠수함', W: 46, size: 1.0, fixed: ['#fdd835', '#3a4a6b'], draw: (g, W, c) => {
    const H = VEH_LEN;
    // 물속에 반쯤 잠긴 느낌: 둘레 물결
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2;
    g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 + 4, H / 2 - 2, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    paint(g, 4, 8, W - 8, H - 16, (W - 8) / 2, c, { shadow: true, metal: true });
    // 프로펠러
    g.fillStyle = '#5a5d63';
    for (const a of [0, 2.1, 4.2]) { g.save(); g.translate(W / 2, 8); g.rotate(a); rr(g, -2, -9, 4, 9, 2); g.fill(); g.restore(); }
    // 꼬리 날개
    rr(g, 2, 18, W - 4, 6, 3); g.fillStyle = shade(c, -0.25); g.fill();
    // 전망탑과 잠망경
    paint(g, W / 2 - 8, 56, 16, 34, 7, shade(c, -0.12));
    circle(g, W / 2, 64, 3); g.fillStyle = '#3a3d44'; g.fill();
    for (const y of [102, 114]) { circle(g, W / 2, y, 4.5); g.fillStyle = '#9fd7ff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = shade(c, -0.4); g.stroke(); }
  },
};
T.jetski = {
  name: '제트스키', W: 40, size: 0.72, draw: (g, W, c) => {
    const H = VEH_LEN;
    spray(g, [[W / 2, 8, 8], [W / 2 - 10, 12, 6], [W / 2 + 10, 12, 6], [W / 2, 0, 5]], 'rgba(255,255,255,0.7)');
    boatHull(g, W, c, { bow: 44, stern: 16, wake: false });
    rr(g, W / 2 - 7, 30, 14, 46, 6); g.fillStyle = '#2b2b2b'; g.fill();                 // 안장
    helmet(g, W / 2, 54, 8, '#ffffff');
    rr(g, 4, 82, W - 8, 5, 2); g.fillStyle = '#333'; g.fill();                           // 핸들
    paint(g, W / 2 - 8, 88, 16, 24, 6, shade(c, -0.15));
  },
};

// ── 우리 동네 ──
T.villagebus = {
  name: '마을버스', W: 54, size: 0.96, fixed: ['#7cb342', '#2e7d32'], draw: (g, W, c) => {
    bus(g, W, c);
    rr(g, W / 2 - 13, 50, 26, 16, 4); g.fillStyle = '#ffffff'; g.fill();
    text(g, '02', W / 2, 58.5, 11, shade(c, -0.35));
  },
};
T.librarybus = {
  name: '이동도서관', W: 60, size: 1.08, fixed: ['#1e63d0', '#8e24aa', '#2e7d32'], draw: (g, W, c) => {
    bus(g, W, c);
    // 지붕 위 펼친 책
    const y = 42;
    propShadow(g, () => { rr(g, 10, y, W - 20, 40, 4); g.fillStyle = '#fff'; g.fill(); });
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(W / 2, y + 4); g.quadraticCurveTo(W / 2 - 12, y - 2, 10, y + 2); g.lineTo(10, y + 40); g.quadraticCurveTo(W / 2 - 12, y + 36, W / 2, y + 42); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W / 2, y + 4); g.quadraticCurveTo(W / 2 + 12, y - 2, W - 10, y + 2); g.lineTo(W - 10, y + 40); g.quadraticCurveTo(W / 2 + 12, y + 36, W / 2, y + 42); g.closePath(); g.fill();
    line(g, W / 2, y + 4, W / 2, y + 42, 'rgba(0,0,0,0.35)', 1.2);
    for (let k = 0; k < 5; k++) { line(g, 14, y + 10 + k * 6, W / 2 - 4, y + 10 + k * 6, 'rgba(0,0,0,0.25)'); line(g, W / 2 + 4, y + 10 + k * 6, W - 14, y + 10 + k * 6, 'rgba(0,0,0,0.25)'); }
    // 옆면 책꽂이 띠
    const bk = ['#e53935', '#fdd835', '#4fc3f7', '#f06292', '#7cb342'];
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 9); g.clip();
    for (let yy = 92, k = 0; yy < 118; yy += 4, k++) { g.fillStyle = bk[k % 5]; g.fillRect(0, yy, 3, 3); g.fillRect(W - 3, yy, 3, 3); }
    g.restore();
  },
};
T.bloodbus = {
  name: '헌혈버스', W: 60, size: 1.08, fixed: ['#f4f6f8'], draw: (g, W, c) => {
    bus(g, W, c);
    g.save(); rr(g, 0, 2, W, VEH_LEN - 4, 9); g.clip(); g.fillStyle = '#e53935'; g.fillRect(0, 92, W, 6); g.restore();
    // 지붕 위 빨간 물방울과 하트
    const cx = W / 2, y = 58;
    g.beginPath(); g.moveTo(cx, y - 18); g.bezierCurveTo(cx + 16, y + 2, cx + 12, y + 16, cx, y + 16); g.bezierCurveTo(cx - 12, y + 16, cx - 16, y + 2, cx, y - 18); g.closePath();
    g.fillStyle = '#e53935'; g.fill();
    g.save(); g.translate(cx, y + 4); g.scale(0.5, 0.5); g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-14, -2, -8, -14, 0, -6); g.bezierCurveTo(8, -14, 14, -2, 0, 8); g.fillStyle = '#ffffff'; g.fill(); g.restore();
  },
};
T.recycle = {
  name: '재활용수거차', W: 60, draw: (g, W, c) => {
    const H = VEH_LEN;
    wheels(g, W, [H * 0.22, H * 0.8], { tw: 8, tl: 20 });
    paint(g, 1, 3, W - 2, H - 44, 4, c, { shadow: true });
    rr(g, 6, 8, W - 12, 86, 3); g.fillStyle = '#4a4f57'; g.fill();
    // 담긴 것들: 병·캔·상자
    for (const [x, y, w, h, col] of [[8, 46, 20, 18, '#c8945a'], [30, 52, 22, 20, '#b98455'], [10, 72, 16, 16, '#d2a46c']]) { rr(g, x, y, w, h, 2); g.fillStyle = col; g.fill(); line(g, x + 2, y + h / 2, x + w - 2, y + h / 2, 'rgba(0,0,0,0.25)'); }
    for (const [x, y, col] of [[14, 14, '#4fc3f7'], [26, 18, '#2e7d32'], [40, 14, '#4fc3f7'], [34, 30, '#9fd7ff'], [46, 34, '#2e7d32']]) { rr(g, x - 4, y - 7, 8, 14, 3); g.fillStyle = col; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; }
    for (const [x, y] of [[16, 34], [44, 76], [36, 84]]) { circle(g, x, y, 4.5); g.fillStyle = '#c9ced6'; g.fill(); circle(g, x, y, 2); g.fillStyle = '#8f969f'; g.fill(); }
    // 반쯤 덮은 덮개
    paint(g, 4, 6, W - 8, 30, 3, shade(c, -0.08));
    for (let y = 10; y < 34; y += 5) line(g, 6, y, W - 6, y, 'rgba(0,0,0,0.15)');
    // 짐칸 철망 테두리
    rr(g, 5, 7, W - 10, 88, 3); g.lineWidth = 3; g.strokeStyle = c; g.stroke();
    text(g, '♻', W / 2, 22, 14, '#ffffff');
    cab(g, W, c, { len: 38, y: H - 42 });
  },
};
T.kickboard = {
  name: '전동킥보드', W: 32, size: 0.56, draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, W / 2 - 4, 6, 8, 20); tire(g, W / 2 - 4, H - 28, 8, 22);
    paint(g, W / 2 - 8, 18, 16, 96, 6, c, { shadow: true });
    rr(g, W / 2 - 6, 30, 12, 70, 4); g.fillStyle = '#2b2b2b'; g.fill();                 // 발판
    rr(g, W / 2 - 2, 98, 4, 22, 2); g.fillStyle = '#555'; g.fill();
    rr(g, 0, 114, W, 4, 2); g.fillStyle = '#333'; g.fill();                               // 핸들
    // 서서 타는 사람
    g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 4; g.shadowOffsetY = 3;
    rr(g, W / 2 - 12, 58, 24, 22, 10); g.fillStyle = '#5a6070'; g.fill(); g.restore();      // 어깨
    helmet(g, W / 2, 72, 8, '#ffffff');
  },
};
T.tricycle = {
  name: '세발자전거', W: 46, size: 0.52, draw: (g, W, c) => {
    const H = VEH_LEN;
    tire(g, -1, 16, 9, 24); tire(g, W - 8, 16, 9, 24);                                    // 뒷바퀴 두 개
    tire(g, W / 2 - 5, H - 38, 10, 32);                                                   // 큰 앞바퀴
    rr(g, 2, 26, W - 4, 6, 3); g.fillStyle = shade(c, -0.2); g.fill();                    // 뒤 축
    paint(g, W / 2 - 7, 20, 14, 92, 6, c, { shadow: true });
    paint(g, 6, 6, W - 12, 18, 4, '#ffffff');                                              // 뒤 바구니
    for (let x = 9; x < W - 8; x += 4) line(g, x, 8, x, 22, 'rgba(0,0,0,0.2)');
    seatTop(g, W / 2 - 8, 40, 16, 18, '#2b2b2b');
    rr(g, 4, 98, W - 8, 5, 2); g.fillStyle = '#444'; g.fill();                            // 핸들
    for (const x of [4, W - 4]) spray(g, [[x, 101, 3]], ['#ff8ab8', '#ffd23f'][x > W / 2 ? 1 : 0]);
    helmet(g, W / 2, 64, 9, shade(c, 0.35));
  },
};


// ── 2026-12 추가: 고급 슈퍼카 (특정 회사 디자인·로고 없이 분위기만) ──────────
T.wedge = {
  name: '쐐기 슈퍼카', W: 70, size: 0.98, draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 50, ws: 24, roof: 14, rear: 30, r: 9, rf: 12, rt: 7, tw: 12, tl: 30, metal: true, rim: true,
      noGrille: true, bpillar: false, antenna: false, gi: 9, ri: 16, lamp: { w: 16, h: 3, inset: 5, color: '#e8f4ff' } });
    // 보닛의 각진 공기 구멍
    g.fillStyle = 'rgba(0,0,0,0.55)';
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + s * 6, 104); g.lineTo(W / 2 + s * 20, 100); g.lineTo(W / 2 + s * 18, 112); g.lineTo(W / 2 + s * 8, 114); g.closePath(); g.fill(); }
    // 옆구리 큰 흡입구 (Y자)
    for (const s of [0, 1]) {
      const x = s ? W - 3 : 3, d = s ? -1 : 1;
      g.beginPath(); g.moveTo(x, 30); g.lineTo(x + d * 10, 40); g.lineTo(x + d * 4, 58); g.lineTo(x, 58); g.closePath(); g.fillStyle = '#111'; g.fill();
    }
    // 엔진 덮개 육각 무늬
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const cx = W / 2 - 12 + i * 12, cy = 16 + j * 10 + (i % 2) * 5;
      g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(cx + Math.cos(k * Math.PI / 3) * 5, cy + Math.sin(k * Math.PI / 3) * 5); g.closePath(); g.stroke();
    }
    // 육각형 뒤 램프 + 뒷날개
    for (const x of [7, W - 19]) { g.beginPath(); g.moveTo(x, 5); g.lineTo(x + 12, 5); g.lineTo(x + 9, 9); g.lineTo(x + 3, 9); g.closePath(); g.fillStyle = '#ff2a2a'; g.fill(); }
    rr(g, 2, 2, W - 4, 4, 2); g.fillStyle = shade(c, -0.5); g.fill();
    void p;
  },
};
T.midship = {
  name: '미드십 슈퍼카', W: 66, size: 0.95, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 40, ws: 18, roof: 18, rear: 34, r: 18, rf: 26, rt: 16, tw: 11, tl: 28, metal: true, rim: true,
      bpillar: false, antenna: false, gi: 8, ri: 15, lamp: { w: 13, h: 5, inset: 5 } });
    // 엔진이 보이는 뒤 유리 (가로 줄)
    rr(g, 14, 12, W - 28, 28, 6); g.fillStyle = '#16181c'; g.fill();
    for (let y = 16; y < 38; y += 4) line(g, 16, y, W - 16, y, 'rgba(255,255,255,0.18)', 1.2);
    // 둥근 쌍둥이 뒤 램프
    for (const x of [9, 17, W - 17, W - 9]) { circle(g, x, 7, 3.2); g.fillStyle = '#ff2a2a'; g.fill(); circle(g, x, 7, 1.4); g.fillStyle = '#ffb3b3'; g.fill(); }
    // 옆구리 둥근 공기 구멍
    for (const s of [0, 1]) { g.beginPath(); g.ellipse(s ? W - 3 : 3, 48, 4, 11, 0, 0, Math.PI * 2); g.fillStyle = '#111'; g.fill(); }
    // 보닛 가운데 굵은 줄 두 개
    for (const dx of [-5, 3]) { rr(g, W / 2 + dx, 96, 2.5, 34, 1); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); }
  },
};
T.grandtourer = {
  name: '그랜드 투어러', W: 64, size: 1.0, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 54, ws: 18, roof: 28, rear: 16, r: 20, rf: 24, rt: 18, tw: 10, tl: 26, metal: true, rim: true,
      noGrille: true, bpillar: false, gi: 7, ri: 14, lamp: { w: 12, h: 5, inset: 6 } });
    // 크고 우아한 앞 그릴
    g.beginPath(); g.moveTo(W / 2 - 14, 129); g.quadraticCurveTo(W / 2, 125, W / 2 + 14, 129); g.lineTo(W / 2 + 11, 135); g.quadraticCurveTo(W / 2, 137, W / 2 - 11, 135); g.closePath();
    g.fillStyle = '#15171b'; g.fill();
    for (let x = W / 2 - 11; x < W / 2 + 12; x += 3) line(g, x, 128, x, 135, 'rgba(200,205,215,0.5)', 0.8);
    // 보닛 공기 구멍 두 줄
    for (const s of [-1, 1]) rr(g, W / 2 + s * 10 - 3, 92, 6, 18, 3), g.fillStyle = 'rgba(0,0,0,0.45)', g.fill();
    // 앞바퀴 뒤 은색 장식
    for (const x of [1, W - 5]) for (let k = 0; k < 3; k++) { rr(g, x, 84 + k * 4, 4, 2, 1); g.fillStyle = '#d8dde3'; g.fill(); }
    // 가는 뒤 램프 띠
    rr(g, 6, 4, W - 12, 3, 1.5); g.fillStyle = '#ff3b30'; g.fill();
  },
};
T.gullwing = {
  name: '갈매기문 스포츠카', W: 58, size: 0.94, draw: (g, W, c) => {
    const p = passenger(g, W, c, { hood: 44, ws: 18, roof: 30, rear: 20, r: 18, rf: 22, tw: 10, tl: 26, metal: true, rim: true,
      bpillar: false, antenna: false, ri: 14 });
    // 하늘로 열린 문 (위에서 보면 지붕 양옆으로 펼친 날개)
    for (const s of [0, 1]) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 5; g.shadowOffsetY = 3;
      g.beginPath();
      if (!s) { g.moveTo(14, p.yRoof); g.lineTo(-9, p.yRoof + 4); g.lineTo(-9, p.yWs + 2); g.lineTo(14, p.yWs); }
      else { g.moveTo(W - 14, p.yRoof); g.lineTo(W + 9, p.yRoof + 4); g.lineTo(W + 9, p.yWs + 2); g.lineTo(W - 14, p.yWs); }
      g.closePath(); g.fillStyle = shade(c, 0.08); g.fill(); g.restore();
      glass(g, () => { g.beginPath(); const x0 = s ? W - 10 : 10, x1 = s ? W + 6 : -6; g.moveTo(x0, p.yRoof + 3); g.lineTo(x1, p.yRoof + 6); g.lineTo(x1, p.yWs - 1); g.lineTo(x0, p.yWs - 2); g.closePath(); }, s ? W - 10 : -6, p.yRoof, 16, p.yWs - p.yRoof);
    }
  },
};
T.spider = {
  name: '스파이더 슈퍼카', W: 62, size: 0.92, draw: (g, W, c, o) => {
    passenger(g, W, c, { hood: 46, ws: 8, roof: 28, rear: 0, open: true, rearSeat: false, r: 18, rf: 24, tw: 11, tl: 28, metal: true, rim: true, seat: o.seat ?? '#1d1d1f' });
    // 좌석 뒤로 볼록 솟은 덮개 두 개 + 엔진 덮개 줄
    for (const x of [W * 0.29, W * 0.71]) {
      g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
      g.beginPath(); g.ellipse(x, 40, 8, 14, 0, 0, Math.PI * 2); g.fillStyle = shade(c, 0.12); g.fill(); g.restore();
    }
    for (let y = 14; y < 30; y += 4) line(g, W / 2 - 7, y, W / 2 + 7, y, 'rgba(0,0,0,0.45)', 1.5);
    rr(g, 0, 4, W, 5, 2); g.fillStyle = shade(c, -0.5); g.fill();                       // 뒷날개
  },
};
T.luxsuv = {
  name: '럭셔리 SUV', W: 68, size: 1.02, draw: (g, W, c) => {
    passenger(g, W, c, { hood: 40, ws: 18, roof: 46, rear: 10, r: 14, rf: 16, rt: 12, tw: 11, tl: 27, metal: true, rim: true,
      panorama: true, antenna: false, ri: 13, lamp: { w: 16, h: 3.5, inset: 5, color: '#e8f4ff' } });
    // 각진 보닛 주름
    for (const s of [-1, 1]) line(g, W / 2 + s * 8, 98, W / 2 + s * 14, 130, 'rgba(0,0,0,0.3)', 1.4);
    for (const x of [2, W - 6]) { rr(g, x, 24, 4, 76, 2); g.fillStyle = shade(c, -0.45); g.fill(); }   // 옆 발판 장식
  },
};


const SIZE = { sedan: 0.92, hatch: 0.85, coupe: 0.92, convertible: 0.9, suv: 0.98, jeep: 0.9, pickup: 1.0, van: 1.0, minivan: 0.98,
  wagon: 0.95, limo: 1.12, bubble: 0.72, taxi: 0.92, police: 0.92, ambulance: 1.0, fire: 1.1, ladder: 1.12, bus: 1.12, schoolbus: 1.1,
  minibus: 1.02, truck: 1.06, dump: 1.06, mixer: 1.06, tanker: 1.08, garbage: 1.05, tow: 1.02, crane: 1.12, excavator: 1.04, dozer: 1.0,
  forklift: 0.75, tractor: 0.85, f1: 0.92, kart: 0.62, icecream: 0.98, camper: 1.06, post: 0.95, moto: 0.66, roller: 0.95, beetle: 0.82,
  muscle: 0.95, rally: 0.88, monster: 1.0, buggy: 0.8, golfcart: 0.7, tuktuk: 0.72, scooter: 0.6, carrier: 1.12, logtruck: 1.08,
  container: 1.1, snowplow: 1.06, sweeper: 0.9, tram: 1.12, foodtruck: 1.0, newsvan: 1.0, safari: 0.92, chief: 0.98, policesuv: 0.98 };
for (const [k, v] of Object.entries(SIZE)) if (T[k] && T[k].size == null) T[k].size = v;

// 차종 묶음 (배경 도로 등)
export const GROUPS = {
  city: ['wedge', 'midship', 'grandtourer', 'gullwing', 'spider', 'luxsuv', 'villagebus', 'librarybus', 'bloodbus', 'popup', 'classicmini', 'steeltruck', 'superSUV', 'boxsuv', 'minijeep', 'bigsuv', 'kinderbus', 'coach', 'train', 'sedan', 'hatch', 'suv', 'wagon', 'minivan', 'van', 'taxi', 'bus', 'schoolbus', 'minibus', 'bubble', 'limo', 'pickup', 'jeep', 'beetle', 'tram', 'kei', 'smart', 'ev', 'crossover', 'blackcab', 'doubledecker'],
  work: ['tiller', 'combine', 'riceplanter', 'sprayer', 'recycle', 'safetycar', 'signcar', 'mountainrescue', 'roadservice', 'roadpatrol', 'bigshovel', 'doublearm', 'demolition', 'minicrawler', 'minedump', 'cattle', 'unmarked', 'bigambulance', 'racecontrol', 'disasterjeep', 'mistblower', 'ladybug', 'scrumforce', 'recovery', 'wing', 'roadsafety', 'sprinkler', 'deicer', 'landscaping', 'keitruck', 'concretepump', 'trailerdump', 'lowboy', 'shinkansen', 'police', 'ambulance', 'fire', 'ladder', 'truck', 'dump', 'mixer', 'tanker', 'garbage', 'tow', 'crane', 'excavator', 'dozer', 'forklift', 'tractor', 'roller', 'post', 'container', 'logtruck', 'carrier', 'semi', 'reefer', 'moving', 'milk'],
  fun: ['bungeoppang', 'sweetpotato', 'tteokbokki', 'cottoncandy', 'sailboat', 'yacht', 'fireboat', 'cargoship', 'submarine', 'jetski', 'kickboard', 'tricycle', 'moonrover', 'rocketcar', 'shuttle', 'ufo', 'moonbuggy', 'spacebus', 'rockettruck', 'hovercar', 'fishtruck', 'dinotruck', 'poletrailer', 'icetrailer', 'bluejet', 'airliner', 'doctorheli', 'silhouette', 'lemans', 'sixwheel', 'raceteam', 'mini4wd', 'motorhome', 'kitchentrailer', 'heli', 'jet', 'patrolship', 'locomotive', 'cake', 'donut', 'burger', 'fries', 'aquarium', 'animaltruck', 'fossil', 'snackwagon', 'bottle', 'coupe', 'convertible', 'f1', 'kart', 'icecream', 'camper', 'moto', 'jeep', 'bubble', 'limo', 'pickup', 'muscle', 'rally', 'monster', 'buggy', 'hyper', 'supercar2', 'hotrod', 'vintage', 'roadster'],
};

// 장난감 통 꾸러미 (선물 상자 하나 = 꾸러미 하나)
export const BUNDLES = [
  { id: 'city', name: '씽씽 도시 자동차', types: ['sedan', 'hatch', 'wagon', 'minivan', 'taxi', 'bubble', 'beetle', 'limo', 'suv', 'kei', 'smart', 'ev', 'crossover'] },
  { id: 'rescue', name: '출동! 긴급 자동차', types: ['police', 'policesuv', 'ambulance', 'fire', 'ladder', 'chief', 'tow', 'swat', 'vanpolice', 'policebike', 'interceptor', 'rescue'] },
  { id: 'rescue2', name: '삐뽀삐뽀 긴급 출동대', types: ['fireboat', 'unmarked', 'bigambulance', 'racecontrol', 'disasterjeep', 'mistblower', 'ladybug', 'scrumforce', 'recovery', 'airportfire', 'bucket'] },
  { id: 'build', name: '뚝딱뚝딱 공사장', types: ['excavator', 'dozer', 'dump', 'mixer', 'crane', 'roller', 'forklift', 'logtruck', 'loader', 'backhoe', 'skidsteer'] },
  { id: 'heavy', name: '힘센 중장비', types: ['loader', 'backhoe', 'bigcrane', 'paver', 'skidsteer', 'drill', 'bucket', 'wrecker', 'excavator', 'dozer'] },
  { id: 'giant', name: '우와! 거대 중장비', types: ['bigshovel', 'doublearm', 'demolition', 'minicrawler', 'minedump', 'concretepump', 'lowboy', 'bigcrane', 'cattle'] },
  { id: 'race', name: '부릉부릉 경주 대회', types: ['f1', 'kart', 'coupe', 'rally', 'muscle', 'monster', 'buggy', 'hyper', 'supercar2', 'hotrod'] },
  { id: 'super', name: '번쩍번쩍 슈퍼카', types: ['wedge', 'midship', 'grandtourer', 'gullwing', 'spider', 'luxsuv', 'hyper', 'supercar2', 'coupe', 'muscle', 'interceptor', 'roadster', 'ev', 'convertible'] },
  { id: 'bus', name: '우리 동네 버스', types: ['villagebus', 'librarybus', 'bloodbus', 'kinderbus', 'coach', 'bus', 'schoolbus', 'minibus', 'tram', 'van', 'doubledecker', 'bendybus', 'blackcab', 'minitrain'] },
  { id: 'delivery', name: '영차영차 배달 트럭', types: ['truck', 'container', 'carrier', 'tanker', 'post', 'pickup', 'scooter', 'reefer', 'semi', 'moving', 'bakery', 'gastruck', 'pizza'] },
  { id: 'clean', name: '반짝반짝 깨끗한 마을', types: ['recycle', 'sprayer', 'garbage', 'sweeper', 'snowplow', 'tanker', 'tow', 'post', 'wrecker', 'mower'] },
  { id: 'camp', name: '신나는 캠핑 여행', types: ['camper', 'jeep', 'suv', 'pickup', 'convertible', 'safari', 'buggy', 'surf', 'campervan', 'lowrider', 'coastguard', 'atv'] },
  { id: 'farm', name: '농장 친구들', types: ['tiller', 'combine', 'riceplanter', 'tractor', 'pickup', 'logtruck', 'jeep', 'forklift', 'tuktuk', 'dump', 'mower', 'milk', 'atv', 'crewcab'] },
  { id: 'snack', name: '달콤한 간식차', types: ['bungeoppang', 'sweetpotato', 'cottoncandy', 'icecream', 'foodtruck', 'tuktuk', 'golfcart', 'scooter', 'bubble', 'pizza', 'bakery', 'cargobike'] },
  { id: 'wheels', name: '두 바퀴 세 바퀴', types: ['kickboard', 'tricycle', 'jetski', 'moto', 'scooter', 'tuktuk', 'kart', 'golfcart', 'buggy', 'atv', 'snowmobile', 'cargobike', 'policebike'] },
  { id: 'news', name: '오늘의 뉴스 출동', types: ['newsvan', 'police', 'ambulance', 'van', 'scooter', 'policesuv', 'vanpolice', 'interceptor'] },
  { id: 'big', name: '커다란 자동차', types: ['bus', 'fire', 'ladder', 'crane', 'container', 'carrier', 'monster', 'tram', 'camper', 'bigcrane', 'airportfire', 'doubledecker', 'bendybus', 'semi'] },
  { id: 'classic', name: '옛날옛날 클래식카', types: ['vintage', 'beetle', 'hotrod', 'roadster', 'blackcab', 'bubble', 'minitrain', 'convertible'] },
  { id: 'airport', name: '공항 친구들', types: ['stairtruck', 'tug', 'airportfire', 'bus', 'bendybus', 'tanker', 'minibus', 'forklift'] },
  { id: 'army', name: '씩씩한 군인 아저씨', types: ['armytruck', 'humvee', 'armored', 'jeep', 'swat', 'tanker'] },
  { id: 'winter', name: '하얀 겨울 놀이', types: ['snowmobile', 'snowplow', 'zamboni', 'suv', 'jeep', 'campervan', 'sweeper'] },
  { id: 'electric', name: '반짝 전기차 마을', types: ['ev', 'smart', 'kei', 'tram', 'golfcart', 'bubble', 'scooter', 'crossover'] },
  { id: 'park', name: '공원 나들이', types: ['tricycle', 'kickboard', 'cottoncandy', 'mower', 'golfcart', 'minitrain', 'icecream', 'cargobike', 'atv', 'tuktuk', 'surf'] },
  { id: 'yummy', name: '냠냠 맛있는 트럭', types: ['icetrailer', 'fishtruck', 'cake', 'donut', 'burger', 'fries', 'snackwagon', 'icecream', 'foodtruck', 'pizza', 'bakery', 'bottle'] },
  { id: 'zoo', name: '신기한 운반 트럭', types: ['aquarium', 'animaltruck', 'fossil', 'bottle', 'logtruck', 'carrier', 'container', 'milk', 'fishtruck', 'dinotruck', 'poletrailer', 'icetrailer'] },
  { id: 'special', name: '척척 특수 작업차', types: ['wing', 'roadsafety', 'sprinkler', 'deicer', 'landscaping', 'keitruck', 'concretepump', 'trailerdump', 'lowboy', 'shinkansen', 'sweeper', 'snowplow'] },
  { id: 'travel', name: '떠나자! 여행 탈것', types: ['superSUV', 'boxsuv', 'minijeep', 'bigsuv', 'coach', 'motorhome', 'kitchentrailer', 'campervan', 'camper'] },
  { id: 'sky', name: '하늘·바다·철길', types: ['sailboat', 'yacht', 'submarine', 'heli', 'jet', 'patrolship', 'train', 'locomotive', 'tram', 'minitrain', 'coastguard', 'shinkansen', 'airliner', 'doctorheli'] },
  { id: 'air', name: '슝슝 하늘 비행단', types: ['bluejet', 'fighter', 'airliner', 'doctorheli', 'heli', 'jet'] },
  { id: 'army2', name: '든든한 군용차', types: ['tank', 'combatvehicle', 'armored', 'armytruck', 'humvee', 'recovery', 'fighter'] },
  { id: 'gp', name: '그랑프리 레이싱', types: ['silhouette', 'lemans', 'sixwheel', 'raceteam', 'mini4wd', 'f1', 'kart', 'supercar2', 'rally'] },
  { id: 'road', name: '안전한 도로 지킴이', types: ['safetycar', 'signcar', 'mountainrescue', 'roadservice', 'roadpatrol', 'roadsafety', 'tow', 'racecontrol'] },
  { id: 'sports', name: '추억의 스포츠카', types: ['gullwing', 'spider', 'popup', 'classicmini', 'steeltruck', 'silhouette', 'vintage', 'roadster', 'beetle', 'hotrod', 'muscle'] },
  { id: 'village', name: '우리 농촌 일꾼들', types: ['tiller', 'combine', 'riceplanter', 'sprayer', 'tractor', 'mower', 'milk', 'keitruck', 'cattle', 'logtruck'] },
  { id: 'street', name: '호호 길거리 간식', types: ['bungeoppang', 'sweetpotato', 'tteokbokki', 'cottoncandy', 'icecream', 'snackwagon', 'cargobike', 'tuktuk', 'donut'] },
  { id: 'sea', name: '출항! 바다 친구들', types: ['sailboat', 'yacht', 'fireboat', 'cargoship', 'submarine', 'jetski', 'patrolship', 'coastguard'] },
  { id: 'town', name: '우리 동네 한 바퀴', types: ['villagebus', 'librarybus', 'bloodbus', 'recycle', 'kickboard', 'tricycle', 'garbage', 'post', 'taxi', 'scooter'] },
  { id: 'mix', name: '깜짝 뒤죽박죽 상자', types: 'all' },
  { id: 'gold', name: '✨ 황금 보물 상자', types: 'all', rare: 0.5, special: true },
  ...BUNDLES6,
];

// 고정색 차종의 색 이름: 정확히 같은 색이 없으면 가장 가까운 이름
const MORE_COLORS = [
  ['국방색', '#556b2f'], ['국방색', '#6b7a45'], ['베이지', '#c9b27c'], ['크림색', '#f4f1e1'], ['연노랑', '#fff3a8'],
  ['라임', '#c6e03a'], ['연하늘', '#a8e6ff'], ['연분홍', '#ffb6d5'], ['감색', '#1f3b73'], ['진회색', '#3a4a6b'], ['노란', '#ffc928'],
];
function colorName(hex) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  let best = '', bd = Infinity;
  for (const [n, h] of [...COLORS, ...MORE_COLORS]) {
    const [r2, g2, b2] = rgb(h);
    const d = (r - r2) ** 2 * 0.3 + (g - g2) ** 2 * 0.59 + (b - b2) ** 2 * 0.11;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// 카탈로그: 차종 × 색 (고정색 차종은 지정된 색만)
export const CATALOG = [];
for (const [type, def] of Object.entries(T)) {
  const colors = def.fixed ? def.fixed.map(h => [colorName(h), h]) : COLORS;
  colors.forEach(([cname, hex], i) => {
    const opts = {};
    if (type === 'coupe' || type === 'f1') { opts.stripe = STRIPES[i % STRIPES.length]; if (opts.stripe === hex) opts.stripe = '#ffffff'; }
    if (type === 'f1' || type === 'rally' || type === 'supercar2' || type === 'silhouette' || type === 'lemans') opts.num = (i * 7) % 99 + 1;
    if (type === 'supercar2' || type === 'hyper') { opts.stripe = STRIPES[i % STRIPES.length]; if (opts.stripe === hex) opts.stripe = '#111111'; }
    if (type === 'crewcab') opts.cargo = i % 2 === 1;
    if (type === 'muscle') opts.stripe = ['#ffffff', '#111111'][i % 2];
    if (type === 'scooter') opts.box = i % 2 === 0;
    if (type === 'pickup') opts.cargo = i % 2 === 0;
    if (type === 'convertible') opts.seat = ['#c9a77c', '#3b3b3b', '#e8e2d6', '#8b2b2b'][i % 4];
    if (type === 'truck') opts.label = ['택배', '이사', '우유', '과일', '꽃배달'][i % 5];
    const name = def.fixed && def.fixed.length === 1 ? def.name : `${cname} ${def.name}`.trim();
    CATALOG.push({ id: `${type}:${i}`, type, color: hex, opts, name, rare: false });
  });
  // 희귀 황금 버전
  if (!['police', 'ambulance', 'fire', 'garbage', 'post', 'policesuv', 'chief', 'vanpolice', 'policebike', 'swat', 'armored', 'armytruck', 'humvee', 'recovery', 'unmarked', 'tank', 'combatvehicle', 'fighter'].includes(type)) {
    CATALOG.push({ id: `${type}:gold`, type, color: GOLD[1], opts: { stripe: '#ffffff', num: 1, cargo: true }, name: `황금 ${def.name}`, rare: true, metal: true });
  }
}
/** 경광등 위치 (차 중심 기준 y) */
export const SIREN_Y = { interceptor: -12, swat: 34, airportfire: -52, rescue: 33, bucket: 33, wrecker: 29, vanpolice: 25, police: -8, ambulance: 27, fire: 35, garbage: 30, tow: 28, chief: -26, policesuv: -26, snowplow: 15, sweeper: -8 };
export function vehicleType(id) { return vehicleInfo(id).type; }
export function vehicleWidth(id) { return T[vehicleInfo(id).type].W; }
/** 차종별 실제 크기 느낌 (경차는 작게, 버스는 크게) */
export function vehicleSize(id) { return T[vehicleInfo(id).type].size ?? 1; }
export const TYPE_COUNT = Object.keys(T).length;
/** 도감용: 차종 목록 [{ type, name, size, fixed }] */
export const TYPES = Object.entries(T).map(([type, d]) => ({ type, name: d.name, size: d.size ?? 1, fixed: !!d.fixed }));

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

/**
 * 장난감 통 채우기용: 꾸러미 차종을 골고루 (모든 차종이 한 번씩 나온 뒤에 반복)
 * + 약 4분의 1은 다른 꾸러미에서 온 '손님 차' (서로 다른 차종)
 */
export function boxVehicles(n, group, rare = 0.05) {
  const bundle = BUNDLES.find(b => b.id === group);
  if (!bundle || bundle.types === 'all') return randomVehicles(n, group, rare);
  if (bundle.rare) rare = bundle.rare;
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const own = [...new Set(bundle.types.filter(t => T[t]))];
  // 비슷한 차: 이 꾸러미 차들과 다른 꾸러미에서 자주 함께 묶이는 차종
  const score = {};
  for (const b of BUNDLES) {
    if (b === bundle || b.types === 'all') continue;
    const ov = b.types.filter(t => own.includes(t)).length;
    if (!ov) continue;
    for (const t of b.types) if (T[t] && !own.includes(t)) score[t] = (score[t] || 0) + ov / b.types.length;
  }
  const related = Object.keys(score).sort((a, b) => score[b] - score[a] + (Math.random() - 0.5) * 0.15)
    .slice(0, Math.max(0, POOL_RELATED - own.length));
  const used = new Set([...own, ...related]);
  const guests = shuffle(Object.keys(T).filter(t => !used.has(t))).slice(0, Math.max(POOL_GUEST, POOL_MIN - used.size));
  // 순서: 고유 차종·비슷한 차·손님 차를 비율대로 섞고, 모두 한 번씩 나온 뒤에야 반복
  const lists = [shuffle(own.slice()), shuffle(related), guests];
  const total = lists.reduce((a, l) => a + l.length, 0);
  const seq = [], idx = [0, 0, 0];
  for (let k = 0; k < total; k++) {
    let best = 0, bv = -1;
    lists.forEach((l, i) => { if (idx[i] < l.length) { const v = (l.length - idx[i]) / l.length; if (v > bv) { bv = v; best = i; } } });
    seq.push(lists[best][idx[best]++]);
  }
  while (seq.length < n) seq.push(...shuffle(own.slice()));
  return seq.slice(0, n).map(t => {
    const vs = BY_TYPE[t];
    if (Math.random() < rare && vs.gold) return vs.gold.id;
    return vs.list[Math.floor(Math.random() * vs.list.length)].id;
  });
}
const POOL_RELATED = 24, POOL_GUEST = 6, POOL_MIN = 32;   // 선물 하나에 최소 32종
const BY_TYPE = {};
for (const v of CATALOG) {
  const e = BY_TYPE[v.type] ??= { list: [], gold: null };
  if (v.rare) e.gold = v; else e.list.push(v);
}

export function randomVehicle(group = 'all') { return randomVehicles(1, group, 0.03)[0]; }

/** STYLE 2 마무리: 줄무늬·글씨까지 포함해 차 전체를 둥근 덩어리처럼 한 번 더 음영 */
function finish2(g, W) {
  if (STYLE !== 2) return;
  const H = VEH_LEN;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  const xg = g.createLinearGradient(-2, 0, W + 2, 0);
  xg.addColorStop(0, 'rgba(0,0,0,0.5)'); xg.addColorStop(0.07, 'rgba(0,0,0,0.16)'); xg.addColorStop(0.13, 'rgba(0,0,0,0)');
  xg.addColorStop(0.8, 'rgba(0,0,0,0)'); xg.addColorStop(0.9, 'rgba(0,0,0,0.18)'); xg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = xg; g.fillRect(-M, -M, W + M * 2, H + M * 2);
  const yg = g.createLinearGradient(0, 0, 0, H);
  yg.addColorStop(0, 'rgba(0,0,0,0.22)'); yg.addColorStop(0.06, 'rgba(0,0,0,0)'); yg.addColorStop(0.94, 'rgba(0,0,0,0)'); yg.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = yg; g.fillRect(-M, -M, W + M * 2, H + M * 2);
  // 왼쪽 어깨를 따라 흐르는 밝은 반사 (줄무늬 위에도)
  const hx = W * 0.16;
  const hg = g.createLinearGradient(hx - 3, 0, hx + 3, 0);
  hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.5, 'rgba(255,255,255,0.22)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hg; g.fillRect(hx - 3, 8, 6, H - 16);
  g.restore();
}

// ── 굽기 ───────────────────────────────────────────────────
/** 견본용: 캐시 없이 그림체를 골라 캔버스로 그리기 */
export function drawVehicleCanvas(id, style = 1, res = RESV) {
  const prev = STYLE; STYLE = style;
  try {
    const v = vehicleInfo(id), def = T[v.type], W = def.W;
    const c = document.createElement('canvas');
    c.width = Math.ceil((W + M * 2) * res); c.height = Math.ceil((VEH_LEN + M * 2) * res);
    const g = c.getContext('2d'); g.scale(res, res); g.translate(M, M); g.lineJoin = 'round';
    def.draw(g, W, v.color, v.opts || {});
    finish2(g, W);
    return c;
  } finally { STYLE = prev; }
}
/**
 * 황금 차: 노란·주황 차와 한눈에 구분되도록
 * 1) 유리·줄무늬까지 차 전체를 금빛으로 물들이고  2) 금속처럼 밝고 어두운 띠를 여러 줄
 * 3) 반짝이 별  4) 차 둘레에 금빛 후광
 */
function goldify(cv, g, W) {
  const w = cv.width, h = cv.height;
  const orig = document.createElement('canvas'); orig.width = w; orig.height = h;
  orig.getContext('2d').drawImage(cv, 0, 0);
  // 1) 금빛으로 물들이기 (차 모양 안에서만)
  const tint = document.createElement('canvas'); tint.width = w; tint.height = h;
  const t = tint.getContext('2d');
  t.drawImage(orig, 0, 0);
  t.globalCompositeOperation = 'color'; t.fillStyle = '#e8b21c'; t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = 'destination-in'; t.drawImage(orig, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 0.7; g.drawImage(tint, 0, 0); g.globalAlpha = 1;
  // 2) 금속 광택 띠
  g.globalCompositeOperation = 'source-atop';
  const sh = g.createLinearGradient(0, 0, w, h);
  for (let i = 0; i <= 8; i++) sh.addColorStop(i / 8, i % 2 ? 'rgba(255,250,205,0.55)' : 'rgba(150,95,0,0.32)');
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
  // 3) 반짝이 별
  g.globalCompositeOperation = 'source-over';
  const star = (x, y, r) => {
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, rr = k % 2 ? r * 0.28 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    g.shadowColor = 'rgba(255,240,150,1)'; g.shadowBlur = r * 1.2;
    g.fillStyle = '#ffffff'; g.fill();
  };
  const k = w / (W + M * 2);
  star(w * 0.3, h * 0.3, 7 * k); star(w * 0.68, h * 0.55, 5 * k); star(w * 0.36, h * 0.76, 4 * k);
  // 4) 금빛 후광 (차 뒤에)
  g.shadowColor = 'rgba(255,200,40,0.95)'; g.shadowBlur = 9 * k;
  g.globalCompositeOperation = 'destination-over';
  g.drawImage(orig, 0, 0); g.drawImage(orig, 0, 0);
  g.restore();
}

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
  finish2(g, W);
  if (v.rare) goldify(c, g, W);
  t = new Texture({ source: new CanvasSource({ resource: c, resolution: RESV }) });
  t._vehW = W;
  TEXCACHE.set(id, t);
  return t;
}

// ── 입체(층 쌓기)용 층 그림 ─────────────────────────────
// 위에서 본 그림에서 몸체·유리 영역을 찾아 '옆면 / 몸체 윗면 / 실내 옆면 / 지붕' 네 장으로 나눈다.
// 화면에서는 옆면을 여러 장 겹쳐 올려 높이를 만들고, 맨 위에 윗면을 얹는다.
const LOW = new Set(['wedge', 'midship', 'grandtourer', 'gullwing', 'spider', 'f1', 'kart', 'hyper', 'supercar2', 'silhouette', 'lemans', 'sixwheel', 'roadster', 'coupe', 'convertible', 'popup', 'mini4wd', 'hotrod']);
const TINY = new Set(['kickboard', 'tricycle', 'moto', 'scooter', 'policebike', 'cargobike', 'atv', 'mower', 'golfcart', 'sweetpotato', 'cottoncandy', 'jetski', 'snowmobile', 'tuktuk', 'kart']);
const FLAT = new Set(['sailboat', 'yacht', 'fireboat', 'cargoship', 'patrolship', 'coastguard', 'submarine', 'heli', 'doctorheli', 'jet', 'airliner', 'fighter', 'bluejet', 'ufo', 'shuttle']);
const TALL_RE = /버스|트럭|탑차|소방|구급|트레일러|운반|레미콘|캠핑|크레인|청소|이삿짐|살수|탱크|수거|도서관|헌혈|밴|우체국|택배|냉동|사다리|굴절|모터홈|트랙터|콤바인|덤프|기차|전철|트램|열차/;
const LAYERS = new Map();
/** 차종·모양으로 높이 정하기 (VEH_LEN 단위) */
function heightsOf(id, cabShare, classic = false) {
  const t = vehicleInfo(id).type, def = T[t];
  if (classic) {                                                   // 예전 네모 차 높이
    const size = def.size ?? SIZE[t] ?? 1, tall = size >= 1.05 || TALL_RE.test(def.name);
    let hb, hc;
    if (FLAT.has(t)) { hb = 4; hc = cabShare > 0.05 ? 6 : 0; }
    else if (TINY.has(t)) { hb = 3; hc = 7; }
    else if (LOW.has(t)) { hb = 5; hc = 7; }
    else if (tall) { if (cabShare > 0.55) { hb = 9; hc = 17; } else { hb = 19; hc = 7; } }
    else { hb = 6; hc = 10; }
    if (cabShare < 0.03) { hb += hc * 0.5; hc = 0; }
    return [hb * 1.35, hc * 1.35];
  }
  const size = def.size ?? SIZE[t] ?? 1;
  const tall = size >= 1.05 || TALL_RE.test(def.name);
  let hb, hc;
  if (FLAT.has(t)) { hb = 4; hc = cabShare > 0.05 ? 6 : 0; }
  else if (TINY.has(t)) { hb = 3; hc = 7; }
  else if (LOW.has(t)) { hb = 6.5; hc = 6; }
  else if (tall) { if (cabShare > 0.55) { hb = 11; hc = 15; } else { hb = 19; hc = 7; } }
  else { hb = 8.5; hc = 8.5; }                                 // 동그란 바퀴가 잘 보이도록 몸체를 조금 높게
  if (cabShare < 0.03) { hb += hc * 0.5; hc = 0; }            // 유리 없는 차(중장비 등)는 몸체만
  return [hb * 1.35, hc * 1.35];                               // 화면에서 잘 보이도록 조금 과장
}
/** 입체 층 그림 (바로 만듦) */
export function vehicleLayers(id) {
  const key = carModel() + ':' + id;
  let L = LAYERS.get(key);
  if (L) return L;
  const src = vehicleTexture(id).source.resource;
  if (carModel() === 'classic') {
    const an = Classic.analyze(src);
    const [hb, hc] = heightsOf(id, an.cabShare, true);
    L = Classic.makeLayers(an, RESV, hb, hc);
  } else {
    const an = analyze(src);
    const [hb, hc] = heightsOf(id, an.cabShare);
    L = makeLayers(an, RESV, hb, hc);
  }
  LAYERS.set(key, L);
  return L;
}
/** 입체 층 그림 (조금씩 나눠 만들고 다 되면 cb) */
export function requestVehicleLayers(id, cb) {
  const L = LAYERS.get(carModel() + ':' + id);
  if (L) { cb(L); return; }
  schedule(() => cb(vehicleLayers(id)));
}

/** 엔진 소리 종류 */
const ENGINE_KIND = {
  ev: ['sailboat', 'kickboard', 'tricycle', 'cottoncandy', 'sweetpotato', 'moonrover', 'moonbuggy', 'spacebus', 'hovercar', 'ev', 'smart', 'tram', 'train', 'golfcart', 'steeltruck', 'bubble', 'zamboni', 'tug', 'mini4wd', 'minitrain', 'shinkansen'],
  sport: ['wedge', 'midship', 'grandtourer', 'gullwing', 'spider', 'coupe', 'convertible', 'f1', 'kart', 'muscle', 'rally', 'hyper', 'supercar2', 'hotrod', 'roadster', 'interceptor', 'silhouette', 'lemans', 'sixwheel', 'popup', 'superSUV', 'safetycar', 'buggy'],
  moto: ['tiller', 'riceplanter', 'jetski', 'moto', 'scooter', 'policebike', 'atv', 'snowmobile', 'tuktuk', 'cargobike', 'mower'],
  jet: ['jet', 'airliner', 'fighter', 'bluejet', 'shuttle', 'ufo', 'rocketcar'],
  heli: ['heli', 'doctorheli'],
};
const KIND_OF = {};
for (const [k, list] of Object.entries(ENGINE_KIND)) for (const t of list) KIND_OF[t] = k;
export function engineKind(id) {
  const type = vehicleInfo(id).type;
  if (KIND_OF[type]) return KIND_OF[type];
  return (T[type].size ?? SIZE[type] ?? 1) >= 1.04 || T[type].W >= 64 ? 'big' : 'car';
}

const SIREN_TYPES = new Set(['police', 'ambulance', 'fire', 'ladder', 'chief', 'policesuv', 'interceptor', 'swat', 'vanpolice', 'policebike', 'airportfire', 'rescue', 'bigambulance', 'mistblower', 'ladybug', 'scrumforce', 'unmarked', 'disasterjeep', 'mountainrescue', 'doctorheli']);
/** 눌렀을 때 소리: siren · big · small · car */
export function hornKind(id) {
  const type = vehicleInfo(id).type;
  if (SIREN_TYPES.has(type)) return 'siren';
  const k = engineKind(id);
  if (k === 'big') return 'big';
  if (k === 'moto' || k === 'ev' || (T[type].size ?? 1) < 0.86) return 'small';
  return 'car';
}

/** 쉬는 틈에 한 대씩 미리 구워 두기 (선물 상자를 열 때 한꺼번에 굽느라 끊기지 않게) */
const bakeQueue = [];
let baking = false;
export function prebake(ids) {
  for (const id of ids) if (!TEXCACHE.has(id) && !bakeQueue.includes(id)) bakeQueue.push(id);
  if (baking) return;
  baking = true;
  const step = (dl) => {
    let n = 0;
    while (bakeQueue.length && (dl ? dl.timeRemaining() > 4 : n < 2)) { vehicleTexture(bakeQueue.shift()); n++; }
    if (bakeQueue.length) schedule(); else baking = false;
  };
  const schedule = () => (window.requestIdleCallback ? requestIdleCallback(step, { timeout: 120 }) : setTimeout(() => step(null), 16));
  schedule();
}
