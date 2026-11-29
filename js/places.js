// 장소 테마: 도시 · 소방서 · 공사장 · 눈 마을
// 시간대(낮/저녁/밤)와 따로 고른다. 장소는 배경 풍경·땅·주차장 광장·지나가는 차·완성 연출을 바꾼다.
import { bake, rng } from './art.js';
import { PLACES6, SKY6, GROUND6, PLAZA6 } from './themes6.js';

export const PLACES = [
  { id: 'city', name: '도시', icon: '🏙️', bundle: null, trail: 0xffd23f },
  { id: 'fire', name: '소방서', icon: '🚒', bundle: 'rescue', trail: 0xff3b30 },
  { id: 'build', name: '공사장', icon: '🚧', bundle: 'build', trail: 0xffb020 },
  { id: 'snow', name: '눈 마을', icon: '⛄', bundle: 'winter', trail: 0xe8f6ff },
  ...PLACES6,
];
export const placeOf = id => PLACES.find(p => p.id === id) || PLACES[0];

// 시간대별 덧칠 (낮은 그대로)
const SHADE = [null, 'rgba(110,40,90,0.42)', 'rgba(6,14,50,0.64)'];
const LIT = [null, '#ffcf73', '#ffe28a'];

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function shadeAll(g, w, h, ti) {
  if (!SHADE[ti]) return;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = SHADE[ti];
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** 가로로 이어 붙여도 끊기지 않게: 그림 함수를 x, x-W, x+W 세 번 */
function tile3(W, fn) { [0, -W, W].forEach(dx => fn(dx)); }

// ── 배경 풍경 (멀리 / 가까이 두 겹) ─────────────────────────
const _sky = {};
export function placeSkyline(placeId, ti, layer) {
  const key = `${placeId}:${ti}:${layer}`;
  if (_sky[key]) return _sky[key];
  const W = 1024, H = 220;
  const lights = [];   // 밤/저녁에 덧칠 뒤에 켤 불빛 [x,y,w,h]
  const tex = bake(W, H, (g) => {
    const R = rng(layer * 31 + 11 + placeId.length * 7);
    if (SKY6[placeId]) SKY6[placeId](g, W, H, layer, R, lights);
    else if (placeId === 'fire') drawFire(g, W, H, layer, R, lights);
    else if (placeId === 'build') drawBuild(g, W, H, layer, R, lights);
    else drawSnow(g, W, H, layer, R, lights);
    shadeAll(g, W, H, ti);
    if (LIT[ti]) {
      g.fillStyle = LIT[ti];
      lights.forEach(([x, y, w, h, a]) => { g.globalAlpha = a ?? 0.9; g.fillRect(x, y, w, h); });
      g.globalAlpha = 1;
    }
  }, 1);
  _sky[key] = tex;
  return tex;
}

function farCity(g, W, H, R, color, lights) {
  let x = -20;
  while (x < W) {
    const bw = 40 + R() * 70, bh = 70 + R() * 100;
    const bx = x;
    tile3(W, dx => {
      g.fillStyle = color; g.fillRect(bx + dx, H - bh, bw, bh);
      if (dx === 0) for (let wy = H - bh + 12; wy < H - 10; wy += 16)
        for (let wx = bx + 8; wx < bx + bw - 10; wx += 13) if (R() < 0.3) lights.push([wx, wy, 6, 8, 0.6]);
    });
    x += bw + R() * 10;
  }
}

function drawFire(g, W, H, layer, R, lights) {
  if (layer === 0) { farCity(g, W, H, R, '#b4c8de', lights); return; }
  // 가까이: 빨간 벽돌 소방서 두 채 + 사이사이 나무·작은 집
  const unit = W / 2;
  for (let u = 0; u < 2; u++) {
    const ox = u * unit + 40;
    tile3(W, dx => {
      const x0 = ox + dx, top = H - 120;
      // 망루(호스 말리는 탑)
      g.fillStyle = '#b8322a'; g.fillRect(x0 + 300, H - 196, 46, 196);
      g.fillStyle = '#8f241e'; g.fillRect(x0 + 296, H - 204, 54, 12);
      g.fillStyle = '#e8e8e8'; for (let y = H - 180; y < H - 30; y += 30) g.fillRect(x0 + 312, y, 22, 14);
      g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x0 + 323, H - 212, 7, 0, Math.PI * 2); g.fill();
      // 본관
      g.fillStyle = '#c9392f'; g.fillRect(x0, top, 300, 120);
      g.fillStyle = '#8f241e'; g.fillRect(x0 - 8, top - 10, 316, 14);
      // 벽돌 줄
      g.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = top + 8; y < H; y += 10) g.fillRect(x0, y, 300, 2);
      // 119 간판
      rr(g, x0 + 110, top + 8, 80, 26, 6); g.fillStyle = '#ffffff'; g.fill();
      g.fillStyle = '#c9392f'; g.font = 'bold 22px "Jua", "Arial Black", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('119', x0 + 150, top + 22);
      // 차고 문 3개
      for (let k = 0; k < 3; k++) {
        const gx = x0 + 18 + k * 94, gy = top + 44, gw = 76, gh = 76;
        g.fillStyle = '#e9edf2'; g.fillRect(gx, gy, gw, gh);
        g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = gy + 8; y < gy + gh; y += 9) g.fillRect(gx, y, gw, 2);
        g.fillStyle = '#9fc6e8'; g.fillRect(gx + 8, gy + 12, gw - 16, 12);
        if (dx === 0) lights.push([gx + 8, gy + 12, gw - 16, 12, 0.85]);
      }
      // 깃대
      g.fillStyle = '#d0d4da'; g.fillRect(x0 + 380, H - 150, 4, 150);
      g.fillStyle = '#ff5a3d'; g.fillRect(x0 + 384, H - 148, 26, 16);
      // 작은 나무
      [420, 450].forEach((tx, i) => {
        g.fillStyle = '#6b4a2b'; g.fillRect(x0 + tx - 2, H - 26, 5, 26);
        g.fillStyle = i ? '#4ea53a' : '#3f8f31'; g.beginPath(); g.arc(x0 + tx, H - 36, 16 - i * 3, 0, Math.PI * 2); g.fill();
      });
    });
  }
}

function crane(g, x, base, h, jibL, cjL, R) {
  const top = base - h;
  g.strokeStyle = '#f2b705'; g.lineWidth = 2;
  // 마스트 (격자)
  g.strokeRect(x, top, 14, h);
  g.beginPath();
  for (let y = top; y < base; y += 14) { g.moveTo(x, y); g.lineTo(x + 14, y + 14); g.moveTo(x + 14, y); g.lineTo(x, y + 14); }
  g.stroke();
  // 지브
  g.fillStyle = '#f2b705';
  g.fillRect(x - cjL, top - 8, cjL + 14 + jibL, 6);
  g.beginPath(); g.moveTo(x + 7, top - 30); g.lineTo(x + 7 + jibL, top - 8); g.lineTo(x + 7 - cjL, top - 8); g.closePath();
  g.strokeStyle = '#f2b705'; g.lineWidth = 1.5; g.stroke();
  g.fillRect(x + 4, top - 34, 6, 28);
  // 운전실, 균형추
  g.fillStyle = '#e0a400'; g.fillRect(x - 4, top - 2, 22, 14);
  g.fillStyle = '#7b8494'; g.fillRect(x - cjL, top - 2, 22, 14);
  // 훅
  const hx = x + 7 + jibL * (0.55 + R() * 0.35);
  const hl = 30 + R() * 50;
  g.strokeStyle = '#4b5260'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(hx, top - 2); g.lineTo(hx, top - 2 + hl); g.stroke();
  g.fillStyle = '#4b5260'; g.fillRect(hx - 4, top - 2 + hl, 8, 6);
}

function drawBuild(g, W, H, layer, R, lights) {
  if (layer === 0) {
    // 짓고 있는 건물 (뼈대 + 비계) + 타워크레인
    let x = 0;
    while (x < W) {
      const bw = 70 + R() * 80, floors = 4 + Math.floor(R() * 6), done = Math.floor(floors * (0.3 + R() * 0.6));
      const fh = 18, bx = x;
      tile3(W, dx => {
        const x0 = bx + dx;
        for (let f = 0; f < floors; f++) {
          const y = H - (f + 1) * fh;
          if (f < done) {
            g.fillStyle = '#b9c2cc'; g.fillRect(x0, y, bw, fh);
            g.fillStyle = '#8b97a5';
            for (let wx = x0 + 6; wx < x0 + bw - 10; wx += 14) g.fillRect(wx, y + 5, 8, 9);
            if (dx === 0) for (let wx = x0 + 6; wx < x0 + bw - 10; wx += 14) if (R() < 0.25) lights.push([wx, y + 5, 8, 9, 0.6]);
          } else {
            g.strokeStyle = '#8b97a5'; g.lineWidth = 2;
            g.strokeRect(x0 + 1, y + 1, bw - 2, fh);
            for (let cx = x0; cx <= x0 + bw; cx += bw / 3) { g.beginPath(); g.moveTo(cx, y); g.lineTo(cx, y + fh); g.stroke(); }
          }
        }
        // 비계 (주황 그물)
        g.strokeStyle = 'rgba(255,140,40,0.55)'; g.lineWidth = 1;
        const sy = H - done * fh - 10;
        for (let y = sy; y < H; y += 9) { g.beginPath(); g.moveTo(x0 - 4, y); g.lineTo(x0 + bw + 4, y); g.stroke(); }
      });
      x += bw + 30 + R() * 50;
    }
    const cr = [[180, 190, 160, 40], [700, 200, 140, 36]];
    cr.forEach(([cx, h, jl, cl]) => tile3(W, dx => crane(g, cx + dx, H, h, jl, cl, rng(cx))));
    return;
  }
  // 가까이: 공사장 가림막 + 흙더미 + 현장 사무실 컨테이너
  tile3(W, dx => {
    // 흙더미
    for (let k = 0; k < 4; k++) {
      const mx = dx + 60 + k * 260, mw = 160;
      const gr = g.createLinearGradient(0, H - 60, 0, H);
      gr.addColorStop(0, '#c08a4e'); gr.addColorStop(1, '#8a5a2b');
      g.fillStyle = gr; g.beginPath(); g.moveTo(mx, H); g.quadraticCurveTo(mx + mw / 2, H - 90, mx + mw, H); g.fill();
    }
    // 현장 사무실
    [[300, '#2f7dd1'], [820, '#2fa36b']].forEach(([cx, col]) => {
      g.fillStyle = col; g.fillRect(dx + cx, H - 78, 110, 46);
      g.fillStyle = 'rgba(0,0,0,0.15)'; for (let x = dx + cx; x < dx + cx + 110; x += 8) g.fillRect(x, H - 78, 2, 46);
      g.fillStyle = '#cfe6ff'; g.fillRect(dx + cx + 14, H - 68, 26, 16); g.fillRect(dx + cx + 70, H - 68, 26, 16);
      if (dx === 0) { lights.push([cx + 14, H - 68, 26, 16, 0.9]); lights.push([cx + 70, H - 68, 26, 16, 0.9]); }
    });
    // 가림막 (노랑·검정 줄 띠 + 흰 판)
    for (let x = dx; x < dx + W; x += 64) {
      g.fillStyle = '#f4f6f8'; g.fillRect(x + 1, H - 34, 62, 34);
      g.fillStyle = '#2f7dd1'; g.fillRect(x + 1, H - 34, 62, 6);
      g.fillStyle = '#9aa3ad'; g.fillRect(x, H - 38, 3, 38);
    }
  });
}

function drawSnow(g, W, H, layer, R, lights) {
  if (layer === 0) {
    // 눈 덮인 산
    tile3(W, dx => {
      const peaks = [[0, 150], [180, 190], [360, 140], [520, 200], [700, 160], [880, 185], [1024, 150]];
      peaks.forEach(([px, ph], i) => {
        const x = px + dx, w = 230 + (i % 3) * 40, top = H - ph;
        g.fillStyle = '#8fa8c8';
        g.beginPath(); g.moveTo(x - w / 2, H); g.lineTo(x, top); g.lineTo(x + w / 2, H); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(x - w * 0.16, top + ph * 0.3); g.lineTo(x, top); g.lineTo(x + w * 0.16, top + ph * 0.3);
        for (let k = 3; k >= 0; k--) g.lineTo(x - w * 0.16 + k * w * 0.08, top + ph * (0.3 + (k % 2) * 0.06));
        g.fill();
      });
    });
    return;
  }
  // 가까이: 눈 지붕 집 + 눈 쌓인 전나무
  tile3(W, dx => {
    const R2 = rng(77);
    for (let x = 20; x < W; x += 150) {
      const x0 = x + dx;
      if ((x / 150) % 2 === 0) {
        const cols = ['#d9634a', '#e0b34a', '#6aa0d8', '#9c6ad8'];
        const col = cols[Math.floor(R2() * cols.length)];
        g.fillStyle = col; g.fillRect(x0, H - 62, 84, 62);
        // 지붕 + 두꺼운 눈
        g.fillStyle = '#7a4a34';
        g.beginPath(); g.moveTo(x0 - 10, H - 60); g.lineTo(x0 + 42, H - 104); g.lineTo(x0 + 94, H - 60); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.moveTo(x0 - 14, H - 58); g.lineTo(x0 + 42, H - 110); g.lineTo(x0 + 98, H - 58);
        g.quadraticCurveTo(x0 + 70, H - 50, x0 + 42, H - 56); g.quadraticCurveTo(x0 + 14, H - 50, x0 - 14, H - 58); g.fill();
        // 굴뚝
        g.fillStyle = '#6b4a3a'; g.fillRect(x0 + 62, H - 100, 10, 22);
        g.fillStyle = '#ffffff'; g.fillRect(x0 + 60, H - 104, 14, 6);
        // 창문
        g.fillStyle = '#ffe9a8'; g.fillRect(x0 + 14, H - 44, 18, 16); g.fillRect(x0 + 52, H - 44, 18, 16);
        if (dx === 0) { lights.push([x0 + 14, H - 44, 18, 16, 1]); lights.push([x0 + 52, H - 44, 18, 16, 1]); }
      } else {
        for (let t = 0; t < 2; t++) {
          const tx = x0 + 20 + t * 48, th = 70 + R2() * 40;
          g.fillStyle = '#5a3a24'; g.fillRect(tx - 3, H - 14, 6, 14);
          for (let k = 0; k < 3; k++) {
            const y = H - 14 - k * th / 3.4, w = 30 - k * 7;
            g.fillStyle = '#2f6b45';
            g.beginPath(); g.moveTo(tx - w, y); g.lineTo(tx, y - th / 2.6); g.lineTo(tx + w, y); g.fill();
            g.fillStyle = '#ffffff';
            g.beginPath(); g.moveTo(tx - w * 0.55, y - th / 2.6 * 0.45); g.lineTo(tx, y - th / 2.6); g.lineTo(tx + w * 0.55, y - th / 2.6 * 0.45);
            g.quadraticCurveTo(tx, y - th / 2.6 * 0.3, tx - w * 0.55, y - th / 2.6 * 0.45); g.fill();
          }
        }
      }
    }
    // 눈 언덕
    g.fillStyle = '#f4f8ff';
    g.beginPath(); g.moveTo(dx, H);
    for (let x = 0; x <= W; x += 64) g.quadraticCurveTo(dx + x + 32, H - 16, dx + x + 64, H);
    g.fill();
  });
}

// ── 땅 (세로 그라데이션 띠) ─────────────────────────────────
const GROUND = {
  fire: ['#c4c8ce', '#a9aeb6', '#8a9099'],
  build: ['#c99a5b', '#a8763d', '#7d5528'],
  snow: ['#f4f8ff', '#dce7f5', '#bccde4'],
  ...GROUND6,
};
const _ground = {};
export function placeGround(placeId, ti) {
  const key = `${placeId}:${ti}`;
  if (_ground[key]) return _ground[key];
  const c = GROUND[placeId];
  const tex = bake(8, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, c[0]); gr.addColorStop(0.35, c[1]); gr.addColorStop(1, c[2]);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 512);
    for (let y = 30, i = 0; y < 512; i++) {
      const hh = 14 + i * 5;
      g.fillStyle = GROUND6[placeId] ? (i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)') : placeId === 'build' ? (i % 2 ? 'rgba(60,30,0,0.08)' : 'rgba(255,230,180,0.06)')
        : placeId === 'fire' ? (i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)')
          : (i % 2 ? 'rgba(120,150,200,0.06)' : 'rgba(255,255,255,0.2)');
      g.fillRect(0, y, 8, hh);
      if (placeId === 'fire') { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, 8, 1); }
      y += hh;
    }
    shadeAll(g, 8, 512, ti);
  }, 1);
  _ground[key] = tex;
  return tex;
}

// ── 주차장 광장 꾸미기 (lot.js에서 사용) ─────────────────────
const PLAZA = {
  fire: { fill: ['#d3d7dd', '#b6bcc4'], edge: '#c9392f', edge2: '#ffffff' },
  build: { fill: ['#c8995a', '#a8763d'], edge: '#ff8a1f', edge2: '#ffffff' },
  snow: { fill: ['#f7faff', '#dfe9f6'], edge: '#ffffff', edge2: '#cfdcee', border: 'snow' },
  ...PLAZA6,
};
export function plazaStyle(placeId) { return PLAZA[placeId] || null; }

function darken(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), g = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}
/** 시간대에 맞게 어둡게 (0=낮 1=저녁 2=밤) */
export function tod(hex, ti) { return ti === 0 ? hex : darken(hex, ti === 1 ? 0.78 : 0.48); }

export function hydrant(g, x, y, r) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d8312a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#a3221d'; g.fillRect(x - r * 1.3, y - r * 0.28, r * 2.6, r * 0.56);
  g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(x, y, r * 0.45, 0, Math.PI * 2); g.fill();
}

export function cone(g, x, y, r) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2b2b2b'; g.fillRect(x - r, y - r, r * 2, r * 2);
  g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(x, y, r * 0.85, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(x, y, r * 0.55, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ff9a4a'; g.beginPath(); g.arc(x, y, r * 0.28, 0, Math.PI * 2); g.fill();
}

export function barrel(g, x, y, r) {
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.25; g.beginPath(); g.arc(x, y, r * 0.66, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#c75a10'; g.beginPath(); g.arc(x, y, r * 0.3, 0, Math.PI * 2); g.fill();
}

export function dirtPile(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  gr.addColorStop(0, '#d4a46a'); gr.addColorStop(1, '#8a5a2b');
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(x + 3, y + 4, r, r * 0.85, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2); g.fill();
}

export function snowPine(g, x, y, r, R) {
  g.fillStyle = 'rgba(40,60,100,0.25)'; g.beginPath(); g.ellipse(x + r * 0.3, y + r * 0.4, r, r * 0.9, 0, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 3; k++) {
    const rr2 = r * (1 - k * 0.28);
    g.fillStyle = k === 0 ? '#2b6142' : k === 1 ? '#337650' : '#3d8a5d';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + k * 0.3, rad = i % 2 ? rr2 * 0.62 : rr2;
      g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 7; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.75;
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.12 + R() * 0.1), 0, Math.PI * 2); g.fill();
  }
}

export function snowman(g, x, y, r) {
  g.fillStyle = 'rgba(40,60,100,0.25)'; g.beginPath(); g.ellipse(x + 3, y + 5, r, r * 0.9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9d6ea'; g.lineWidth = 1.5; g.stroke();
  g.beginPath(); g.arc(x, y, r * 0.6, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
  g.fillStyle = '#2b2b2b';
  g.beginPath(); g.arc(x - r * 0.2, y - r * 0.12, r * 0.08, 0, Math.PI * 2); g.arc(x + r * 0.2, y - r * 0.12, r * 0.08, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.45, y + r * 0.1); g.lineTo(x, y + r * 0.16); g.fill();
  g.fillStyle = '#e84a5f'; g.fillRect(x - r * 0.62, y + r * 0.38, r * 1.24, r * 0.18);
}

