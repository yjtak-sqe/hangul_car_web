// 예전(v1.69) 네모난 입체 모양 — 설정에서 '예전 네모 차'를 고르면 이 층 그림을 쓴다
// 입체(층 쌓기) 공통 모듈
// 위에서 본 그림 한 장 → 옆면(아래·위) / 창문 띠 / 지붕 층 그림을 만들고,
// 화면에서는 옆면 그림을 화면 위쪽으로 조금씩 겹쳐 올려 높이를 만든다.
import { Container, Sprite, Texture, CanvasSource } from 'pixi.js';

/** 위에서 본 그림 분석: 몸체·유리·바퀴·실내 줄 */
export function analyze(src, findTires = true) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const N = w * h;
  const body = new Uint8Array(N), glass = new Uint8Array(N), tire = new Uint8Array(N);
  let bx0 = w, bx1 = 0;
  for (let p = 0; p < N; p++) {
    const k = p * 4, r = d[k], g = d[k + 1], b = d[k + 2], a = d[k + 3];
    if (a <= 200) continue;
    body[p] = 1;
    const x = p % w;
    if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
    if (r < 90 && g < 110 && b < 140 && b >= r + 4) glass[p] = 1;
  }
  const bw = Math.max(1, bx1 - bx0);
  // 바퀴: 차 바깥쪽 22% 안의 아주 어두운 무채색
  for (let p = 0; findTires && p < N; p++) {
    if (!body[p] || glass[p]) continue;
    const x = p % w, k = p * 4, r = d[k], g = d[k + 1], b = d[k + 2];
    const edge = Math.min(x - bx0, bx1 - x) / bw;
    if (edge < 0.22 && r + g + b < 150 && Math.abs(r - b) < 22) tire[p] = 1;
  }
  // 유리가 양옆으로 넓게 걸친 줄 = 실내 줄
  const cab = new Uint8Array(N);
  let cabRows = 0, rows = 0, c0 = -1, c1 = -1;
  for (let y = 0; y < h; y++) {
    let g0 = -1, g1 = -1, any = false;
    for (let x = 0; x < w; x++) { const q = y * w + x; if (body[q]) any = true; if (glass[q]) { if (g0 < 0) g0 = x; g1 = x; } }
    if (any) rows++;
    if (g0 >= 0 && g1 - g0 > bw * 0.45) {
      cabRows++; if (c0 < 0) c0 = y; c1 = y;
      for (let x = g0; x <= g1; x++) if (body[y * w + x]) cab[y * w + x] = 1;
    }
  }
  // 줄마다 왼쪽·오른쪽 '페인트 색' (테두리 선을 피해 살짝 안쪽에서)
  const inset = Math.max(3, Math.round(w * 0.05));
  const rowL = new Int32Array(h).fill(-1), rowR = new Int32Array(h).fill(-1);
  for (let y = 0; y < h; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < w; x++) if (body[y * w + x] && !tire[y * w + x]) { if (l < 0) l = x; r = x; }
    if (l < 0) continue;
    const pick = x0 => {
      for (let x = x0; x >= l && x <= r; x += (x0 < (l + r) / 2 ? 1 : -1)) {
        const q = y * w + x;
        if (body[q] && !glass[q] && !tire[q]) return q;
        if (Math.abs(x - x0) > inset * 3) break;
      }
      return y * w + Math.round((l + r) / 2);
    };
    rowL[y] = pick(Math.min(r, l + inset)); rowR[y] = pick(Math.max(l, r - inset));
  }
  return { w, h, d, body, glass, tire, cab, cabShare: cabRows / Math.max(1, rows), c0, c1, rowL, rowR, bx0, bx1 };
}

function toTexture(img, w, h, res, half) {
  const full = document.createElement('canvas'); full.width = w; full.height = h;
  full.getContext('2d').putImageData(img, 0, 0);
  if (!half) return new Texture({ source: new CanvasSource({ resource: full, resolution: res }) });
  const c = document.createElement('canvas'); c.width = Math.ceil(w / 2); c.height = Math.ceil(h / 2);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, c.width, c.height);
  return new Texture({ source: new CanvasSource({ resource: c, resolution: res / 2 }) });
}

/**
 * 층 그림 만들기. hb = 몸체 높이, hc = 창문 띠 높이 (그림 단위)
 * 돌려주는 것: { low, mid, win, roof, hb, hc }  (low·mid·win 은 절반 해상도)
 */
export function makeLayers(an, res, hb, hc) {
  const { w, h, d, body, glass, tire, cab, c0, c1, rowL, rowR, bx0, bx1 } = an;
  const N = w * h, cx = (bx0 + bx1) / 2;
  const sideColor = (p, out, k, dim = 1) => {
    const y = (p / w) | 0, x = p % w;
    const q = (x < cx ? rowL[y] : rowR[y]);
    const s = (q >= 0 ? q : p) * 4;
    out[k] = d[s] * dim; out[k + 1] = d[s + 1] * dim; out[k + 2] = d[s + 2] * dim; out[k + 3] = 255;
  };
  // 문틈 줄 (실내 줄 기준)
  const seam = new Uint8Array(h);
  if (c0 >= 0 && c1 - c0 > h * 0.12) {
    const L = c1 - c0;
    const marks = L > h * 0.55 ? [] : [c0 + L * 0.06, c0 + L * 0.5, c1 - L * 0.02];
    for (const m of marks) for (let y = Math.round(m) - 1; y <= Math.round(m) + 1; y++) if (y >= 0 && y < h) seam[y] = 1;
  }
  const low = new ImageData(w, h), mid = new ImageData(w, h);
  for (let p = 0; p < N; p++) {
    if (!body[p]) continue;
    const k = p * 4, y = (p / w) | 0;
    if (tire[p]) {
      // 바퀴: 아래층에만, 가운데는 은색 휠
      low.data[k] = 28; low.data[k + 1] = 28; low.data[k + 2] = 32; low.data[k + 3] = 255;
      continue;
    }
    sideColor(p, low.data, k, 0.82);
    sideColor(p, mid.data, k, seam[y] ? 0.55 : 1);
  }
  // 바퀴 가운데 휠(은색 점): 바퀴 덩어리의 세로 가운데 줄
  for (let x = 0; x < w; x++) {
    let y0 = -1;
    for (let y = 0; y <= h; y++) {
      const on = y < h && tire[y * w + x];
      if (on && y0 < 0) y0 = y;
      if (!on && y0 >= 0) {
        const len = y - y0;
        if (len > 6) for (let yy = Math.round(y0 + len * 0.35); yy < y0 + len * 0.65; yy++) { const k = (yy * w + x) * 4; low.data[k] = 150; low.data[k + 1] = 155; low.data[k + 2] = 165; }
        y0 = -1;
      }
    }
  }
  let win = null, roof = null;
  if (hc > 0) {
    const wi = new ImageData(w, h), ro = new ImageData(w, h);
    const L = c1 - c0;
    const pillarEvery = L > h * 0.55 ? Math.max(14, Math.round(w * 0.22)) : 0;     // 버스처럼 긴 실내는 창문 여러 칸
    for (let p = 0; p < N; p++) {
      if (!cab[p]) continue;
      const k = p * 4, y = (p / w) | 0;
      ro.data[k] = d[k]; ro.data[k + 1] = d[k + 1]; ro.data[k + 2] = d[k + 2]; ro.data[k + 3] = 255;
      const t = (y - c0) / Math.max(1, L);
      const pillar = y - c0 < 3 || c1 - y < 4 || (!pillarEvery && L > 24 && Math.abs(t - 0.5) < 2.2 / L) || (pillarEvery && (y - c0) % pillarEvery < 3);
      if (pillar) sideColor(p, wi.data, k, 0.9);
      else {
        const shine = ((y - c0) % 18) < 3 ? 40 : 0;                      // 유리 반사 줄
        wi.data[k] = 40 + shine; wi.data[k + 1] = 58 + shine; wi.data[k + 2] = 86 + shine; wi.data[k + 3] = 255;
      }
    }
    win = toTexture(wi, w, h, res, true);
    roof = toTexture(ro, w, h, res, false);
  }
  return { low: toTexture(low, w, h, res, true), mid: toTexture(mid, w, h, res, true), win, roof, hb, hc, classic: true, res: 1 };
}

// ── 나눠서 만들기 (선물 열 때 한꺼번에 만들어 멈칫하지 않게) ──
const queue = [];
let running = false;
export function schedule(job) {
  queue.push(job);
  if (running) return;
  running = true;
  const run = () => {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < 7) { try { queue.shift()(); } catch (e) { console.warn(e); } }
    if (queue.length) requestAnimationFrame(run); else running = false;
  };
  requestAnimationFrame(run);
}

function grey(k) { const v = Math.max(0, Math.min(255, Math.round(255 * k))); return (v << 16) | (v << 8) | v; }
const STEP = 1.6;      // 화면에서 1px 안팎

/** 층을 쌓아 그리는 스프라이트 묶음. 맨 처음엔 위에서 본 그림 한 장, 층 그림이 오면 입체로 */
export class Stack3D extends Container {
  constructor(topTex) {
    super();
    this.topTex = topTex;
    this.slices = [];
    this.lift = 0;
    this.zTop = 0;
    this._key = null;
    this.top = this._add(topTex, 0, 0xffffff);
    this.onRender = () => this._place();
  }
  _add(tex, z, tint) {
    const sp = new Sprite(tex); sp.anchor.set(0.5); sp.tint = tint;
    this.addChild(sp); this.slices.push({ sp, z });
    return sp;
  }
  setLayers(L) {
    if (this.destroyed || !L) return;
    this.removeChildren(); this.slices = [];
    const lowTop = L.hb * 0.45;
    for (let z = 0; z < L.hb; z += STEP) {
      const f = z / Math.max(1, L.hb);
      this._add(z < lowTop ? L.low : L.mid, z, grey(0.5 + 0.38 * f));
    }
    this.top = this._add(this.topTex, L.hb, 0xffffff);
    if (L.hc && L.win) {
      for (let z = L.hb; z < L.hb + L.hc; z += STEP) this._add(L.win, z, grey(0.78 + 0.2 * (z - L.hb) / L.hc));
      this._add(L.roof, L.hb + L.hc, 0xffffff);
    }
    this.zTop = L.hb + L.hc;
    this._key = null;
  }
  setLift(v) { this.lift = v; this._key = null; }
  /** 층마다 '화면 위쪽'으로 올리기 (어느 방향으로 돌아도 위로 쌓이게) */
  _place() {
    const m = this.worldTransform;
    const det = m.a * m.d - m.b * m.c;
    if (!det) return;
    const key = m.a.toFixed(4) + ',' + m.c.toFixed(4) + ',' + this.lift;
    if (key === this._key) return;
    this._key = key;
    const s = Math.sqrt(Math.abs(det));
    this.ux = m.c / det * s; this.uy = -m.a / det * s;
    const lift = this.lift * 12;
    for (const { sp, z } of this.slices) sp.position.set(this.ux * (z + lift), this.uy * (z + lift));
  }
}

/** 2D 캔버스에 입체로 그리기 (도감용). angle: 도(°), scale: 그림 → 화면 배율 */
export function drawStack(ctx, topCanvas, L, cx, cy, angle, scale) {
  const rot = angle * Math.PI / 180;
  const put = (img, z, tint) => {
    ctx.save();
    ctx.translate(cx, cy - z * scale);
    ctx.rotate(rot);
    const w = topCanvas.width, h = topCanvas.height, k = scale * (L.res ? 1 / L.res : 1);
    if (tint < 1) ctx.filter = `brightness(${tint})`;
    ctx.drawImage(img, -w * k / 2, -h * k / 2, w * k, h * k);
    ctx.restore();
  };
  // 그림자
  ctx.save(); ctx.globalAlpha = 0.3; ctx.filter = 'blur(6px) brightness(0)';
  ctx.translate(cx + 8 * scale, cy + 10 * scale); ctx.rotate(rot);
  const w = topCanvas.width, h = topCanvas.height, k = scale / (L.res || 1);
  ctx.drawImage(topCanvas, -w * k / 2, -h * k / 2, w * k, h * k); ctx.restore();
  const lowTop = L.hb * 0.45;
  for (let z = 0; z < L.hb; z += 1) put(z < lowTop ? L.low.source.resource : L.mid.source.resource, z, 0.5 + 0.38 * z / Math.max(1, L.hb));
  put(topCanvas, L.hb, 1);
  if (L.hc && L.win) {
    for (let z = L.hb; z < L.hb + L.hc; z += 1) put(L.win.source.resource, z, 0.78 + 0.2 * (z - L.hb) / L.hc);
    put(L.roof.source.resource, L.hb + L.hc, 1);
  }
}
