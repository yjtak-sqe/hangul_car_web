// 획순 모드의 '긴 탈것': 획 하나 길이에 맞춰 칸을 이어 붙인 버스·기차·트럭
// 탑뷰, 앞 = +y (vehicles.js 와 같은 방향). 칸마다 따로 그려서 곡선에서는 기차처럼 휘어진다.
import { Container, Sprite, Texture } from 'pixi.js';
import { bake } from './art.js';
import { vehicleTexture, requestVehicleLayers, VEH_LEN, randomVehicles, carModel } from './vehicles.js';
import { Stack3D, analyze, makeLayers, schedule } from './stack3d.js';
import * as Classic from './stack3d_classic.js';
import { getSetting } from './settings.js';
import { roadPoint, roadLength } from './strokes.js';

const M = 6;       // 그림자 여백

// ── 색 ──
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function shade(h, a) {
  return '#' + hex2rgb(h).map(v => Math.max(0, Math.min(255, Math.round(a >= 0 ? v + (255 - v) * a : v * (1 + a)))).toString(16).padStart(2, '0')).join('');
}
function rr(g, x, y, w, h, rt, rb = rt) {
  rt = Math.max(0, Math.min(rt, w / 2, h / 2)); rb = Math.max(0, Math.min(rb, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + rt, y); g.lineTo(x + w - rt, y); g.quadraticCurveTo(x + w, y, x + w, y + rt);
  g.lineTo(x + w, y + h - rb); g.quadraticCurveTo(x + w, y + h, x + w - rb, y + h);
  g.lineTo(x + rb, y + h); g.quadraticCurveTo(x, y + h, x, y + h - rb);
  g.lineTo(x, y + rt); g.quadraticCurveTo(x, y, x + rt, y); g.closePath();
}
/** 둥근 몸통 칠하기 (가장자리 어둡게) + 바닥 그림자 */
function hull(g, x, y, w, h, color, rt, rb) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 5; g.shadowOffsetY = 1.5;
  rr(g, x, y, w, h, rt, rb); g.fillStyle = shade(color, -0.35); g.fill();
  g.restore();
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, shade(color, -0.45)); gr.addColorStop(0.14, shade(color, -0.05));
  gr.addColorStop(0.4, shade(color, 0.16)); gr.addColorStop(0.7, color);
  gr.addColorStop(0.9, shade(color, -0.12)); gr.addColorStop(1, shade(color, -0.48));
  rr(g, x, y, w, h, rt, rb); g.fillStyle = gr; g.fill();
  g.lineWidth = 1; g.strokeStyle = shade(color, -0.55); g.stroke();
}
function band(g, x, y, w, h, c, r = 2) { rr(g, x, y, w, h, r); g.fillStyle = c; g.fill(); }

// ── 칸 그리기: (g, W, len, color, role) role = head | mid | tail | solo ──
const GLASS = '#26344f', GLASS_HI = '#4f6a92';

function drawBus(g, W, h, c, role) {
  const front = role === 'head' || role === 'solo', rear = role === 'tail' || role === 'solo';
  hull(g, 0, 0, W, h, c, rear ? W * 0.24 : 3, front ? W * 0.3 : 3);
  // 옆 창문 줄
  for (const x of [1.6, W - 4.6]) {
    for (let y = rear ? 9 : 4; y < h - (front ? 16 : 4); y += 13) band(g, x, y, 3, Math.min(10, h - (front ? 16 : 4) - y), GLASS, 1);
  }
  // 하얀 지붕
  band(g, 6, rear ? 7 : 3, W - 12, h - (rear ? 7 : 3) - (front ? 14 : 3), shade(c, 0.78), 4);
  if (h > 46) band(g, W / 2 - 7, h / 2 - 9, 14, 18, '#c9ced6', 3);     // 에어컨
  if (front) { band(g, 3, h - 11, W - 6, 7, GLASS, 3); band(g, 6, h - 10, W * 0.3, 2, GLASS_HI, 1); }
  if (rear) band(g, 6, 2.5, W - 12, 4, GLASS, 2);
}

function drawTrain(g, W, h, c, role, cargo) {
  if (role === 'head' || role === 'solo') {
    // 기관차: 앞이 뾰족하게 둥근 머리
    hull(g, 0, 0, W, h, c, 4, W * 0.5);
    band(g, 5, 4, W - 10, h - W * 0.62, shade(c, 0.25), 3);
    band(g, W / 2 - 5, 8, 10, Math.max(6, h * 0.3), '#8b939e', 2);              // 지붕 장비
    g.strokeStyle = '#3a3f47'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(W / 2, 10); g.lineTo(W * 0.3, h * 0.4); g.stroke();   // 팬터그래프
    band(g, 4, h - W * 0.58, W - 8, 7, GLASS, 3);
    band(g, 7, h - W * 0.57, W * 0.28, 2, GLASS_HI, 1);
    g.fillStyle = '#fff3b0';
    g.beginPath(); g.arc(W / 2, h - 4, 2.4, 0, Math.PI * 2); g.fill();
    return;
  }
  if (cargo) {
    // 화물칸: 나무 통 / 석탄 / 통나무
    hull(g, 0, 0, W, h, '#5b4a3c', 3, 3);
    const k = cargo % 3;
    if (k === 0) { // 통나무
      for (let i = 0; i < 3; i++) { band(g, 4 + i * (W - 8) / 3, 3, (W - 8) / 3 - 1, h - 6, ['#a8774a', '#966a40', '#b98455'][i], 4); }
      g.strokeStyle = 'rgba(60,35,15,0.5)'; g.lineWidth = 1;
      for (let y = 10; y < h - 6; y += 12) { g.beginPath(); g.moveTo(4, y); g.lineTo(W - 4, y); g.stroke(); }
    } else if (k === 1) { // 석탄
      band(g, 3, 3, W - 6, h - 6, '#2b2b2f', 4);
      g.fillStyle = '#45464d';
      for (let i = 0; i < h / 6; i++) { g.beginPath(); g.arc(6 + ((i * 13) % (W - 12)), 6 + i * 6 % (h - 10), 2.6, 0, 7); g.fill(); }
    } else { // 컨테이너 한 개
      band(g, 2.5, 2.5, W - 5, h - 5, ['#e0483f', '#2f7de1', '#f2b705', '#2fa36b'][cargo % 4], 2);
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1;
      for (let y = 7; y < h - 5; y += 5) { g.beginPath(); g.moveTo(4, y); g.lineTo(W - 4, y); g.stroke(); }
    }
    return;
  }
  // 객차: 크림색 몸통 + 띠 + 회색 지붕
  hull(g, 0, 0, W, h, '#f2ead6', 4, 4);
  band(g, 0.8, 4, 2.6, h - 8, c, 1); band(g, W - 3.4, 4, 2.6, h - 8, c, 1);
  for (const x of [3.6, W - 6.4]) for (let y = 7; y < h - 9; y += 11) band(g, x, y, 2.8, 8, GLASS, 1);
  band(g, 7, 3, W - 14, h - 6, '#a7adb5', 4);
  for (let y = 10; y < h - 8; y += 16) band(g, W / 2 - 5, y, 10, 6, '#8d939b', 2);
  if (role === 'tail') { g.fillStyle = '#ff5a4a'; for (const x of [6, W - 6]) { g.beginPath(); g.arc(x, 2.5, 1.8, 0, 7); g.fill(); } }
}

function drawCab(g, W, h, c) {
  // 트럭 머리: 앞(아래)에 유리창
  band(g, 2, 0, W - 4, 6, '#3a3d44', 2);                 // 연결 장치
  hull(g, 0, 4, W, h - 4, c, 5, W * 0.22);
  band(g, 4, 8, W - 8, h * 0.42, shade(c, 0.22), 3);      // 지붕
  band(g, W / 2 - 8, 10, 16, 4, '#ffcf3a', 2);             // 지붕 등
  band(g, 3, h - 14, W - 6, 8, GLASS, 3);
  band(g, 6, h - 13, W * 0.28, 2, GLASS_HI, 1);
  for (const x of [-1.5, W - 2.5]) band(g, x, h - 20, 4, 6, '#2a2d33', 1);   // 거울
}

function drawContainer(g, W, h, c, role, idx) {
  band(g, 2, 0, W - 4, h, '#3d4048', 3);                   // 받침대
  const col = ['#e0483f', '#2f7de1', '#f2b705', '#2fa36b', '#ff8a2a', '#7a5af0'][(idx + c.length) % 6];
  hull(g, 1, 2, W - 2, h - 4, col, 2, 2);
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1;
  for (let y = 7; y < h - 5; y += 5) { g.beginPath(); g.moveTo(4, y); g.lineTo(W - 4, y); g.stroke(); }
  g.fillStyle = '#2b2d33';
  for (const [x, y] of [[2, 3], [W - 5, 3], [2, h - 6], [W - 5, h - 6]]) g.fillRect(x, y, 3, 3);
  if (role === 'tail') { g.fillStyle = '#ff5a4a'; for (const x of [4, W - 4]) { g.beginPath(); g.arc(x, 1.5, 1.6, 0, 7); g.fill(); } }
}

const MINI = ['#e0483f', '#2f7de1', '#f2b705', '#2fa36b', '#ffffff', '#7a5af0', '#ff8ab8'];
function drawCarrier(g, W, h, c, role, idx) {
  // 차 싣는 칸: 철골 틀 위에 작은 차 2대
  band(g, 1, 0, W - 2, h, '#7b828c', 3);
  band(g, 4, 2, W - 8, h - 4, '#a9b0b9', 2);
  g.strokeStyle = '#646a73'; g.lineWidth = 1.2;
  for (let y = 6; y < h; y += 9) { g.beginPath(); g.moveTo(1, y); g.lineTo(W - 1, y); g.stroke(); }
  const n = h > W * 1.6 ? 2 : 1, cl = (h - 6) / n - 4;
  for (let i = 0; i < n; i++) {
    const y = 4 + i * (cl + 4), col = MINI[(idx * 2 + i) % MINI.length];
    hull(g, W * 0.18, y, W * 0.64, cl, col, 5, 5);
    band(g, W * 0.24, y + cl * 0.6, W * 0.52, cl * 0.16, GLASS, 2);
    band(g, W * 0.24, y + cl * 0.18, W * 0.52, cl * 0.12, GLASS, 2);
  }
  if (role === 'tail') { g.fillStyle = '#ff5a4a'; for (const x of [4, W - 4]) { g.beginPath(); g.arc(x, 1.5, 1.6, 0, 7); g.fill(); } }
}

// ── 종류 ──
// head: 머리 칸 길이(W 배수, 0 이면 머리 없이 같은 칸만), unit: 기본 칸 길이(W 배수)
export const KINDS = {
  bus: { name: '버스', long: '굴절버스', head: 0, unit: 2.2, joint: 'bellows', colors: ['#2fa36b', '#2f7de1', '#f2b705', '#e0483f', '#ff8a2a'] },
  train: { name: '기차', head: 2.1, unit: 2.0, joint: 'coupler', colors: ['#e0483f', '#2f7de1', '#2fa36b', '#7a5af0'] },
  freight: { name: '기차', head: 2.1, unit: 1.7, joint: 'coupler', cargo: true, colors: ['#2b3a67', '#e0483f', '#f2b705'] },
  container: { name: '컨테이너트럭', head: 1.25, unit: 2.2, joint: 'hitch', colors: ['#e0483f', '#2f7de1', '#f2b705', '#ffffff'] },
  carrier: { name: '카캐리어', head: 1.25, unit: 2.0, joint: 'hitch', colors: ['#2f7de1', '#e0483f', '#2fa36b'] },
};

const TEXC = new Map();
function unitTex(kind, W, len, color, role, idx) {
  const L = Math.round(len), key = [kind, W, L, color, role, kind === 'container' || kind === 'carrier' || kind === 'freight' ? idx : 0].join('|');
  let t = TEXC.get(key);
  if (t) return t;
  t = bake(W + M * 2, L + M * 2, g => {
    g.translate(M, M); g.lineJoin = 'round';
    if (kind === 'bus') drawBus(g, W, L, color, role);
    else if (kind === 'train') drawTrain(g, W, L, color, role, 0);
    else if (kind === 'freight') drawTrain(g, W, L, color, role, role === 'head' ? 0 : idx + 1);
    else if (role === 'head') drawCab(g, W, L, color);
    else if (kind === 'container') drawContainer(g, W, L, color, role, idx);
    else drawCarrier(g, W, L, color, role, idx);
  }, 2);
  // 입체용 바퀴 자리 (위에서는 안 보이는 바퀴라 그림엔 없고 위치만 기록)
  const ax = [];                     // [가운데 y, 길이]
  const head = role === 'head' || role === 'solo', tail = role === 'tail' || role === 'solo';
  if (kind === 'bus') {
    if (head) ax.push([L - W * 0.45, W * 0.5]);
    ax.push([W * 0.55, W * 0.5]);
  } else if (kind === 'train' || kind === 'freight') {
    for (const yc of [L * 0.2, L * 0.8]) for (const d of [-0.15, 0.15]) ax.push([yc + d * W, W * 0.25]);
  } else if (role === 'head') {
    ax.push([L - W * 0.38, W * 0.45], [W * 0.62, W * 0.45], [W * 0.18, W * 0.45]);
  } else {
    ax.push([W * 0.3, W * 0.45], [W * 0.82, W * 0.45]);
    if (!tail && L > W * 3) ax.push([L - W * 0.4, W * 0.45]);
  }
  t.source.resource._tires = ax.flatMap(([yc, tl]) => [-1, 1].map(sd => ({
    x0: (M + (sd < 0 ? -1.2 : W - 0.8)) * 2, x1: (M + (sd < 0 ? 0.8 : W + 1.2)) * 2,
    y0: (M + yc - tl / 2) * 2, y1: (M + yc + tl / 2) * 2, noMask: true,
  })));
  TEXC.set(key, t);
  return t;
}

/** 긴 탈것 한 칸의 입체 층 그림 (텍스처마다 한 번, 나눠서 만듦) */
function unitLayers(tex, kind, role, W, cb) {
  const mk = carModel(), slot = '_layers_' + mk;
  if (tex[slot]) { cb(tex[slot]); return; }
  schedule(() => {
    if (!tex[slot]) {
      const classic = mk === 'classic';
      const an = classic ? Classic.analyze(tex.source.resource, kind !== 'train' && kind !== 'freight') : analyze(tex.source.resource, true);
      const s = W / 40;
      let hb, hc;
      if (kind === 'bus' || ((kind === 'train' || kind === 'freight') && role !== 'head' && an.cabShare > 0.3)) { hb = 9; hc = 15; }
      else if (role === 'head' || role === 'solo') { hb = 10; hc = an.cabShare > 0.03 ? 9 : 0; }
      else { hb = kind === 'carrier' ? 8 : kind === 'freight' ? 10 : 15; hc = 0; }
      tex[slot] = (classic ? Classic.makeLayers : makeLayers)(an, 2, hb * s * 1.2, hc * s * 1.2);
    }
    cb(tex[slot]);
  });
}

const JTEX = {};
function jointTex(type, W) {
  const key = type + W;
  if (JTEX[key]) return JTEX[key];
  const w = type === 'bellows' ? W * 0.84 : type === 'hitch' ? W * 0.34 : W * 0.26, h = W * 0.36;
  JTEX[key] = bake(w + 4, h + 4, g => {
    g.translate(2, 2);
    if (type === 'bellows') {
      band(g, 0, 0, w, h, '#2c2f36', 2);
      g.fillStyle = '#4a4f59';
      for (let x = 2; x < w - 2; x += 4) g.fillRect(x, 0.5, 1.6, h - 1);
    } else band(g, 0, 0, w, h, '#2a2c31', 1.5);
  }, 2);
  return JTEX[key];
}

/** 획 모양으로 탈것 종류 고르기 (앞 획과 같은 종류가 이어지지 않게) */
export function pickKind(cls, prev) {
  const pool = cls === 'bend' ? ['train', 'freight', 'train'] : ['bus', 'container', 'carrier', 'bus', 'train'];
  for (let i = 0; i < 6; i++) { const k = pool[Math.floor(Math.random() * pool.length)]; if (k !== prev) return k; }
  return pool[0];
}

/**
 * 긴 탈것 한 대.
 *  spec: { kind: 'bus'|'train'|'freight'|'container'|'carrier'|'car', color, car(차 id, kind=car 일 때) }
 *  len: 전체 길이, W: 폭
 */
export class Convoy extends Container {
  constructor(spec, len, W) {
    super();
    this.spec = spec;
    this.W = W;
    this.parts = new Container();
    this.addChild(this.parts);
    this.build(len);
  }

  get name() {
    if (this.spec.kind === 'car') return this.spec.carName || '자동차';
    const k = KINDS[this.spec.kind];
    return this.units.length > 1 && k.long ? k.long : k.name;
  }

  build(len) {
    this.parts.removeChildren().forEach(c => c.destroy());
    const { kind, color } = this.spec, W = this.W;
    this.units = []; this.joints = [];
    this.gap = kind === 'bus' ? W * 0.16 : W * 0.2;
    if (kind === 'car') {
      const sp = new Stack3D(vehicleTexture(this.spec.car));
      sp.scale.set(len / VEH_LEN);
      if (getSetting('gfx.3d') !== false) requestVehicleLayers(this.spec.car, L => !sp.destroyed && sp.setLayers(L));
      this.parts.addChild(sp);
      this.units.push({ sp, len, off: 0 });
      this.total = len;
      return this;
    }
    const K = KINDS[kind], g = this.gap;
    const lens = [];
    const H = K.head * W;
    const rest = H ? len - H - g : len;
    let n = Math.max(1, Math.round((rest + g) / (K.unit * W + g)));
    let ul = (rest - (n - 1) * g) / n;
    while (n > 1 && ul < K.unit * W * 0.6) { n--; ul = (rest - (n - 1) * g) / n; }
    if (H) lens.push(H);
    for (let i = 0; i < n; i++) lens.push(Math.max(W * 0.8, ul));
    let off = 0;
    lens.forEach((l, i) => {
      const role = lens.length === 1 ? 'solo' : i === 0 ? 'head' : i === lens.length - 1 ? 'tail' : 'mid';
      if (i > 0) {
        const j = new Sprite(jointTex(K.joint, W));
        j.anchor.set(0.5);
        this.parts.addChildAt(j, 0);
        this.joints.push(j);
      }
      const tex = unitTex(kind, W, l, color, role, i);
      const sp = new Stack3D(tex);
      if (getSetting('gfx.3d') !== false) unitLayers(tex, kind, role, W, L => !sp.destroyed && sp.setLayers(L));
      this.parts.addChild(sp);
      this.units.push({ sp, len: l, off });
      off += l + g;
    });
    this.total = off - g;
    this.poseStraight();
    return this;
  }

  /** 곧게 편 모양: 앞(0,0)에서 -y 쪽으로 이어짐 */
  poseStraight() {
    const g = this.gap;
    this.units.forEach((u, i) => {
      u.sp.position.set(0, -(u.off + u.len / 2)); u.sp.rotation = 0;
      if (i > 0) { const j = this.joints[i - 1]; j.position.set(0, -(u.off - g / 2)); j.rotation = 0; }
    });
    this.onPath = false;
  }

  /** 획(꺾은선) 위에 앞머리가 s 만큼 간 모양. 좌표는 부모 기준 그대로 (자기 위치·회전은 0) */
  poseOnPath(path, s) {
    this.position.set(0, 0); this.rotation = 0; this.scale.set(1);
    const g = this.gap;
    this.units.forEach((u, i) => {
      const f = pathAt(path, s - u.off), r = pathAt(path, s - u.off - u.len);
      u.sp.position.set((f.x + r.x) / 2, (f.y + r.y) / 2);
      u.sp.rotation = Math.atan2(f.x - r.x, -(f.y - r.y)) + Math.PI;
      if (i > 0) {
        const q = pathAt(path, s - u.off + g / 2);
        const j = this.joints[i - 1];
        j.position.set(q.x, q.y);
        j.rotation = Math.atan2(q.dx, -q.dy) + Math.PI;
      }
    });
    this.onPath = true;
  }
}

/** 꺾은선 위 s 지점 (앞뒤 끝을 넘으면 끝 방향으로 곧게 늘림) */
export function pathAt(path, s) {
  if (s >= 0) {
    const p = roadPoint(path, s), n = Math.hypot(p.dx, p.dy) || 1;
    return { x: p.x, y: p.y, dx: p.dx / n, dy: p.dy / n };
  }
  const p = roadPoint(path, 0), n = Math.hypot(p.dx, p.dy) || 1;
  return { x: p.x + p.dx / n * s, y: p.y + p.dy / n * s, dx: p.dx / n, dy: p.dy / n };
}
export { roadLength };

/** 짧은 획에 쓸 보통 자동차 하나 */
export function shortCarId() { return randomVehicles(1, 'city', 0)[0]; }
