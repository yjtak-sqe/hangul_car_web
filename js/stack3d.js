// 입체(층 쌓기) 공통 모듈
// 위에서 본 그림 한 장 → 옆면(아래·위) / 창문 띠 / 지붕 층 그림을 만들고,
// 화면에서는 옆면 그림을 화면 위쪽으로 조금씩 겹쳐 올려 높이를 만든다.
import { Container, Sprite, Texture, CanvasSource, Matrix } from 'pixi.js';
const MAT = new Matrix();

/** 위에서 본 그림 분석: 몸체·유리·바퀴·실내 줄 */
export function analyze(src, findTires = true) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const N = w * h;
  const body = new Uint8Array(N), glass = new Uint8Array(N), tire = new Uint8Array(N), trk = new Uint8Array(N);
  let bx0 = w, bx1 = 0, by0 = h, by1 = 0;
  for (let p = 0; p < N; p++) {
    const k = p * 4, r = d[k], g = d[k + 1], b = d[k + 2], a = d[k + 3];
    if (a <= 200) continue;
    body[p] = 1;
    const x = p % w;
    const y = (p - x) / w;
    if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
    if (r < 90 && g < 110 && b < 140 && b >= r + 4) glass[p] = 1;
  }
  const bw = Math.max(1, bx1 - bx0);
  // 바퀴: 그릴 때 기록해 둔 바퀴 자리(src._tires) 안의 무채색 픽셀
  const rects = findTires && src._tires ? src._tires : [];
  for (const t of rects) {
    if (t.noMask) continue;
    for (let y = Math.max(0, Math.floor(t.y0)); y < Math.min(h, Math.ceil(t.y1)); y++)
      for (let x = Math.max(0, Math.floor(t.x0)); x < Math.min(w, Math.ceil(t.x1)); x++) {
        const p = y * w + x, k = p * 4;
        if (!body[p]) continue;
        const r = d[k], g = d[k + 1], b = d[k + 2];
        if (Math.max(r, g, b) - Math.min(r, g, b) < 30 && r + g + b < 330) { tire[p] = 1; glass[p] = 0; if (t.track) trk[p] = 1; }
      }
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
  // 바퀴 목록: 같은 쪽에서 앞뒤로 겹치는 바퀴(복륜)는 하나로
  const wheels = [];
  for (const t of rects) {
    const side = (t.x0 + t.x1) / 2 < w / 2 ? -1 : 1, xo = side < 0 ? t.x0 : t.x1;
    const o = wheels.find(q => q.side === side && !!q.track === !!t.track && t.y0 < q.y1 - 2 && t.y1 > q.y0 + 2);
    if (o) { o.y0 = Math.min(o.y0, t.y0); o.y1 = Math.max(o.y1, t.y1); o.xo = side < 0 ? Math.min(o.xo, xo) : Math.max(o.xo, xo); }
    else wheels.push({ side, y0: t.y0, y1: t.y1, xo, track: !!t.track });
  }
  return { w, h, d, body, glass, tire, trk, cab, wheels, cabShare: cabRows / Math.max(1, rows), c0, c1, rowL, rowR, bx0, bx1, by0, by1 };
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
    if (tire[p]) continue;          // 바퀴는 옆에서 본 동그란 바퀴로 따로 그린다
    sideColor(p, low.data, k, 0.82);
    sideColor(p, mid.data, k, seam[y] ? 0.55 : 1);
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
  // 윗면: 원래 그림에서 바퀴 칸만 뺀 것 (지붕 높이에 네모난 바퀴가 떠 보이지 않게)
  let top = null;
  if (an.wheels.length) {
    const tp = new ImageData(new Uint8ClampedArray(d), w, h);
    for (let p = 0; p < N; p++) if (tire[p]) tp.data[p * 4 + 3] = 0;
    top = toTexture(tp, w, h, res, false);
  }
  // 바퀴: 차 안쪽 좌표(그림 가운데 기준, res 로 나눈 단위)와 반지름
  const wheels = [];
  let trkTex = null, th = 0;
  for (const wh of an.wheels) {
    const len = (wh.y1 - wh.y0) / res;
    if (wh.track) {
      // 무한궤도: 옆에서 본 긴 벨트 한 장
      const r = Math.max(3, Math.min(hb * 0.5, 10));
      th = Math.max(th, 2 * r);
      wheels.push({ side: wh.side, track: true, len, r, x: (wh.xo - w / 2) / res, y: ((wh.y0 + wh.y1) / 2 - h / 2) / res });
      continue;
    }
    const r = Math.max(2.5, Math.min(len * 0.62, hb * 0.75, 16));
    const n = len > r * 4.2 ? Math.round(len / (2 * r * 1.1)) : 1;   // 긴 무한궤도 → 작은 바퀴 여러 개
    // 바퀴를 차체 옆면에 붙인다: 바퀴 줄에서 (바퀴가 아닌) 차체 가장 바깥 픽셀
    const yc = Math.round((wh.y0 + wh.y1) / 2);
    let edge = -1;
    for (let y = Math.max(0, yc - 3); y <= Math.min(h - 1, yc + 3); y++)
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        if (!an.body[p] || an.tire[p] || (wh.side < 0) !== (x < w / 2)) continue;
        if (edge < 0 || (wh.side < 0 ? x < edge : x > edge)) edge = x;
      }
    // 바퀴(타이어)가 차체보다 바깥이면 그 중간쯤, 아니면 차체 면
    const ex = edge < 0 ? wh.xo : (wh.side < 0 ? Math.max(wh.xo, edge - 1.5 * res) : Math.min(wh.xo, edge + 1.5 * res));
    const tw = Math.max(1.2, Math.abs(wh.xo - (edge < 0 ? wh.xo : edge)) / res + 1.5);
    for (let i = 0; i < n; i++) wheels.push({
      side: wh.side, tw: Math.min(tw, r * 0.6),
      x: (ex - w / 2) / res,
      y: (wh.y0 + (i + 0.5) * (wh.y1 - wh.y0) / n - h / 2) / res,
      r: n > 1 ? Math.min(r, len / n / 2) : r,
    });
  }
  if (th) {
    // 무한궤도 윗면(위에서 본 궤도 무늬)만 따로 → 궤도 높이까지 쌓는다
    const tk = new ImageData(w, h);
    for (let p = 0; p < N; p++) if (an.trk[p]) for (let i = 0; i < 4; i++) tk.data[p * 4 + i] = d[p * 4 + i];
    trkTex = toTexture(tk, w, h, res, false);
  }
  return { low: toTexture(low, w, h, res, true), mid: toTexture(mid, w, h, res, true), win, roof, top, wheels, trk: trkTex, th, hb, hc, res, cabShare: an.cabShare, bw: (an.bx1 - an.bx0) / res, bl: (an.by1 - an.by0) / res };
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

// ── 옆에서 본 바퀴 그림 (한 장을 모든 차가 같이 씀) ──
let WHEEL_CANVAS = null, WHEEL_TEX = null;
export function wheelCanvas() {
  if (WHEEL_CANVAS) return WHEEL_CANVAS;
  const S = 96, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), R = S / 2;
  g.translate(R, R);
  // 타이어
  g.beginPath(); g.arc(0, 0, R - 1, 0, Math.PI * 2); g.fillStyle = '#17181b'; g.fill();
  const tg = g.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.2, 0, 0, R);
  tg.addColorStop(0, '#3a3c42'); tg.addColorStop(0.75, '#202226'); tg.addColorStop(1, '#0d0e10');
  g.beginPath(); g.arc(0, 0, R - 3, 0, Math.PI * 2); g.fillStyle = tg; g.fill();
  // 타이어 무늬
  g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 3;
  for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8); g.lineTo(Math.cos(a) * (R - 4), Math.sin(a) * (R - 4)); g.stroke(); }
  // 은색 휠
  const rg = g.createLinearGradient(-R, -R, R, R);
  rg.addColorStop(0, '#f4f6f9'); rg.addColorStop(0.5, '#b8bec8'); rg.addColorStop(1, '#7d848f');
  g.beginPath(); g.arc(0, 0, R * 0.58, 0, Math.PI * 2); g.fillStyle = rg; g.fill();
  g.lineWidth = 3; g.strokeStyle = '#5d636d'; g.stroke();
  // 바큇살 5개
  g.fillStyle = '#8b929c';
  for (let k = 0; k < 5; k++) { g.save(); g.rotate(k * Math.PI * 2 / 5); g.beginPath(); g.moveTo(-4, -R * 0.12); g.lineTo(4, -R * 0.12); g.lineTo(6, -R * 0.52); g.lineTo(-6, -R * 0.52); g.closePath(); g.fill(); g.restore(); }
  // 가운데 축
  g.beginPath(); g.arc(0, 0, R * 0.16, 0, Math.PI * 2); g.fillStyle = '#e9ecf1'; g.fill();
  g.lineWidth = 2; g.strokeStyle = '#6b717b'; g.stroke();
  WHEEL_CANVAS = c;
  return c;
}
// 옆에서 본 무한궤도 (길이/높이 비율마다 한 장)
const TRACKS = new Map();
export function trackCanvas(ratio) {
  const q = Math.max(1.5, Math.round(ratio * 2) / 2);
  let c = TRACKS.get(q);
  if (c) return c;
  const H = 48, Wd = Math.round(H * q), R = H / 2;
  c = document.createElement('canvas'); c.width = Wd; c.height = H;
  const g = c.getContext('2d');
  const belt = (inset, col) => { g.beginPath(); g.roundRect(inset, inset, Wd - inset * 2, H - inset * 2, R - inset); g.fillStyle = col; g.fill(); };
  belt(0, '#141518'); belt(2, '#26282d');
  g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2;
  for (let x = 6; x < Wd - 4; x += 7) { g.beginPath(); g.moveTo(x, 1); g.lineTo(x, 6); g.moveTo(x, H - 6); g.lineTo(x, H - 1); g.stroke(); }
  belt(7, '#3a3d44');
  // 큰 바퀴 둘(앞뒤) + 작은 바퀴들
  const wheel = (x, r) => {
    g.beginPath(); g.arc(x, R, r, 0, 7); g.fillStyle = '#9aa1ab'; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#5d636d'; g.stroke();
    g.beginPath(); g.arc(x, R, r * 0.35, 0, 7); g.fillStyle = '#e4e7ec'; g.fill();
  };
  wheel(R, R - 9); wheel(Wd - R, R - 9);
  const n = Math.max(0, Math.round((Wd - 2 * H) / (H * 0.42)));
  for (let i = 1; i <= n; i++) wheel(R + (Wd - 2 * R) * i / (n + 1), R * 0.42);
  TRACKS.set(q, c);
  return c;
}
const TRACK_TEX = new Map();
function trackTexture(ratio) {
  const c = trackCanvas(ratio);
  let t = TRACK_TEX.get(c);
  if (!t) { t = new Texture({ source: new CanvasSource({ resource: c, resolution: 1 }) }); TRACK_TEX.set(c, t); }
  return t;
}
function wheelTexture() {
  if (!WHEEL_TEX) WHEEL_TEX = new Texture({ source: new CanvasSource({ resource: wheelCanvas(), resolution: 1 }) });
  return WHEEL_TEX;
}

/**
 * 둥근 차체 모양: 높이 z 에서 차체를 얼마나 줄일지 [가로, 세로].
 * 바닥은 안으로 둥글게 말리고, 허리가 가장 넓고, 어깨·창문·지붕으로 갈수록 좁아진다.
 */
export function profile(L, z) {
  if (L.classic) return null;                                              // 예전 네모 모양: 그대로 쌓기
  // 모서리를 '얼마나 깎을지'를 실제 길이로 정해서, 작은 차든 긴 버스든 같은 둥글기로
  const hb = Math.max(1, L.hb), bw = L.bw || 40, bl = L.bl || 120;
  let dw, dl;
  if (z <= hb) {
    const t = z / hb, Rb = hb * 0.3, Rt = hb * 0.5;                          // 아래·위 모서리 반지름
    const zb = t * hb, zt = hb - zb;
    const lo = zb < Rb ? Rb - Math.sqrt(Math.max(0, Rb * Rb - (Rb - zb) ** 2)) : 0;
    const hi = zt < Rt ? Rt - Math.sqrt(Math.max(0, Rt * Rt - (Rt - zt) ** 2)) : 0;
    dw = lo * 0.8 + hi * 0.7; dl = lo * 0.9 + hi * 1.1;
  } else {
    // 창문 → 지붕: 앞유리·뒷유리가 눕고 지붕이 좁아진다 (버스처럼 창문이 긴 차는 조금만)
    const zc = Math.min(L.hc, z - hb), k = (L.cabShare ?? 0.3) > 0.55 ? 0.35 : 1;
    const top = hb * 0.5 * 0.7;                                              // 어깨에서 이미 들어간 만큼
    dw = top + zc * 0.38 * k; dl = hb * 0.5 * 1.1 + zc * 0.9 * k;
  }
  return [Math.max(0.5, 1 - 2 * dw / bw), Math.max(0.5, 1 - 2 * dl / bl)];
}
/** 옆면 밝기: 아래는 그늘, 어깨에서 빛을 받아 반짝 → 둥근 느낌 */
function sideShade(t) {
  const base = 0.4 + 0.48 * (1 - (1 - t) ** 2);
  const glint = Math.exp(-(((t - 0.78) / 0.09) ** 2)) * 0.12;
  return Math.min(1, base + glint);
}

function grey(k) { const v = Math.max(0, Math.min(255, Math.round(255 * k))); return (v << 16) | (v << 8) | v; }
const STEP = 1.6;      // 화면에서 1px 안팎

/** 층을 쌓아 그리는 스프라이트 묶음. 맨 처음엔 위에서 본 그림 한 장, 층 그림이 오면 입체로 */
export class Stack3D extends Container {
  constructor(topTex) {
    super();
    this.topTex = topTex;
    this.slices = [];
    this.wheels = [];
    this.lift = 0;
    this.roll = 0;
    this.zTop = 0;
    this._key = null;
    this.top = this._add(topTex, 0, 0xffffff);
    this.onRender = () => this._place();
  }
  _add(tex, z, tint, sc) {
    const sp = new Sprite(tex); sp.anchor.set(0.5); sp.tint = tint;
    if (sc) sp.scale.set(sc[0], sc[1]);
    this.addChild(sp); this.slices.push({ sp, z });
    return sp;
  }
  setLayers(L) {
    if (this.destroyed || !L) return;
    this.removeChildren(); this.slices = []; this.wheels = [];
    if (L.trk) for (let z = 0; z <= L.th; z += STEP) this._add(L.trk, z, grey(0.45 + 0.45 * z / L.th));
    const lowTop = L.hb * 0.45;
    for (let z = 0; z < L.hb; z += STEP) {
      const f = z / Math.max(1, L.hb);
      if (L.classic) this._add(z < lowTop ? L.low : L.mid, z, grey(0.5 + 0.38 * f));
      else this._add(z < lowTop ? L.low : L.mid, z, grey(sideShade(f)), profile(L, z));
    }
    // 동그란 바퀴 (옆면 앞에, 윗면 뒤에). 타이어 두께: 어두운 뒷면 몇 장 + 앞면
    this.wheels = [];
    for (const wh of L.wheels || []) {
      const tex = wh.track ? trackTexture(wh.len / (2 * wh.r)) : wheelTexture();
      const kx = (wh.track ? wh.len : 2 * wh.r) / tex.width, ky = 2 * wh.r / tex.height;
      if (!wh.track) for (const k of [1, 0.5]) {
        const b = new Sprite(tex); b.anchor.set(0.5); b.tint = 0x26272b; this.addChild(b);
        this.wheels.push({ sp: b, ...wh, x: wh.x - wh.side * wh.tw * k, kx, ky, back: true });
      }
      const sp = new Sprite(tex); sp.anchor.set(0.5); this.addChild(sp);
      this.wheels.push({ sp, ...wh, kx, ky });
    }
    this.top = this._add(L.top || this.topTex, L.hb, 0xffffff, profile(L, L.hb));
    if (L.hc && L.win) {
      for (let z = L.hb; z < L.hb + L.hc; z += STEP) this._add(L.win, z, grey(0.78 + 0.2 * (z - L.hb) / L.hc), profile(L, z));
      this._add(L.roof, L.hb + L.hc, 0xffffff, profile(L, L.hb + L.hc));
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
    // 굴러간 거리: 차 앞 방향(안쪽 y축)으로 움직인 만큼 (들려 있을 땐 안 굴러감)
    let rolled = false;
    if (this.wheels.length && this._px !== undefined) {
      const fl = m.c * m.c + m.d * m.d, dx = m.tx - this._px, dy = m.ty - this._py;
      let dist = (dx * m.c + dy * m.d) / (fl || 1);
      // 손가락으로 끌 때는 옆으로 끌어도 움직인 만큼 굴러가게
      if (this.lift) dist = (dist < 0 ? -1 : 1) * Math.hypot(dx, dy) / Math.sqrt(fl || 1);
      if (Math.abs(dist) > 0.01 && Math.hypot(dx, dy) < 250) { this.roll += dist; rolled = true; }
    }
    this._px = m.tx; this._py = m.ty;
    const key = m.a.toFixed(4) + ',' + m.c.toFixed(4) + ',' + this.lift + (rolled ? ',' + this.roll : '');
    if (key === this._key) return;
    this._key = key;
    const s = Math.sqrt(Math.abs(det));
    this.ux = m.c / det * s; this.uy = -m.a / det * s;
    const lift = this.lift * 12;
    for (const { sp, z } of this.slices) sp.position.set(this.ux * (z + lift), this.uy * (z + lift));
    // 바퀴: 차 옆면 평면에 세운 원 → 화면에서는 기울어진 타원. 화면 아래쪽을 향한 옆면의 바퀴만 보임
    for (const wh of this.wheels) {
      const nx = m.a * wh.side, ny = m.b * wh.side, nl = Math.hypot(nx, ny) || 1;
      const v = ny / nl;
      wh.sp.visible = v > 0.06;
      if (!wh.sp.visible) continue;
      wh.sp.alpha = Math.min(1, v * 4);
      const h = wh.r + lift;
      // 바퀴 돌리기: 굴러간 거리 / 반지름 만큼 (무한궤도 벨트는 그대로)
      const a = 0, b = wh.kx, c = -this.ux * wh.ky, d = -this.uy * wh.ky;
      if (wh.track) MAT.set(a, b, c, d, wh.x + this.ux * h, wh.y + this.uy * h);
      else {
        const t = this.roll / wh.r, cs = Math.cos(t), sn = Math.sin(t);
        MAT.set(a * cs + c * sn, b * cs + d * sn, -a * sn + c * cs, -b * sn + d * cs, wh.x + this.ux * h, wh.y + this.uy * h);
      }
      wh.sp.setFromMatrix(MAT);
    }
  }
}

/** 2D 캔버스에 입체로 그리기 (도감용). angle: 도(°), scale: 그림 → 화면 배율 */
export function drawStack(ctx, topCanvas, L, cx, cy, angle, scale) {
  const rot = angle * Math.PI / 180, res = L.res || 1;
  const W = topCanvas.width, H = topCanvas.height;
  const put = (img, z, tint, sc) => {
    ctx.save();
    ctx.translate(cx, cy - z * res * scale);
    ctx.rotate(rot);
    if (sc) ctx.scale(sc[0], sc[1]);
    if (tint < 1) ctx.filter = `brightness(${tint})`;
    ctx.drawImage(img, -W * scale / 2, -H * scale / 2, W * scale, H * scale);
    ctx.restore();
  };
  // 그림자
  ctx.save(); ctx.globalAlpha = 0.3; ctx.filter = 'blur(6px) brightness(0)';
  ctx.translate(cx + 8 * scale, cy + 10 * scale); ctx.rotate(rot);
  ctx.drawImage(topCanvas, -W * scale / 2, -H * scale / 2, W * scale, H * scale); ctx.restore();
  if (L.trk) for (let z = 0; z <= L.th; z += 0.5) put(L.trk.source.resource, z, 0.45 + 0.45 * z / L.th);
  const lowTop = L.hb * 0.45;
  for (let z = 0; z < L.hb; z += 0.5) put(z < lowTop ? L.low.source.resource : L.mid.source.resource, z, L.classic ? 0.5 + 0.38 * z / Math.max(1, L.hb) : sideShade(z / Math.max(1, L.hb)), profile(L, z));
  // 바퀴: 화면 아래를 향한 옆면의 바퀴만
  const cs = Math.cos(rot), sn = Math.sin(rot), wc = wheelCanvas();
  const list = [];
  for (const wh of L.wheels || []) {
    if (!wh.track) for (const k of [1, 0.5]) list.push({ ...wh, x: wh.x - wh.side * wh.tw * k, back: true });
    list.push(wh);
  }
  for (const wh of list) {
    const ny = sn * wh.side;                       // 옆 방향(side,0)을 돌린 것의 y 성분
    if (ny <= 0.06) continue;
    const px = wh.x * res * scale, py = wh.y * res * scale;
    const sx = cx + px * cs - py * sn, sy = cy + px * sn + py * cs;
    const img = wh.track ? trackCanvas(wh.len / (2 * wh.r)) : wc;
    const kx = ((wh.track ? wh.len : 2 * wh.r) * res * scale) / img.width, ky = (2 * wh.r * res * scale) / img.height;
    ctx.save(); ctx.globalAlpha = Math.min(1, ny * 4);
    if (wh.back) ctx.filter = 'brightness(0.22)';
    // 텍스처 x → 차 길이 방향, 텍스처 y → 화면 아래(높이 반대)
    ctx.setTransform(-sn * kx, cs * kx, 0, ky, sx, sy - wh.r * res * scale);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }
  put(L.top ? L.top.source.resource : topCanvas, L.hb, 1, profile(L, L.hb));
  if (L.hc && L.win) {
    for (let z = L.hb; z < L.hb + L.hc; z += 0.5) put(L.win.source.resource, z, 0.78 + 0.2 * (z - L.hb) / L.hc, profile(L, z));
    put(L.roof.source.resource, L.hb + L.hc, 1, profile(L, L.hb + L.hc));
  }
}
