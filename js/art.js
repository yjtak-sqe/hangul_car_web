// 그래픽 자산: Canvas2D로 한 번 그려서 PixiJS 텍스처로 굽는다 (런타임 필터 없이 가볍게)
import { Texture, CanvasSource } from 'pixi.js';

export const RES = Math.min(window.devicePixelRatio || 1, 2);
export const FONT = '"Jua", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';

/** w×h(논리 픽셀) 캔버스에 draw(ctx,w,h)로 그린 뒤 텍스처로 반환 */
export function bake(w, h, draw, res = RES) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * res));
  c.height = Math.max(1, Math.ceil(h * res));
  const g = c.getContext('2d');
  g.scale(res, res);
  draw(g, w, h);
  return new Texture({ source: new CanvasSource({ resource: c, resolution: res }) });
}

// 결정적 난수 (매번 같은 도시/소음 모양)
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ── 테마 ────────────────────────────────────────────────────
export const THEMES = [
  {
    id: 'day', label: '낮',
    sky: [[0, '#2f7fd8'], [0.55, '#7cc0f0'], [1, '#d4efff']],
    ground: ['#8fd14f', '#5ea535', '#3f7d22'],
    cityFar: '#a9c9e6', cityNear: '#86aed3', windows: null,
    cloud: 0xffffff, haze: 0xffffff, hazeAlpha: 0.45,
    road: 0x50535a,
    text: 0xffffff, textStroke: 0x16306b, sub: 0xfffbe0,
    card: 'light',
  },
  {
    id: 'evening', label: '저녁',
    sky: [[0, '#1e0f45'], [0.45, '#7a2f73'], [0.8, '#e9685a'], [1, '#ffb15c']],
    ground: ['#4d7a34', '#2f5520', '#1b3512'],
    cityFar: '#6c3a6e', cityNear: '#43204a', windows: '#ffcf73',
    cloud: 0xffb4a6, haze: 0xff9a4a, hazeAlpha: 0.55,
    road: 0x3d3a45,
    text: 0xffffff, textStroke: 0x3a1250, sub: 0xffe2c4,
    card: 'light',
  },
  {
    id: 'night', label: '밤',
    sky: [[0, '#02040f'], [0.5, '#0a1640'], [1, '#1f3577']],
    ground: ['#173022', '#0d1f15', '#06110b'],
    cityFar: '#18285a', cityNear: '#0d1636', windows: '#ffe28a',
    cloud: null, haze: 0x5d7cff, hazeAlpha: 0.25,
    road: 0x22252d,
    text: 0xdcecff, textStroke: 0x0a1640, sub: 0x9fc2ff,
    card: 'dark',
  },
];

// ── 공용 작은 텍스처 ─────────────────────────────────────────
export const TEX = {};

export function makeCommonTextures() {
  TEX.glow = bake(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }, 1);

  TEX.dot = bake(16, 16, (g) => {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(8, 8, 7, 0, Math.PI * 2); g.fill();
  }, 2);

  TEX.star = bake(64, 64, (g) => {
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 30 : 12.5;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      g.lineTo(32 + r * Math.cos(a), 33 + r * Math.sin(a));
    }
    g.closePath(); g.fill();
  }, 2);

  TEX.sparkle = bake(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.2, 'rgba(255,255,255,0.6)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(32, 0); g.quadraticCurveTo(35, 29, 64, 32); g.quadraticCurveTo(35, 35, 32, 64);
    g.quadraticCurveTo(29, 35, 0, 32); g.quadraticCurveTo(29, 29, 32, 0);
    g.fill();
  }, 2);

  TEX.confetti = bake(12, 20, (g) => { g.fillStyle = '#fff'; rr(g, 0, 0, 12, 20, 3); g.fill(); }, 2);

  TEX.heart = bake(48, 44, (g) => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(24, 42);
    g.bezierCurveTo(-8, 20, 6, -6, 24, 10);
    g.bezierCurveTo(42, -6, 56, 20, 24, 42);
    g.fill();
  }, 2);

  // 하늘/땅 그라데이션 띠는 테마별로
  TEX.sky = THEMES.map(t => bake(4, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    t.sky.forEach(([o, c]) => gr.addColorStop(o, c));
    g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  }, 1));

  TEX.ground = THEMES.map(t => bake(8, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, t.ground[0]); gr.addColorStop(0.35, t.ground[1]); gr.addColorStop(1, t.ground[2]);
    g.fillStyle = gr; g.fillRect(0, 0, 8, 512);
    // 잔디 깎은 줄무늬
    for (let y = 30, i = 0; y < 512; i++) {
      const hh = 14 + i * 5;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.05)';
      g.fillRect(0, y, 8, hh);
      y += hh;
    }
  }, 1));

  TEX.cloud = [0, 1, 2].map(seed => bake(260, 120, (g) => {
    const R = rng(seed * 97 + 5);
    const puffs = [];
    const n = 5 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const x = 40 + (i / (n - 1)) * 180 + (R() - 0.5) * 20;
      const r = 26 + R() * 22 - Math.abs(i - (n - 1) / 2) * 4;
      puffs.push([x, 82 - r * 0.6, r]);
    }
    g.save();
    g.shadowColor = 'rgba(40,60,120,0.25)'; g.shadowBlur = 14; g.shadowOffsetY = 6;
    g.fillStyle = '#e9f1fb';
    g.beginPath();
    puffs.forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2); });
    g.rect(40, 70, 180, 26);
    g.fill();
    g.restore();
    // 윗면 하이라이트
    g.fillStyle = '#ffffff';
    g.beginPath();
    puffs.forEach(([x, y, r]) => { g.moveTo(x + r * 0.9, y - r * 0.1); g.arc(x, y - r * 0.1, r * 0.9, 0, Math.PI * 2); });
    g.fill();
  }));

  TEX.sun = bake(120, 120, (g) => {
    const gr = g.createRadialGradient(48, 46, 4, 60, 60, 56);
    gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.55, '#ffe066'); gr.addColorStop(1, '#ffb52e');
    g.fillStyle = gr; g.beginPath(); g.arc(60, 60, 56, 0, Math.PI * 2); g.fill();
  });

  TEX.sunset = bake(160, 160, (g) => {
    const gr = g.createRadialGradient(80, 70, 6, 80, 80, 78);
    gr.addColorStop(0, '#fff1c2'); gr.addColorStop(0.45, '#ffa64d'); gr.addColorStop(1, '#ff4f3a');
    g.fillStyle = gr; g.beginPath(); g.arc(80, 80, 78, 0, Math.PI * 2); g.fill();
  });

  TEX.moon = bake(120, 120, (g) => {
    const gr = g.createRadialGradient(46, 44, 4, 60, 60, 54);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfdcff');
    g.fillStyle = gr; g.beginPath(); g.arc(60, 60, 54, 0, Math.PI * 2); g.fill();
    // 분화구
    g.fillStyle = 'rgba(150,170,220,0.35)';
    [[44, 70, 9], [72, 42, 7], [76, 78, 5], [54, 40, 4]].forEach(([x, y, r]) => {
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    });
    // 초승달 그림자
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.92)';
    g.beginPath(); g.arc(86, 46, 50, 0, Math.PI * 2); g.fill();
  });

  TEX.skyline = THEMES.map((t, ti) => [0, 1].map(layer => bakeSkyline(t, layer, ti)));
}

function bakeSkyline(t, layer, ti) {
  const W = 1024, H = 220;
  return bake(W, H, (g) => {
    const R = rng(layer * 31 + 7);
    const color = layer === 0 ? t.cityFar : t.cityNear;
    let x = -20;
    const blds = [];
    while (x < W) {
      const bw = 40 + R() * (layer === 0 ? 70 : 90);
      const bh = (layer === 0 ? 90 : 50) + R() * (layer === 0 ? 120 : 110);
      blds.push([x, bw, bh, R()]);
      x += bw + R() * 8;
    }
    const drawB = (bx, bw, bh, k) => {
      g.fillStyle = color;
      const top = H - bh;
      g.fillRect(bx, top, bw, bh);
      if (k > 0.7) { g.fillRect(bx + bw * 0.4, top - 18, 4, 18); }         // 안테나
      if (k < 0.25) { g.beginPath(); g.moveTo(bx, top); g.lineTo(bx + bw / 2, top - 22); g.lineTo(bx + bw, top); g.fill(); }
      if (t.windows) {
        const R2 = rng(Math.floor(bx * 13 + bh));
        for (let wy = top + 12; wy < H - 10; wy += 16) {
          for (let wx = bx + 8; wx < bx + bw - 10; wx += 13) {
            const on = R2() < (ti === 2 ? 0.42 : 0.28);
            if (!on) continue;
            g.fillStyle = t.windows;
            g.globalAlpha = 0.5 + R2() * 0.5;
            g.fillRect(wx, wy, 6, 8);
            g.globalAlpha = 1;
          }
        }
      } else {
        g.fillStyle = 'rgba(255,255,255,0.18)';
        for (let wy = top + 12; wy < H - 10; wy += 16)
          for (let wx = bx + 8; wx < bx + bw - 10; wx += 13) g.fillRect(wx, wy, 6, 8);
      }
    };
    // 가로로 이어 붙여도 끊기지 않도록 양 끝에 한 번 더 그림
    blds.forEach(([bx, bw, bh, k]) => { drawB(bx, bw, bh, k); drawB(bx - W, bw, bh, k); drawB(bx + W, bw, bh, k); });
  }, 1);
}

// ── 주차장 (사각형) ─────────────────────────────────────────
export function bakeLotRect(w, h, theme) {
  const m = 30;  // 그림자 여백
  const tex = bake(w + m * 2, h + m * 2, (g) => {
    const x = m, y = m, r = 26;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 26; g.shadowOffsetY = 12;
    rr(g, x, y, w, h, r); g.fillStyle = '#3a3c41'; g.fill();
    g.restore();
    // 연석 (밝은 테두리)
    rr(g, x, y, w, h, r);
    g.lineWidth = 6; g.strokeStyle = theme.id === 'night' ? '#5a5f6b' : '#c9ccd2'; g.stroke();
    // 아스팔트 그라데이션
    rr(g, x + 5, y + 5, w - 10, h - 10, r - 4);
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#4a4d54'); gr.addColorStop(1, '#33353a');
    g.fillStyle = gr; g.fill();
    g.save(); rr(g, x + 5, y + 5, w - 10, h - 10, r - 4); g.clip();
    asphaltNoise(g, x, y, w, h);
    // 안쪽 점선
    g.setLineDash([14, 10]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.18)';
    rr(g, x + 14, y + 14, w - 28, h - 28, r - 10); g.stroke();
    g.restore();
  });
  return { tex, m };
}

// ── 주차장 (원형, ㅇ) ───────────────────────────────────────
export function bakeLotRing(outerR, innerR, theme) {
  const m = 30, S = outerR * 2 + m * 2, c = S / 2;
  const tex = bake(S, S, (g) => {
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 26; g.shadowOffsetY = 12;
    g.beginPath(); g.arc(c, c, outerR, 0, Math.PI * 2); g.fillStyle = '#3a3c41'; g.fill();
    g.restore();
    g.beginPath(); g.arc(c, c, outerR, 0, Math.PI * 2);
    g.lineWidth = 6; g.strokeStyle = theme.id === 'night' ? '#5a5f6b' : '#c9ccd2'; g.stroke();
    g.beginPath(); g.arc(c, c, outerR - 5, 0, Math.PI * 2);
    const gr = g.createLinearGradient(0, c - outerR, 0, c + outerR);
    gr.addColorStop(0, '#4a4d54'); gr.addColorStop(1, '#33353a');
    g.fillStyle = gr; g.fill();
    g.save(); g.beginPath(); g.arc(c, c, outerR - 5, 0, Math.PI * 2); g.clip();
    asphaltNoise(g, c - outerR, c - outerR, outerR * 2, outerR * 2);
    g.restore();
    // 가운데 잔디 섬
    if (innerR > 20) {
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
      g.beginPath(); g.arc(c, c, innerR, 0, Math.PI * 2); g.fillStyle = '#d9dce1'; g.fill();
      g.restore();
      g.beginPath(); g.arc(c, c, innerR - 6, 0, Math.PI * 2);
      const gg = g.createRadialGradient(c - innerR * 0.3, c - innerR * 0.3, 4, c, c, innerR);
      gg.addColorStop(0, theme.ground[0]); gg.addColorStop(1, theme.ground[2]);
      g.fillStyle = gg; g.fill();
      // 꽃
      const R = rng(11);
      const cols = ['#ff7eb6', '#ffd24d', '#ffffff', '#9ad0ff', '#ff9e5e'];
      for (let i = 0; i < 26; i++) {
        const a = R() * Math.PI * 2, d = (0.35 + R() * 0.55) * (innerR - 14);
        const fx = c + Math.cos(a) * d, fy = c + Math.sin(a) * d;
        g.fillStyle = cols[i % cols.length];
        for (let p = 0; p < 5; p++) {
          const pa = p * Math.PI * 2 / 5;
          g.beginPath(); g.arc(fx + Math.cos(pa) * 3.2, fy + Math.sin(pa) * 3.2, 2.6, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#ffe36b'; g.beginPath(); g.arc(fx, fy, 1.8, 0, Math.PI * 2); g.fill();
      }
      // 나무
      const tr = Math.min(34, innerR * 0.38);
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 12; g.shadowOffsetX = 6; g.shadowOffsetY = 8;
      [[0, 0, 1], [-0.55, 0.25, 0.7], [0.5, 0.3, 0.72], [0.05, -0.45, 0.7]].forEach(([dx, dy, k]) => {
        const tg = g.createRadialGradient(c + dx * tr - tr * 0.3, c + dy * tr - tr * 0.35, 2, c + dx * tr, c + dy * tr, tr * k);
        tg.addColorStop(0, '#7fd35c'); tg.addColorStop(1, '#2f7a2a');
        g.fillStyle = tg; g.beginPath(); g.arc(c + dx * tr, c + dy * tr, tr * k, 0, Math.PI * 2); g.fill();
      });
      g.restore();
    }
  });
  return { tex, m };
}

function asphaltNoise(g, x, y, w, h) {
  const R = rng(Math.floor(w * 7 + h));
  const n = Math.floor((w * h) / 90);
  for (let i = 0; i < n; i++) {
    const px = x + R() * w, py = y + R() * h;
    const v = R();
    g.fillStyle = v < 0.5 ? `rgba(255,255,255,${0.03 + R() * 0.06})` : `rgba(0,0,0,${0.05 + R() * 0.1})`;
    g.fillRect(px, py, 1 + R() * 2, 1 + R() * 2);
  }
  // 얼룩
  for (let i = 0; i < 6; i++) {
    const px = x + R() * w, py = y + R() * h, r = 30 + R() * 60;
    const gr = g.createRadialGradient(px, py, 0, px, py, r);
    gr.addColorStop(0, 'rgba(0,0,0,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

// ── 장난감 통 (나무 상자) ───────────────────────────────────
export function bakeToyBox(w, h) {
  const m = 24;
  const tex = bake(w + m * 2, h + m * 2, (g) => {
    const x = m, y = m, r = 22;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 22; g.shadowOffsetY = 12;
    rr(g, x, y, w, h, r); g.fillStyle = '#6b3f22'; g.fill();
    g.restore();
    // 바깥 프레임 그라데이션
    rr(g, x, y, w, h, r);
    const fg = g.createLinearGradient(x, 0, x + w, 0);
    fg.addColorStop(0, '#8a542e'); fg.addColorStop(0.5, '#a56a3b'); fg.addColorStop(1, '#7a4826');
    g.fillStyle = fg; g.fill();
    // 안쪽 판자
    const ix = x + 12, iy = y + 12, iw = w - 24, ih = h - 24;
    g.save(); rr(g, ix, iy, iw, ih, 14); g.clip();
    const plank = 46;
    for (let py = iy, i = 0; py < iy + ih; py += plank, i++) {
      const pg = g.createLinearGradient(0, py, 0, py + plank);
      const base = i % 2 ? ['#d8a56c', '#c58d55'] : ['#e2b47c', '#cf9a60'];
      pg.addColorStop(0, base[0]); pg.addColorStop(1, base[1]);
      g.fillStyle = pg; g.fillRect(ix, py, iw, plank);
      g.fillStyle = 'rgba(80,40,10,0.35)'; g.fillRect(ix, py + plank - 2, iw, 2);
      // 나뭇결
      const R = rng(i * 17 + 3);
      g.strokeStyle = 'rgba(120,70,30,0.18)'; g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const gy = py + 8 + R() * (plank - 16);
        g.beginPath(); g.moveTo(ix, gy);
        g.bezierCurveTo(ix + iw * 0.3, gy + (R() - 0.5) * 8, ix + iw * 0.7, gy + (R() - 0.5) * 8, ix + iw, gy);
        g.stroke();
      }
    }
    // 안쪽 그림자 (깊이감)
    const sh = g.createLinearGradient(0, iy, 0, iy + 40);
    sh.addColorStop(0, 'rgba(60,25,5,0.45)'); sh.addColorStop(1, 'rgba(60,25,5,0)');
    g.fillStyle = sh; g.fillRect(ix, iy, iw, 40);
    g.restore();
    rr(g, ix, iy, iw, ih, 14); g.lineWidth = 3; g.strokeStyle = 'rgba(70,35,10,0.6)'; g.stroke();
    // 못
    g.fillStyle = '#5a3418';
    [[x + 6, y + 6], [x + w - 6, y + 6], [x + 6, y + h - 6], [x + w - 6, y + h - 6]].forEach(([nx, ny]) => {
      g.beginPath(); g.arc(nx, ny, 3, 0, Math.PI * 2); g.fill();
    });
  });
  return { tex, m };
}

// ── 둥근 판 (카드, 패널, 버튼) ──────────────────────────────
const _cache = new Map();

/** 광택 있는 그라데이션 둥근 판. top/bottom 색, 테두리, 그림자 */
export function bakePanel(w, h, { r = 20, top = '#ffffff', bottom = '#e9f0ff', border = null, borderW = 0,
  shadow = 0.35, shadowY = 8, blur = 18, gloss = 0.35, key = null } = {}) {
  const k = key || [w, h, r, top, bottom, border, borderW, shadow, shadowY, blur, gloss].join('|');
  if (_cache.has(k)) return _cache.get(k);
  const m = blur + Math.abs(shadowY) + 4;
  const tex = bake(w + m * 2, h + m * 2, (g) => {
    const x = m, y = m;
    if (shadow > 0) {
      g.save();
      g.shadowColor = `rgba(0,0,0,${shadow})`; g.shadowBlur = blur; g.shadowOffsetY = shadowY;
      rr(g, x, y, w, h, r); g.fillStyle = bottom; g.fill();
      g.restore();
    }
    rr(g, x, y, w, h, r);
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fill();
    if (gloss > 0) {
      g.save(); rr(g, x, y, w, h, r); g.clip();
      const gl = g.createLinearGradient(0, y, 0, y + h * 0.55);
      gl.addColorStop(0, `rgba(255,255,255,${gloss})`); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl;
      rr(g, x + 3, y + 3, w - 6, h * 0.5, Math.max(2, r - 3)); g.fill();
      g.restore();
    }
    if (border && borderW) {
      rr(g, x + borderW / 2, y + borderW / 2, w - borderW, h - borderW, Math.max(1, r - borderW / 2));
      g.lineWidth = borderW; g.strokeStyle = border; g.stroke();
    }
  });
  const out = { tex, m };
  _cache.set(k, out);
  return out;
}

// ── 자동차 (원본 SVG 그대로) ────────────────────────────────
function makeCarSVG(b1, b2, r1, r2, extras = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="58" height="126" viewBox="0 0 58 126">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${b1}"/><stop offset="12%" stop-color="${b2}"/>
      <stop offset="30%" stop-color="${b2}"/><stop offset="52%" stop-color="${b2}"/>
      <stop offset="78%" stop-color="${b1}"/><stop offset="100%" stop-color="${b1}"/>
    </linearGradient>
    <linearGradient id="rg" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0%" stop-color="${r1}"/><stop offset="35%" stop-color="${r1}"/>
      <stop offset="70%" stop-color="${r2}"/><stop offset="100%" stop-color="${r2}"/>
    </linearGradient>
    <linearGradient id="sg" x1="0.15" y1="0" x2="0.55" y2="1">
      <stop offset="0%" stop-color="white" stop-opacity="0.72"/>
      <stop offset="55%" stop-color="white" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="gg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#c8e8f8" stop-opacity="0.92"/>
      <stop offset="50%" stop-color="#78b8e8" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#4888c0" stop-opacity="0.85"/>
    </linearGradient>
    <linearGradient id="gh" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0%" stop-color="white" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="tg" cx="38%" cy="32%" r="62%">
      <stop offset="0%" stop-color="#555"/><stop offset="100%" stop-color="#111"/>
    </radialGradient>
    <radialGradient id="rimg" cx="35%" cy="30%" r="65%">
      <stop offset="0%" stop-color="#ececec"/><stop offset="55%" stop-color="#b8b8b8"/>
      <stop offset="100%" stop-color="#787878"/>
    </radialGradient>
    <filter id="bs" x="-15%" y="-8%" width="130%" height="120%">
      <feDropShadow dx="2" dy="3" stdDeviation="3" flood-opacity="0.42"/>
    </filter>
    <filter id="rs" x="-15%" y="-10%" width="130%" height="125%">
      <feDropShadow dx="1" dy="2" stdDeviation="2.5" flood-opacity="0.30"/>
    </filter>
  </defs>
  <rect x="0" y="14" width="13" height="26" rx="6" fill="url(#tg)"/>
  <rect x="45" y="14" width="13" height="26" rx="6" fill="url(#tg)"/>
  <rect x="0" y="86" width="13" height="26" rx="6" fill="url(#tg)"/>
  <rect x="45" y="86" width="13" height="26" rx="6" fill="url(#tg)"/>
  <circle cx="6.5" cy="27" r="6.5" fill="url(#rimg)"/><circle cx="51.5" cy="27" r="6.5" fill="url(#rimg)"/>
  <circle cx="6.5" cy="99" r="6.5" fill="url(#rimg)"/><circle cx="51.5" cy="99" r="6.5" fill="url(#rimg)"/>
  <circle cx="6.5" cy="27" r="2.8" fill="#f0f0f0"/><circle cx="51.5" cy="27" r="2.8" fill="#f0f0f0"/>
  <circle cx="6.5" cy="99" r="2.8" fill="#f0f0f0"/><circle cx="51.5" cy="99" r="2.8" fill="#f0f0f0"/>
  <rect x="5" y="10" width="48" height="106" rx="11" fill="url(#bg)" filter="url(#bs)"/>
  <rect x="5" y="10" width="48" height="106" rx="11" fill="none" stroke="rgba(0,0,0,0.18)" stroke-width="1.2"/>
  <rect x="8" y="12" width="42" height="22" rx="8" fill="rgba(0,0,0,0.09)"/>
  <rect x="12" y="14" width="34" height="4" rx="2" fill="rgba(255,255,255,0.25)"/>
  <rect x="8" y="92" width="42" height="22" rx="8" fill="rgba(0,0,0,0.09)"/>
  <rect x="12" y="95" width="20" height="4" rx="2" fill="rgba(255,255,255,0.22)"/>
  <rect x="13" y="19" width="32" height="17" rx="5" fill="url(#gg)"/>
  <rect x="14" y="20" width="18" height="8" rx="3" fill="url(#gh)"/>
  <line x1="15" y1="34" x2="43" y2="34" stroke="rgba(0,0,0,0.25)" stroke-width="1"/>
  <rect x="12" y="37" width="34" height="52" rx="8" fill="url(#rg)" filter="url(#rs)"/>
  <rect x="12" y="37" width="34" height="52" rx="8" fill="none" stroke="rgba(0,0,0,0.13)" stroke-width="1.3"/>
  <ellipse cx="22" cy="45" rx="9" ry="6" fill="rgba(255,255,255,0.38)"/>
  <line x1="7" y1="65" x2="51" y2="65" stroke="rgba(0,0,0,0.16)" stroke-width="1.4"/>
  <rect x="6" y="54" width="5" height="2.5" rx="1.2" fill="rgba(0,0,0,0.22)"/>
  <rect x="47" y="54" width="5" height="2.5" rx="1.2" fill="rgba(0,0,0,0.22)"/>
  <rect x="6" y="71" width="5" height="2.5" rx="1.2" fill="rgba(0,0,0,0.22)"/>
  <rect x="47" y="71" width="5" height="2.5" rx="1.2" fill="rgba(0,0,0,0.22)"/>
  <rect x="13" y="90" width="32" height="17" rx="5" fill="url(#gg)"/>
  <rect x="14" y="91" width="18" height="8" rx="3" fill="url(#gh)"/>
  <line x1="15" y1="97" x2="43" y2="97" stroke="rgba(0,0,0,0.25)" stroke-width="1"/>
  <rect x="7" y="11" width="12" height="9" rx="3" fill="#ffcccc"/>
  <rect x="39" y="11" width="12" height="9" rx="3" fill="#ffcccc"/>
  <rect x="8" y="12" width="6" height="4" rx="2" fill="rgba(255,255,255,0.65)"/>
  <rect x="40" y="12" width="6" height="4" rx="2" fill="rgba(255,255,255,0.65)"/>
  <rect x="7" y="106" width="12" height="9" rx="3" fill="#fffacc"/>
  <rect x="39" y="106" width="12" height="9" rx="3" fill="#fffacc"/>
  <rect x="8" y="107" width="7" height="4" rx="2" fill="rgba(255,255,255,0.80)"/>
  <rect x="40" y="107" width="7" height="4" rx="2" fill="rgba(255,255,255,0.80)"/>
  <rect x="5" y="10" width="48" height="106" rx="11" fill="url(#sg)"/>
${extras}</svg>`;
}

const POLICE = `
  <rect x="5" y="60" width="48" height="5" rx="2" fill="#1565C0" opacity="0.88"/>
  <rect x="5" y="64" width="48" height="2" rx="1" fill="#0D47A1" opacity="0.5"/>
  <rect x="15" y="38" width="28" height="9" rx="3" fill="#1a1a1a"/>
  <rect x="16" y="39" width="12" height="7" rx="2" fill="#F44336"/>
  <rect x="30" y="39" width="12" height="7" rx="2" fill="#1565C0"/>`;
const TAXI = `
  <rect x="5" y="60" width="48" height="6" rx="1" fill="#fff" opacity="0.75"/>
  <rect x="5" y="60" width="6" height="6" fill="#111"/><rect x="17" y="60" width="6" height="6" fill="#111"/>
  <rect x="29" y="60" width="6" height="6" fill="#111"/><rect x="41" y="60" width="6" height="6" fill="#111"/>
  <rect x="18" y="37" width="22" height="10" rx="3" fill="#e65100"/>
  <rect x="20" y="39" width="18" height="6" rx="2" fill="#ff6d00"/>`;
const FIRE = `
  <rect x="5" y="57" width="48" height="5" rx="2" fill="#FDD835" opacity="0.92"/>
  <path d="M14,50 Q29,46 44,50" fill="none" stroke="#8D6E63" stroke-width="5" stroke-linecap="round"/>
  <path d="M14,50 Q29,46 44,50" fill="none" stroke="#5D4037" stroke-width="2" stroke-linecap="round" stroke-dasharray="3,3"/>`;
const AMBULANCE = `
  <rect x="5" y="58" width="48" height="5" rx="2" fill="#D32F2F" opacity="0.88"/>
  <rect x="20" y="44" width="18" height="15" rx="3" fill="rgba(255,255,255,0.55)"/>
  <rect x="24" y="50" width="10" height="3" rx="1" fill="#D32F2F"/>
  <rect x="27" y="47" width="4" height="9" rx="1" fill="#D32F2F"/>`;
const SUV = `<rect x="5" y="36" width="48" height="54" rx="7" fill="rgba(0,0,0,0.08)"/>`;

export const CAR_TYPES = [
  { id: 'police', svg: makeCarSVG('#b8b8b8', '#f8f8f8', '#e0e0e0', '#b0b0b0', POLICE), siren: true },
  { id: 'taxi', svg: makeCarSVG('#b8870a', '#FFD740', '#FFC400', '#b07800', TAXI) },
  { id: 'fire', svg: makeCarSVG('#8B0000', '#EF5350', '#E53935', '#7B0000', FIRE) },
  { id: 'ambulance', svg: makeCarSVG('#b0c8d8', '#e8f4ff', '#f0f8ff', '#c0d8e8', AMBULANCE), siren: true },
  { id: 'red', svg: makeCarSVG('#7B0000', '#EF5350', '#E53935', '#8B1010') },
  { id: 'blue', svg: makeCarSVG('#0D2B6B', '#42A5F5', '#2196F3', '#0D4080') },
  { id: 'green', svg: makeCarSVG('#1B4020', '#66BB6A', '#4CAF50', '#2A6030') },
  { id: 'orange', svg: makeCarSVG('#8B2500', '#FF7043', '#FF5722', '#A03010') },
  { id: 'purple', svg: makeCarSVG('#350060', '#CE93D8', '#BA68C8', '#4A0070') },
  { id: 'teal', svg: makeCarSVG('#003530', '#4DB6AC', '#009688', '#005048') },
  { id: 'pink', svg: makeCarSVG('#7B0040', '#F48FB1', '#E91E63', '#8B0050') },
  { id: 'silver', svg: makeCarSVG('#484848', '#B0B0B0', '#C8C8C8', '#686868', SUV) },
];
export const CAR_IDS = CAR_TYPES.map(c => c.id);
export const CAR_TEX = {};

export async function makeCarTextures() {
  const scale = 3;  // 확대해도 선명하도록 3배 해상도로 굽기
  await Promise.all(CAR_TYPES.map(async ({ id, svg }) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 58 * scale; c.height = 126 * scale;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    CAR_TEX[id] = new Texture({ source: new CanvasSource({ resource: c, resolution: scale }) });
  }));
}
