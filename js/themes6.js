// 장소 테마 6종: 공항 · 항구 · 경찰서 · 바닷가 · 공룡 정글 · 우주 기지
// (places.js / lotdecor.js 에서 불러 씀) 모든 바닥 그림은 위에서 내려다본 모습,
// 아이들이 알아보기 쉬워야 하는 것(공룡·로켓·야자수 줄기 등)은 옆모습으로 그린다.

const TAU = Math.PI * 2;

export const PLACES6 = [
  { id: 'airport', name: '공항', icon: '✈️', bundle: 'airport', trail: 0x7fd3ff, car: 'tug:0' },
  { id: 'harbor', name: '항구', icon: '⚓', bundle: 'harbor', trail: 0x3fd0c9, car: 'container:0' },
  { id: 'police', name: '경찰서', icon: '🚓', bundle: 'police', trail: 0x4d8bff, car: 'police:0' },
  { id: 'beach', name: '바닷가', icon: '🏖️', bundle: 'camp', trail: 0x3fe0e8, car: 'surf:0' },
  { id: 'dino', name: '공룡 정글', icon: '🦖', bundle: 'dino', trail: 0x9be15d, car: 'dinotruck:0' },
  { id: 'space', name: '우주 기지', icon: '🚀', bundle: 'space', trail: 0xc39bff, car: 'rocketcar:0', night: true },
];

// 새 꾸러미 (vehicles.js BUNDLES에 추가)
export const BUNDLES6 = [
  { id: 'harbor', name: '부두의 일꾼들', types: ['container', 'reefer', 'semi', 'forklift', 'crane', 'tanker', 'carrier', 'logtruck', 'truck', 'coastguard', 'patrolship', 'cargoship', 'fireboat'] },
  { id: 'police', name: '삐뽀삐뽀 경찰서', types: ['police', 'policesuv', 'vanpolice', 'policebike', 'interceptor', 'swat', 'unmarked'] },
  { id: 'dino', name: '쿵쿵 공룡 탐험대', types: ['dinotruck', 'fossil', 'safari', 'jeep', 'monster', 'buggy', 'atv', 'animaltruck'] },
  { id: 'space', name: '슝슝 우주 탐험대', types: ['moonrover', 'rocketcar', 'shuttle', 'ufo', 'moonbuggy', 'spacebus', 'rockettruck', 'hovercar'] },
];

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function blob(g, x, y, rx, ry, a, fill) { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); }
function shadow(g, x, y, rx, ry, a = 0.25) { blob(g, x + 4, y + 5, rx, ry, 0, `rgba(0,0,0,${a})`); }
function rot(g, x, y, a, fn) { g.save(); g.translate(x, y); g.rotate(a); fn(); g.restore(); }
function tile3(W, fn) { [0, -W, W].forEach(dx => fn(dx)); }
function darken(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
}
const tod = (hex, ti) => (ti === 0 ? hex : darken(hex, ti === 1 ? 0.78 : 0.48));
function palm(g, x, base, h, R) {           // 옆에서 본 야자수
  g.strokeStyle = '#8a6237'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, base); g.quadraticCurveTo(x + 12, base - h * 0.5, x + 6, base - h); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 2;
  for (let y = base - 10; y > base - h; y -= 10) { g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 10, y); g.stroke(); }
  g.fillStyle = '#3f9a3a';
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    g.beginPath(); g.moveTo(x + 6, base - h);
    g.quadraticCurveTo(x + 6 + Math.cos(a) * 30, base - h + Math.sin(a) * 30 - 14, x + 6 + Math.cos(a) * 48, base - h + Math.sin(a) * 48 + 10);
    g.quadraticCurveTo(x + 6 + Math.cos(a) * 22, base - h + Math.sin(a) * 22, x + 6, base - h); g.fill();
  }
  g.fillStyle = '#6b4a2b'; g.beginPath(); g.arc(x + 4, base - h + 6, 4, 0, TAU); g.arc(x + 10, base - h + 7, 4, 0, TAU); g.fill();
}

// ═══════════════ 배경 풍경 ═══════════════
export const SKY6 = {
  airport(g, W, H, layer, R, lights) {
    if (layer === 0) {
      tile3(W, dx => {
        // 관제탑
        const tx = 260 + dx;
        g.fillStyle = '#c9d3df'; g.fillRect(tx - 10, H - 170, 20, 170);
        g.fillStyle = '#9fb2c6'; g.beginPath(); g.moveTo(tx - 34, H - 170); g.lineTo(tx + 34, H - 170); g.lineTo(tx + 26, H - 200); g.lineTo(tx - 26, H - 200); g.fill();
        g.fillStyle = '#5c8fc4'; g.fillRect(tx - 28, H - 196, 56, 18);
        g.fillStyle = '#7a8899'; g.fillRect(tx - 30, H - 206, 60, 6);
        g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(tx, H - 212, 4, 0, TAU); g.fill();
        if (dx === 0) lights.push([tx - 28, H - 196, 56, 18, 0.7]);
        // 터미널 (유리 지붕)
        const x0 = 420 + dx;
        g.fillStyle = '#d6dde6'; g.fillRect(x0, H - 70, 460, 70);
        g.fillStyle = '#7fb0dc'; g.fillRect(x0 + 10, H - 60, 440, 34);
        g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2;
        for (let x = x0 + 10; x < x0 + 450; x += 22) { g.beginPath(); g.moveTo(x, H - 60); g.lineTo(x, H - 26); g.stroke(); }
        g.fillStyle = '#b9c4d1'; g.beginPath(); g.moveTo(x0 - 10, H - 70); g.quadraticCurveTo(x0 + 230, H - 110, x0 + 470, H - 70); g.fill();
        if (dx === 0) for (let x = x0 + 14; x < x0 + 440; x += 22) if (R() < 0.6) lights.push([x, H - 56, 16, 26, 0.6]);
      });
      return;
    }
    tile3(W, dx => {
      // 격납고
      const hx = 40 + dx;
      g.fillStyle = '#a7b3c1'; g.beginPath(); g.moveTo(hx, H); g.lineTo(hx, H - 60); g.quadraticCurveTo(hx + 110, H - 120, hx + 220, H - 60); g.lineTo(hx + 220, H); g.fill();
      g.fillStyle = '#7d8a99'; g.fillRect(hx + 40, H - 54, 140, 54);
      g.strokeStyle = 'rgba(0,0,0,0.15)'; for (let x = hx + 40; x < hx + 180; x += 14) { g.beginPath(); g.moveTo(x, H - 54); g.lineTo(x, H); g.stroke(); }
      // 서 있는 비행기 꼬리 날개
      [[380, '#2f7dd1'], [640, '#e8483f'], [880, '#2ea35c']].forEach(([x, c]) => {
        g.fillStyle = '#eef2f6'; g.fillRect(x + dx - 70, H - 30, 150, 18);
        g.fillStyle = c; g.beginPath(); g.moveTo(x + dx + 40, H - 30); g.lineTo(x + dx + 70, H - 96); g.lineTo(x + dx + 92, H - 96); g.lineTo(x + dx + 80, H - 30); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + dx + 74, H - 70, 8, 0, TAU); g.fill();
      });
      // 철망 울타리
      g.strokeStyle = 'rgba(90,100,115,0.7)'; g.lineWidth = 1;
      for (let x = dx; x < dx + W; x += 8) { g.beginPath(); g.moveTo(x, H - 22); g.lineTo(x + 8, H); g.moveTo(x + 8, H - 22); g.lineTo(x, H); g.stroke(); }
      g.fillStyle = '#7d8a99'; for (let x = dx; x < dx + W; x += 64) g.fillRect(x, H - 26, 3, 26);
      if (dx === 0) for (let x = 0; x < W; x += 32) lights.push([x, H - 4, 4, 4, 1]);
    });
  },
  harbor(g, W, H, layer, R, lights) {
    if (layer === 0) {
      tile3(W, dx => {
        // 바다
        g.fillStyle = '#4a8fd0'; g.fillRect(dx, H - 60, W, 60);
        g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2;
        for (let i = 0; i < 20; i++) { const x = dx + (i * 53) % W, y = H - 50 + (i * 17) % 44; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.stroke(); }
        // 화물선
        const sx = 520 + dx;
        g.fillStyle = '#2b3f5c'; g.beginPath(); g.moveTo(sx, H - 60); g.lineTo(sx + 300, H - 60); g.lineTo(sx + 280, H - 34); g.lineTo(sx + 20, H - 34); g.fill();
        g.fillStyle = '#d8312a'; g.fillRect(sx + 20, H - 40, 260, 6);
        const cc = ['#e8483f', '#2f7dd1', '#2ea35c', '#f2b705', '#ff7a1a'];
        for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { g.fillStyle = cc[(i + j * 2) % 5]; g.fillRect(sx + 30 + i * 26, H - 76 - j * 14, 24, 13); }
        g.fillStyle = '#eef2f6'; g.fillRect(sx + 262, H - 104, 26, 44);
        if (dx === 0) lights.push([sx + 266, H - 98, 18, 6, 0.9]);
        // 컨테이너 크레인 (갠트리)
        [140, 330].forEach((cx, i) => {
          const x = cx + dx, c = i ? '#2f7dd1' : '#e8483f';
          g.strokeStyle = c; g.lineWidth = 5;
          g.beginPath(); g.moveTo(x, H - 60); g.lineTo(x + 10, H - 180); g.moveTo(x + 60, H - 60); g.lineTo(x + 50, H - 180); g.stroke();
          g.lineWidth = 6; g.beginPath(); g.moveTo(x - 40, H - 180); g.lineTo(x + 170, H - 180); g.stroke();
          g.lineWidth = 2; g.beginPath(); g.moveTo(x + 30, H - 200); g.lineTo(x - 40, H - 180); g.moveTo(x + 30, H - 200); g.lineTo(x + 170, H - 180); g.stroke();
          g.fillStyle = c; g.fillRect(x + 20, H - 205, 20, 10);
          g.strokeStyle = '#333'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 130, H - 180); g.lineTo(x + 130, H - 120); g.stroke();
          g.fillStyle = cc[i + 2]; g.fillRect(x + 118, H - 120, 24, 13);
        });
      });
      return;
    }
    tile3(W, dx => {
      const cc = ['#e8483f', '#2f7dd1', '#2ea35c', '#f2b705', '#ff7a1a', '#7b5cd6'];
      for (let x = 0; x < W; x += 70) {
        const n = 1 + Math.floor(R() * 3);
        for (let j = 0; j < n; j++) {
          const c = cc[Math.floor(R() * cc.length)];
          g.fillStyle = c; g.fillRect(x + dx + 2, H - 26 * (j + 1), 64, 24);
          g.fillStyle = 'rgba(0,0,0,0.15)'; for (let k = x + dx + 6; k < x + dx + 64; k += 6) g.fillRect(k, H - 26 * (j + 1) + 2, 2, 20);
        }
      }
      // 등대
      const lx = 480 + dx;
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(lx - 14, H); g.lineTo(lx - 9, H - 130); g.lineTo(lx + 9, H - 130); g.lineTo(lx + 14, H); g.fill();
      g.fillStyle = '#e8483f'; [H - 40, H - 90].forEach(y => g.fillRect(lx - 13, y, 26, 18));
      g.fillStyle = '#333'; g.fillRect(lx - 12, H - 150, 24, 20);
      g.fillStyle = '#ffe066'; g.fillRect(lx - 8, H - 146, 16, 12);
      g.fillStyle = '#e8483f'; g.beginPath(); g.moveTo(lx - 14, H - 150); g.lineTo(lx, H - 166); g.lineTo(lx + 14, H - 150); g.fill();
      if (dx === 0) lights.push([lx - 8, H - 146, 16, 12, 1]);
    });
  },
  police(g, W, H, layer, R, lights) {
    if (layer === 0) {
      let x = -20;
      while (x < W) {
        const bw = 40 + R() * 70, bh = 70 + R() * 100, bx = x;
        tile3(W, dx => {
          g.fillStyle = '#b4c0d6'; g.fillRect(bx + dx, H - bh, bw, bh);
          if (dx === 0) for (let wy = H - bh + 12; wy < H - 10; wy += 16) for (let wx = bx + 8; wx < bx + bw - 10; wx += 13) if (R() < 0.3) lights.push([wx, wy, 6, 8, 0.6]);
        });
        x += bw + R() * 10;
      }
      return;
    }
    tile3(W, dx => {
      for (let u = 0; u < 2; u++) {
        const x0 = 60 + u * 512 + dx, top = H - 130;
        g.fillStyle = '#e9eef5'; g.fillRect(x0, top, 280, 130);
        g.fillStyle = '#1f4fbf'; g.fillRect(x0, top, 280, 22); g.fillRect(x0, H - 16, 280, 16);
        g.fillStyle = '#ffffff'; g.font = 'bold 17px "Jua", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('경찰서 POLICE', x0 + 140, top + 12);
        for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
          g.fillStyle = '#8fb7e6'; g.fillRect(x0 + 16 + i * 52, top + 34 + j * 38, 36, 26);
          if (dx === 0 && R() < 0.6) lights.push([x0 + 16 + i * 52, top + 34 + j * 38, 36, 26, 0.75]);
        }
        g.fillStyle = '#5c6a80'; g.fillRect(x0 + 120, H - 40, 40, 24);
        // 지붕 경광등
        g.fillStyle = '#ff3b30'; g.fillRect(x0 + 110, top - 10, 22, 10);
        g.fillStyle = '#2f7dff'; g.fillRect(x0 + 148, top - 10, 22, 10);
        // 신호등
        const sx = x0 + 330;
        g.fillStyle = '#5d6670'; g.fillRect(sx, H - 110, 5, 110);
        rr(g, sx - 10, H - 150, 25, 54, 6); g.fillStyle = '#2b2b2b'; g.fill();
        ['#ff3b30', '#ffd21f', '#2ecc71'].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.arc(sx + 2.5, H - 140 + k * 17, 6, 0, TAU); g.fill(); });
        // 나무
        g.fillStyle = '#6b4a2b'; g.fillRect(x0 + 410, H - 30, 6, 30);
        g.fillStyle = '#3f8f31'; g.beginPath(); g.arc(x0 + 413, H - 44, 22, 0, TAU); g.fill();
      }
    });
  },
  beach(g, W, H, layer, R, lights) {
    if (layer === 0) {
      tile3(W, dx => {
        // 바다 + 섬 + 돛단배
        g.fillStyle = '#5ab4e6'; g.fillRect(dx, H - 70, W, 70);
        g.fillStyle = '#3e9dd6'; g.fillRect(dx, H - 40, W, 40);
        g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2;
        for (let i = 0; i < 26; i++) { const x = dx + (i * 41) % W, y = H - 64 + (i * 13) % 60; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.stroke(); }
        g.fillStyle = '#4f9a4a'; g.beginPath(); g.ellipse(200 + dx, H - 70, 90, 26, 0, Math.PI, TAU); g.fill();
        g.fillStyle = '#e8d29a'; g.fillRect(110 + dx, H - 72, 180, 4);
        [[620, '#ffffff'], [800, '#ffd24d']].forEach(([x, c]) => {
          g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(x + dx - 22, H - 52); g.lineTo(x + dx + 22, H - 52); g.lineTo(x + dx + 16, H - 44); g.lineTo(x + dx - 16, H - 44); g.fill();
          g.fillStyle = c; g.beginPath(); g.moveTo(x + dx, H - 98); g.lineTo(x + dx, H - 54); g.lineTo(x + dx + 24, H - 56); g.fill();
        });
      });
      return;
    }
    tile3(W, dx => {
      // 모래 언덕 + 파라솔 + 야자수 + 오두막
      g.fillStyle = '#f0d69a'; g.beginPath(); g.moveTo(dx, H);
      for (let x = 0; x <= W; x += 128) g.quadraticCurveTo(dx + x + 64, H - 26, dx + x + 128, H); g.fill();
      [[90, 150], [330, 120], [720, 160], [960, 130]].forEach(([x, h]) => palm(g, x + dx, H, h, R));
      [[200, '#ff5c7a'], [520, '#2f7dd1'], [600, '#ffd24d'], [850, '#2ea35c']].forEach(([x, c]) => {
        g.strokeStyle = '#eee'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + dx, H - 6); g.lineTo(x + dx, H - 52); g.stroke();
        g.fillStyle = c; g.beginPath(); g.moveTo(x + dx - 34, H - 46); g.quadraticCurveTo(x + dx, H - 80, x + dx + 34, H - 46); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x + dx - 10, H - 50); g.quadraticCurveTo(x + dx, H - 76, x + dx + 10, H - 50); g.fill();
      });
      const hx = 400 + dx;
      g.fillStyle = '#c98f52'; g.fillRect(hx, H - 50, 70, 50);
      g.fillStyle = '#e0b86a'; g.beginPath(); g.moveTo(hx - 10, H - 48); g.lineTo(hx + 35, H - 80); g.lineTo(hx + 80, H - 48); g.fill();
      g.fillStyle = '#6aa0d8'; g.fillRect(hx + 14, H - 38, 18, 14);
      if (dx === 0) lights.push([hx + 14, H - 38, 18, 14, 1]);
    });
  },
  dino(g, W, H, layer, R, lights) {
    if (layer === 0) {
      tile3(W, dx => {
        // 화산 + 연기 + 정글 언덕
        const vx = 620 + dx;
        g.fillStyle = '#6b4f45'; g.beginPath(); g.moveTo(vx - 170, H); g.lineTo(vx - 30, H - 180); g.lineTo(vx + 30, H - 180); g.lineTo(vx + 170, H); g.fill();
        g.fillStyle = '#ff6a1f'; g.beginPath(); g.moveTo(vx - 30, H - 180); g.lineTo(vx + 30, H - 180); g.lineTo(vx + 22, H - 168); g.lineTo(vx + 8, H - 140); g.lineTo(vx - 4, H - 160); g.lineTo(vx - 20, H - 150); g.fill();
        g.fillStyle = 'rgba(120,110,110,0.55)';
        [[0, -200, 22], [14, -222, 28], [34, -248, 34]].forEach(([ox, oy, r]) => { g.beginPath(); g.arc(vx + ox, H + oy, r, 0, TAU); g.fill(); });
        g.fillStyle = '#4b7f3a';
        for (let x = 0; x < W; x += 90) { g.beginPath(); g.arc(dx + x, H, 70 + (x * 7) % 40, Math.PI, TAU); g.fill(); }
        lights.push([vx - 20 - dx, H - 178, 40, 10, 0.9]);
      });
      return;
    }
    tile3(W, dx => {
      // 목 긴 공룡 실루엣 + 야자수 + 큰 잎
      const bx = 260 + dx;
      g.fillStyle = '#3d6b4a';
      g.beginPath(); g.ellipse(bx, H - 40, 70, 34, 0, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(bx + 40, H - 60); g.quadraticCurveTo(bx + 80, H - 150, bx + 110, H - 160); g.lineTo(bx + 118, H - 148); g.quadraticCurveTo(bx + 92, H - 140, bx + 66, H - 46); g.fill();
      g.beginPath(); g.ellipse(bx + 118, H - 158, 16, 9, -0.2, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(bx - 60, H - 46); g.quadraticCurveTo(bx - 130, H - 40, bx - 160, H - 20); g.lineTo(bx - 60, H - 30); g.fill();
      [[-40, 0], [-12, 0], [24, 0], [48, 0]].forEach(([ox]) => g.fillRect(bx + ox, H - 20, 14, 20));
      [[80, 140], [520, 170], [780, 130], [980, 150]].forEach(([x, h]) => palm(g, x + dx, H, h, R));
      g.fillStyle = '#2f6b2f';
      for (let x = 0; x < W; x += 46) {
        g.beginPath(); g.ellipse(dx + x, H - 10, 26, 12, -0.5, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(dx + x + 18, H - 12, 24, 10, 0.5, 0, TAU); g.fill();
      }
    });
  },
  space(g, W, H, layer, R, lights) {
    if (layer === 0) {
      tile3(W, dx => {
        // 지구 + 먼 산(달 표면)
        const ex = 820 + dx;
        const gr = g.createRadialGradient(ex - 10, 40, 4, ex, 50, 40);
        gr.addColorStop(0, '#7cc4ff'); gr.addColorStop(1, '#1f5fb8');
        g.fillStyle = gr; g.beginPath(); g.arc(ex, 50, 38, 0, TAU); g.fill();
        g.fillStyle = '#3fae5a'; g.beginPath(); g.ellipse(ex - 10, 44, 14, 10, 0.4, 0, TAU); g.ellipse(ex + 14, 62, 10, 7, -0.3, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(ex + 6, 32, 16, 4, 0.2, 0, TAU); g.fill();
        g.fillStyle = '#7d8290';
        g.beginPath(); g.moveTo(dx, H);
        for (let x = 0; x <= W; x += 80) g.lineTo(dx + x + 40, H - 50 - ((x * 13) % 60)), g.lineTo(dx + x + 80, H - 20);
        g.lineTo(dx + W, H); g.fill();
      });
      return;
    }
    tile3(W, dx => {
      // 돔 기지 + 안테나 + 발사대 로켓
      [[120, 60], [260, 44], [700, 54]].forEach(([x, r]) => {
        g.fillStyle = '#d6dde6'; g.fillRect(x + dx - r, H - 10, r * 2, 10);
        const gr = g.createRadialGradient(x + dx - r * 0.3, H - r * 0.7, 2, x + dx, H - 10, r);
        gr.addColorStop(0, '#e8f6ff'); gr.addColorStop(1, '#8fb7d8');
        g.fillStyle = gr; g.beginPath(); g.arc(x + dx, H - 10, r, Math.PI, TAU); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5;
        for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(x + dx, H - 10, r * i / 4 + r * 0.1, Math.PI, TAU); g.stroke(); }
        if (dx === 0) lights.push([x - r * 0.4, H - r * 0.5, r * 0.8, 6, 0.9]);
      });
      // 안테나 접시
      const ax = 400 + dx;
      g.strokeStyle = '#9aa3ad'; g.lineWidth = 4; g.beginPath(); g.moveTo(ax, H); g.lineTo(ax, H - 60); g.stroke();
      g.fillStyle = '#e9edf2'; g.beginPath(); g.ellipse(ax, H - 70, 30, 12, -0.5, 0, Math.PI); g.fill();
      g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(ax + 10, H - 86, 4, 0, TAU); g.fill();
      // 로켓
      const rx = 880 + dx;
      g.strokeStyle = '#7d8a99'; g.lineWidth = 3;
      for (let y = H; y > H - 160; y -= 16) { g.beginPath(); g.moveTo(rx - 40, y); g.lineTo(rx - 28, y - 16); g.stroke(); }
      g.strokeRect(rx - 40, H - 160, 12, 160);
      g.fillStyle = '#f4f6f8'; rr(g, rx - 14, H - 150, 28, 130, 12); g.fill();
      g.fillStyle = '#e8483f'; g.beginPath(); g.moveTo(rx - 14, H - 138); g.quadraticCurveTo(rx, H - 186, rx + 14, H - 138); g.fill();
      g.beginPath(); g.moveTo(rx - 14, H - 50); g.lineTo(rx - 30, H - 16); g.lineTo(rx - 14, H - 24); g.fill();
      g.beginPath(); g.moveTo(rx + 14, H - 50); g.lineTo(rx + 30, H - 16); g.lineTo(rx + 14, H - 24); g.fill();
      g.fillStyle = '#7fd0ff'; g.beginPath(); g.arc(rx, H - 110, 7, 0, TAU); g.fill();
      if (dx === 0) lights.push([rx - 5, H - 115, 10, 10, 1]);
    });
  },
};

// ═══════════════ 땅 색 · 광장 ═══════════════
export const GROUND6 = {
  airport: ['#a9b0b9', '#8d949e', '#717883'],
  harbor: ['#b78d5c', '#9c7246', '#7a5634'],
  police: ['#bcc5d2', '#a3aebe', '#86919f'],
  beach: ['#f4dfa6', '#e8cb85', '#d7b46a'],
  dino: ['#6fae46', '#4f8f32', '#3a6e25'],
  space: ['#a8acb6', '#8b909b', '#6e737e'],
};
export const PLAZA6 = {
  airport: { fill: ['#c3c8cf', '#a9afb8'], edge: '#3d4452', edge2: '#5aa9ff', border: 'seg' },
  harbor: { fill: ['#c49563', '#a87a48'], edge: '#2b6fae', edge2: '#e6eef5', border: 'seg' },
  police: { fill: ['#cfd6e0', '#b3bdcb'], edge: '#1f4fbf', edge2: '#ffffff', border: 'seg' },
  beach: { fill: ['#f6e2ad', '#e9cc88'], edge: '#5ab4e6', edge2: '#ffffff', border: 'wave' },
  dino: { fill: ['#7fbe4f', '#5a9a37'], edge: '#2f6b2f', edge2: '#4e9a3e', border: 'leaf' },
  space: { fill: ['#b3b7c0', '#959aa5'], edge: '#6b7280', edge2: '#a78bfa', border: 'rock' },
};

// ═══════════════ 바닥 디테일 ═══════════════
function stains(g, n, rx, ry, R, colA, colB) {
  for (let k = 0; k < n; k++) {
    const r = 14 + R() * 50;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, R() < 0.55 ? colA : colB); gr.addColorStop(1, 'rgba(0,0,0,0)');
    rot(g, rx(), ry(), R() * TAU, () => { g.scale(1, 0.5 + R() * 0.5); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
  }
}
export const GROUND_DETAIL6 = {
  airport(g, { ix, iy, iw, ih, R, ti }) {
    const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
    g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.5;
    for (let x = ix; x < ix + iw; x += 60) { g.beginPath(); g.moveTo(x, iy); g.lineTo(x, iy + ih); g.stroke(); }
    for (let y = iy; y < iy + ih; y += 60) { g.beginPath(); g.moveTo(ix, y); g.lineTo(ix + iw, y); g.stroke(); }
    stains(g, 30, rx, ry, R, 'rgba(40,40,50,0.16)', 'rgba(255,255,255,0.18)');
    // 노란 유도선 (검은 테두리)
    for (let k = 0; k < 3; k++) {
      const y0 = ry(), y1 = ry();
      const path = () => { g.beginPath(); g.moveTo(ix, y0); g.bezierCurveTo(ix + iw * 0.35, y0 + 90, ix + iw * 0.65, y1 - 90, ix + iw, y1); };
      path(); g.strokeStyle = 'rgba(30,30,30,0.5)'; g.lineWidth = 9; g.stroke();
      path(); g.strokeStyle = tod('#ffd21f', ti); g.lineWidth = 5; g.stroke();
    }
    // 주기장 번호
    for (let k = 0; k < 3; k++) rot(g, rx(), ry(), 0, () => {
      g.font = 'bold 40px "Jua", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,210,31,0.55)'; g.fillText(`A${1 + Math.floor(R() * 9)}`, 0, 0);
    });
  },
  harbor(g, { ix, iy, iw, ih, R, ti }) {
    // 나무 판자 부두
    for (let y = iy, k = 0; y < iy + ih; y += 22, k++) {
      g.fillStyle = k % 2 ? 'rgba(90,55,20,0.12)' : 'rgba(255,230,190,0.08)'; g.fillRect(ix, y, iw, 22);
      g.fillStyle = 'rgba(60,35,10,0.35)'; g.fillRect(ix, y, iw, 1.5);
      for (let x = ix + ((k * 37) % 120); x < ix + iw; x += 120) { g.fillRect(x, y, 1.5, 22); g.fillStyle = 'rgba(40,40,40,0.5)'; g.fillRect(x + 4, y + 4, 2, 2); g.fillRect(x + 4, y + 16, 2, 2); g.fillStyle = 'rgba(60,35,10,0.35)'; }
    }
    const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
    stains(g, 20, rx, ry, R, 'rgba(60,35,10,0.18)', 'rgba(255,255,255,0.12)');
    for (let k = 0; k < 6; k++) { const x = rx(), y = ry(), w = 16 + R() * 22; blob(g, x, y, w, w * 0.5, R() * 3, tod('#8fb8d8', ti)); blob(g, x - w * 0.25, y - w * 0.1, w * 0.4, w * 0.12, -0.3, 'rgba(255,255,255,0.5)'); }
    // 노란 가장자리 선
    g.strokeStyle = tod('#ffd21f', ti); g.lineWidth = 6; g.strokeRect(ix + 8, iy + 8, iw - 16, ih - 16);
  },
  police(g, { ix, iy, iw, ih, R, ti }) {
    const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
    g.strokeStyle = 'rgba(0,0,0,0.1)'; g.lineWidth = 1.5;
    for (let x = ix; x < ix + iw; x += 40) { g.beginPath(); g.moveTo(x, iy); g.lineTo(x, iy + ih); g.stroke(); }
    for (let y = iy; y < iy + ih; y += 40) { g.beginPath(); g.moveTo(ix, y); g.lineTo(ix + iw, y); g.stroke(); }
    stains(g, 30, rx, ry, R, 'rgba(30,40,70,0.13)', 'rgba(255,255,255,0.2)');
    // 횡단보도
    for (let k = 0; k < 3; k++) rot(g, rx(), ry(), R() < 0.5 ? 0 : Math.PI / 2, () => {
      g.fillStyle = tod('#ffffff', ti); for (let i = -3; i <= 3; i++) g.fillRect(i * 16 - 5, -34, 10, 68);
    });
    // 파란 주차 표시 + 글씨
    for (let k = 0; k < 2; k++) rot(g, rx(), ry(), (R() - 0.5) * 0.5, () => {
      g.font = 'bold 44px "Jua", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(31,79,191,0.4)'; g.fillText('POLICE', 0, 0);
    });
  },
  beach(g, { ix, iy, iw, ih, R, ti }) {
    const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
    // 모래 물결 무늬
    g.strokeStyle = 'rgba(170,130,60,0.25)'; g.lineWidth = 2;
    for (let y = iy + 10; y < iy + ih; y += 16) {
      g.beginPath(); g.moveTo(ix, y);
      for (let x = ix; x < ix + iw; x += 30) g.quadraticCurveTo(x + 15, y + ((x / 30) % 2 ? 5 : -5), x + 30, y);
      g.stroke();
    }
    stains(g, 30, rx, ry, R, 'rgba(160,110,40,0.16)', 'rgba(255,255,240,0.4)');
    // 물웅덩이(조수 웅덩이)
    for (let k = 0; k < 3; k++) {
      const x = rx(), y = ry(), w = 30 + R() * 30;
      blob(g, x, y, w + 4, w * 0.6 + 4, 0, tod('#e0c98d', ti));
      const gr = g.createRadialGradient(x, y, 2, x, y, w);
      gr.addColorStop(0, tod('#8fe0f0', ti)); gr.addColorStop(1, tod('#4fb3d9', ti));
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w, w * 0.6, 0, 0, TAU); g.fill();
      blob(g, x - w * 0.3, y - w * 0.2, w * 0.3, w * 0.08, -0.2, 'rgba(255,255,255,0.6)');
    }
    // 발자국
    for (let k = 0; k < 4; k++) {
      let x = rx(), y = ry(); const a = R() * TAU;
      for (let i = 0; i < 14; i++) { const sd = i % 2 ? 1 : -1; rot(g, x - Math.sin(a) * sd * 5, y + Math.cos(a) * sd * 5, a, () => blob(g, 0, 0, 4.5, 2.6, 0, 'rgba(150,110,50,0.35)')); x += Math.cos(a) * 12; y += Math.sin(a) * 12; }
    }
  },
  dino(g, { ix, iy, iw, ih, R, ti }) {
    const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
    stains(g, 60, rx, ry, R, 'rgba(30,70,20,0.25)', 'rgba(190,240,120,0.22)');
    // 진흙 웅덩이
    for (let k = 0; k < 5; k++) { const x = rx(), y = ry(), w = 24 + R() * 30; blob(g, x, y, w, w * 0.6, R() * 3, tod('#6b4f2e', ti)); blob(g, x - w * 0.2, y - w * 0.15, w * 0.45, w * 0.14, -0.3, 'rgba(255,255,255,0.15)'); }
    // 커다란 공룡 발자국 (세 발가락)
    for (let k = 0; k < 3; k++) {
      let x = rx(), y = ry(); const a = R() * TAU;
      for (let i = 0; i < 6; i++) {
        const sd = i % 2 ? 1 : -1;
        rot(g, x - Math.sin(a) * sd * 16, y + Math.cos(a) * sd * 16, a + Math.PI / 2, () => {
          g.fillStyle = 'rgba(60,40,15,0.45)';
          g.beginPath(); g.ellipse(0, 6, 9, 11, 0, 0, TAU); g.fill();
          [-0.5, 0, 0.5].forEach(t => { g.beginPath(); g.ellipse(Math.sin(t) * 14, -10 - Math.cos(t) * 4, 4, 9, t, 0, TAU); g.fill(); });
        });
        x += Math.cos(a) * 40; y += Math.sin(a) * 40;
      }
    }
  },
  space(g, { ix, iy, iw, ih, R, ti }) {
    const rx = () => ix + R() * iw, ry = () => iy + R() * ih;
    stains(g, 50, rx, ry, R, 'rgba(40,40,60,0.18)', 'rgba(255,255,255,0.2)');
    // 크레이터
    for (let k = 0; k < 14; k++) {
      const x = rx(), y = ry(), r = 10 + R() * 34;
      blob(g, x, y, r, r * 0.8, 0, 'rgba(60,62,75,0.28)');
      g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, Math.PI * 0.1, Math.PI * 1.1); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, Math.PI * 1.1, Math.PI * 2.1); g.stroke();
    }
    // 탐사차 바퀴 자국
    g.strokeStyle = 'rgba(60,62,75,0.25)'; g.lineWidth = 4; g.setLineDash([3, 3]);
    for (let k = 0; k < 3; k++) { const y0 = ry(), y1 = ry(); [0, 16].forEach(o => { g.beginPath(); g.moveTo(ix, y0 + o); g.bezierCurveTo(ix + iw * 0.3, y0 + o - 70, ix + iw * 0.7, y1 + o + 70, ix + iw, y1 + o); g.stroke(); }); }
    g.setLineDash([]);
    void ti;
  },
};

export function roadDetail6(place, g, x, y, a, nx, ny, roadW, R, ti) {
  if (place === 'airport') {
    [1, -1].forEach(sd => { if (R() < 0.25) { const o = sd * (roadW / 2 + 2); blob(g, x + nx * o, y + ny * o, 3, 3, 0, '#59a5ff'); } });
  } else if (place === 'harbor' || place === 'police') {
    if (R() < 0.05) { const o = (R() - 0.5) * roadW * 0.5, w = 10 + R() * 12; blob(g, x + nx * o, y + ny * o, w, w * 0.5, a, 'rgba(150,185,215,0.45)'); }
  } else if (place === 'beach') {
    [1, -1].forEach(sd => { if (R() < 0.45) { const o = sd * (roadW / 2 - 3 - R() * 7); blob(g, x + nx * o, y + ny * o, 6 + R() * 9, 3 + R() * 4, a, tod('#ecd08e', ti)); } });
  } else if (place === 'dino') {
    if (R() < 0.18) { const o = (R() - 0.5) * roadW * 0.7; blob(g, x + nx * o, y + ny * o, 5 + R() * 11, 3 + R() * 6, a, 'rgba(110,75,35,0.45)'); }
    if (R() < 0.08) { const o = (R() - 0.5) * roadW * 0.6; blob(g, x + nx * o, y + ny * o, 6, 2.5, R() * 3, 'rgba(70,140,50,0.8)'); }
  } else if (place === 'space') {
    if (R() < 0.2) { const o = (R() - 0.5) * roadW * 0.8; blob(g, x + nx * o, y + ny * o, 5 + R() * 10, 3 + R() * 5, a, 'rgba(170,172,182,0.45)'); }
  }
}

// ═══════════════ 물건 ═══════════════
export const SETS6 = {
  airport: { big: [['plane', 4], ['cart', 3], ['radar', 2], ['windsock', 2], ['fueltank', 2]], small: [['suitcase', 4], ['cone', 3], ['chocks', 2]], edge: 'edgelight' },
  harbor: { big: [['containers', 4], ['crates', 3], ['boat', 2], ['anchor', 2], ['nets', 2]], small: [['bollard', 3], ['ropecoil', 3], ['lifebuoy', 3], ['gull', 3], ['barrel', 2]], edge: 'bollard' },
  police: { big: [['booth', 2], ['barricade', 4], ['bike', 2], ['tree', 2], ['doghouse', 1]], small: [['cone', 4], ['sign', 3], ['cap', 2], ['post', 2]], edge: 'post' },
  beach: { big: [['parasol', 4], ['towel', 3], ['castle', 3], ['surfboard', 2], ['palmtop', 3]], small: [['shell', 4], ['starfish', 4], ['bucket', 3], ['ball', 3], ['crab', 2]], edge: 'shell' },
  dino: { big: [['dinosaur', 4], ['nest', 3], ['fern', 4], ['bones', 2], ['bigrock', 2]], small: [['egg', 3], ['mushroom', 3], ['rocks', 3], ['leaf', 3]], edge: 'leaf' },
  space: { big: [['rocket', 3], ['dome', 3], ['rover', 3], ['solar', 3], ['dish', 2]], small: [['crystal', 4], ['rocks', 3], ['alien', 3], ['flag', 2], ['beacon', 2]], edge: 'beacon' },
};

export const DRAW6 = {
  // ── 공항
  plane(g, x, y, r, a) {   // 위에서 본 작은 비행기
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.5, 0.2);
      g.fillStyle = '#f4f6f8';
      rr(g, -r * 0.18, -r * 1.3, r * 0.36, r * 2.5, r * 0.18); g.fill();
      g.beginPath(); g.moveTo(-r * 1.3, r * 0.05); g.lineTo(0, -r * 0.35); g.lineTo(r * 1.3, r * 0.05); g.lineTo(r * 1.3, r * 0.25); g.lineTo(0, r * 0.05); g.lineTo(-r * 1.3, r * 0.25); g.fill();
      g.beginPath(); g.moveTo(-r * 0.5, r * 1.05); g.lineTo(0, r * 0.8); g.lineTo(r * 0.5, r * 1.05); g.lineTo(0, r * 1.15); g.fill();
      g.fillStyle = '#2f7dd1'; g.fillRect(-r * 0.05, r * 0.7, r * 0.1, r * 0.5);
      g.fillStyle = '#7fb0dc'; g.beginPath(); g.ellipse(0, -r * 1.05, r * 0.1, r * 0.12, 0, 0, TAU); g.fill();
      g.fillStyle = '#9aa3ad'; [-0.7, 0.7].forEach(t => { g.beginPath(); g.ellipse(r * t, -r * 0.05, r * 0.1, r * 0.2, 0, 0, TAU); g.fill(); });
    });
  },
  cart(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.1, r * 0.6);
      g.fillStyle = '#5d6670'; g.fillRect(-r * 1.1, -r * 0.55, r * 2.2, r * 1.1);
      const cs = ['#e8483f', '#2f7dd1', '#2ea35c', '#f2b705', '#7b5cd6', '#ff7a1a'];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { rr(g, -r + i * r * 0.68, -r * 0.48 + j * r * 0.5, r * 0.6, r * 0.42, 3); g.fillStyle = cs[(i * 2 + j) % 6]; g.fill(); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(-r + i * r * 0.68 + r * 0.25, -r * 0.48 + j * r * 0.5, r * 0.1, r * 0.42); }
      g.strokeStyle = '#3d434f'; g.lineWidth = 2; g.beginPath(); g.moveTo(r * 1.1, 0); g.lineTo(r * 1.5, 0); g.stroke();
    });
  },
  radar(g, x, y, r) {
    shadow(g, x, y, r, r);
    g.fillStyle = '#c9ced6'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = '#9aa3ad'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(x, y, r * i / 4, 0, TAU); g.stroke(); }
    g.fillStyle = '#e9edf2'; rot(g, x, y, 0.6, () => { g.fillRect(-r * 0.9, -r * 0.12, r * 1.8, r * 0.24); });
    g.fillStyle = '#e8483f'; g.beginPath(); g.arc(x, y, r * 0.14, 0, TAU); g.fill();
  },
  windsock(g, x, y, r, a) {
    shadow(g, x, y, r * 0.3, r * 0.3);
    g.fillStyle = '#5d6670'; g.beginPath(); g.arc(x, y, r * 0.18, 0, TAU); g.fill();
    rot(g, x, y, a, () => {
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff6a1f'; g.beginPath(); g.moveTo(r * 0.15 + i * r * 0.3, -r * (0.3 - i * 0.03)); g.lineTo(r * 0.45 + i * r * 0.3, -r * (0.27 - i * 0.03)); g.lineTo(r * 0.45 + i * r * 0.3, r * (0.27 - i * 0.03)); g.lineTo(r * 0.15 + i * r * 0.3, r * (0.3 - i * 0.03)); g.fill(); }
    });
  },
  fueltank(g, x, y, r) {
    shadow(g, x, y, r, r);
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#b9c2cc');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = '#e8483f'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(x, y, r * 0.75, 0, TAU); g.stroke();
    g.fillStyle = '#5d6670'; g.beginPath(); g.arc(x, y, r * 0.18, 0, TAU); g.fill();
  },
  suitcase(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 0.8, r * 0.55);
      rr(g, -r * 0.8, -r * 0.55, r * 1.6, r * 1.1, 4); g.fillStyle = ['#e8483f', '#2f7dd1', '#f2b705', '#7b5cd6'][Math.floor((x + y) % 4)]; g.fill();
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-r * 0.25, -r * 0.7, r * 0.5, r * 0.18);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-r * 0.7, -r * 0.45, r * 1.4, r * 0.12);
    });
  },
  chocks(g, x, y, r, a) { rot(g, x, y, a, () => { g.fillStyle = '#ffd21f'; g.fillRect(-r * 0.8, -r * 0.25, r * 0.6, r * 0.5); g.fillRect(r * 0.2, -r * 0.25, r * 0.6, r * 0.5); g.fillStyle = '#333'; g.fillRect(-r * 0.2, -r * 0.05, r * 0.4, r * 0.1); }); },
  edgelight(g, x, y, r) { blob(g, x, y, r * 0.55, r * 0.55, 0, '#3d4452'); blob(g, x, y, r * 0.35, r * 0.35, 0, '#59a5ff'); blob(g, x - 1, y - 1, r * 0.12, r * 0.12, 0, '#ffffff'); },
  // ── 항구
  containers(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.3, r * 0.9);
      const cs = ['#e8483f', '#2f7dd1', '#2ea35c', '#f2b705', '#ff7a1a', '#7b5cd6'];
      for (let j = 0; j < 3; j++) {
        const c = cs[Math.floor(Math.abs(x * 3 + y + j * 7)) % 6];
        g.fillStyle = c; g.fillRect(-r * 1.3, -r * 0.85 + j * r * 0.58, r * 2.6, r * 0.52);
        g.fillStyle = 'rgba(0,0,0,0.18)'; for (let t = -1.25; t < 1.3; t += 0.12) g.fillRect(r * t, -r * 0.85 + j * r * 0.58, r * 0.03, r * 0.52);
        g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(-r * 1.3, -r * 0.85 + j * r * 0.58, r * 2.6, 2);
      }
    });
  },
  crates(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      [[-0.5, -0.45], [0.5, -0.45], [0, 0.5]].forEach(([cx, cy]) => {
        shadow(g, r * cx, r * cy, r * 0.48, r * 0.48);
        g.fillStyle = '#c9934f'; g.fillRect(r * cx - r * 0.45, r * cy - r * 0.45, r * 0.9, r * 0.9);
        g.strokeStyle = '#8a5a2b'; g.lineWidth = 2.5; g.strokeRect(r * cx - r * 0.45, r * cy - r * 0.45, r * 0.9, r * 0.9);
        g.beginPath(); g.moveTo(r * cx - r * 0.45, r * cy - r * 0.45); g.lineTo(r * cx + r * 0.45, r * cy + r * 0.45); g.stroke();
      });
    });
  },
  boat(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.5);
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-r * 1.2, -r * 0.45); g.lineTo(r * 0.7, -r * 0.45); g.quadraticCurveTo(r * 1.3, 0, r * 0.7, r * 0.45); g.lineTo(-r * 1.2, r * 0.45); g.fill();
      g.strokeStyle = '#e8483f'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#2f7dd1'; g.fillRect(-r * 0.7, -r * 0.28, r * 0.8, r * 0.56);
      g.fillStyle = '#9fd0f0'; g.fillRect(-r * 0.55, -r * 0.18, r * 0.5, r * 0.36);
    });
  },
  anchor(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 0.7, r * 0.7, 0.2);
      g.strokeStyle = '#4b5260'; g.lineWidth = r * 0.16; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(0, r * 0.7); g.stroke();
      g.beginPath(); g.arc(0, r * 0.15, r * 0.6, 0.2, Math.PI - 0.2); g.stroke();
      g.beginPath(); g.moveTo(-r * 0.35, -r * 0.45); g.lineTo(r * 0.35, -r * 0.45); g.stroke();
      g.lineWidth = r * 0.1; g.beginPath(); g.arc(0, -r * 0.9, r * 0.16, 0, TAU); g.stroke();
    });
  },
  nets(g, x, y, r) {
    blob(g, x + 3, y + 4, r, r * 0.8, 0, 'rgba(0,0,0,0.2)');
    blob(g, x, y, r, r * 0.8, 0, '#3e8e7e');
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1;
    for (let t = -r; t < r; t += 6) { g.beginPath(); g.moveTo(x + t, y - r); g.lineTo(x + t + r, y + r); g.moveTo(x + t, y + r); g.lineTo(x + t + r, y - r); g.stroke(); }
    [[-0.5, -0.3], [0.4, 0.3], [0.1, -0.5]].forEach(([a, b]) => blob(g, x + r * a, y + r * b, r * 0.12, r * 0.12, 0, '#ff7a1a'));
  },
  bollard(g, x, y, r) { blob(g, x + 2, y + 3, r * 0.7, r * 0.7, 0, 'rgba(0,0,0,0.25)'); blob(g, x, y, r * 0.7, r * 0.7, 0, '#2b2b2b'); blob(g, x, y, r * 0.45, r * 0.45, 0, '#4b5260'); blob(g, x - 2, y - 2, r * 0.15, r * 0.15, 0, 'rgba(255,255,255,0.4)'); },
  ropecoil(g, x, y, r) { blob(g, x + 2, y + 3, r, r, 0, 'rgba(0,0,0,0.2)'); for (let i = 0; i < 4; i++) { g.strokeStyle = i % 2 ? '#d9b27a' : '#b8905a'; g.lineWidth = r * 0.2; g.beginPath(); g.arc(x, y, r * (0.85 - i * 0.2), 0, TAU); g.stroke(); } },
  lifebuoy(g, x, y, r) {
    blob(g, x + 2, y + 3, r, r, 0, 'rgba(0,0,0,0.2)');
    for (let i = 0; i < 8; i++) { g.strokeStyle = i % 2 ? '#ffffff' : '#ff4d3d'; g.lineWidth = r * 0.42; g.beginPath(); g.arc(x, y, r * 0.72, i * TAU / 8, (i + 1) * TAU / 8); g.stroke(); }
  },
  gull(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.beginPath(); g.ellipse(4, 6, r * 0.9, r * 0.3, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-r, -r * 0.1); g.quadraticCurveTo(-r * 0.4, -r * 0.5, 0, 0); g.quadraticCurveTo(r * 0.4, -r * 0.5, r, -r * 0.1); g.quadraticCurveTo(r * 0.4, r * 0.1, 0, r * 0.2); g.quadraticCurveTo(-r * 0.4, r * 0.1, -r, -r * 0.1); g.fill();
      g.fillStyle = '#9aa3ad'; g.fillRect(-r, -r * 0.15, r * 0.25, r * 0.12); g.fillRect(r * 0.75, -r * 0.15, r * 0.25, r * 0.12);
      g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(-r * 0.08, r * 0.15); g.lineTo(0, r * 0.4); g.lineTo(r * 0.08, r * 0.15); g.fill();
    });
  },
  // ── 경찰서
  booth(g, x, y, r) {
    shadow(g, x, y, r * 0.9, r * 0.9);
    rr(g, x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7, 5); g.fillStyle = '#1f4fbf'; g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(x - r * 0.85, y - r * 0.1, r * 1.7, r * 0.2);
    g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.45, r * 0.16, 0, TAU); g.fill();
    g.fillStyle = '#2f7dff'; g.beginPath(); g.arc(x + r * 0.25, y - r * 0.45, r * 0.16, 0, TAU); g.fill();
  },
  barricade(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.3);
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#1f4fbf'; g.fillRect(-r * 1.2 + i * r * 0.4, -r * 0.18, r * 0.4, r * 0.36); }
      g.fillStyle = '#4b5260'; g.fillRect(-r * 1.1, -r * 0.4, r * 0.12, r * 0.8); g.fillRect(r * 0.98, -r * 0.4, r * 0.12, r * 0.8);
      g.fillStyle = '#ffb020'; g.beginPath(); g.arc(-r * 1.04, -r * 0.4, r * 0.1, 0, TAU); g.arc(r * 1.04, -r * 0.4, r * 0.1, 0, TAU); g.fill();
    });
  },
  bike(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.1, r * 0.35);
      g.fillStyle = '#2b2b2b'; g.fillRect(-r * 1.1, -r * 0.1, r * 0.35, r * 0.2); g.fillRect(r * 0.75, -r * 0.1, r * 0.35, r * 0.2);
      rr(g, -r * 0.8, -r * 0.25, r * 1.6, r * 0.5, r * 0.2); g.fillStyle = '#ffffff'; g.fill();
      g.fillStyle = '#1f4fbf'; g.fillRect(-r * 0.6, -r * 0.25, r * 0.5, r * 0.5);
      g.fillStyle = '#333'; g.fillRect(r * 0.4, -r * 0.45, r * 0.08, r * 0.9);
      g.fillStyle = '#ff3b30'; g.fillRect(-r * 0.75, -r * 0.08, r * 0.1, r * 0.16);
    });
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
  doghouse(g, x, y, r) {
    shadow(g, x, y, r * 0.9, r * 0.8);
    g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(x - r * 0.9, y - r * 0.6); g.lineTo(x + r * 0.9, y - r * 0.6); g.lineTo(x + r * 0.9, y + r * 0.6); g.lineTo(x - r * 0.9, y + r * 0.6); g.fill();
    g.fillStyle = '#962d22'; g.fillRect(x - r * 0.9, y - r * 0.05, r * 1.8, r * 0.1);
    // 경찰견
    g.fillStyle = '#a0703c'; g.beginPath(); g.ellipse(x + r * 1.1, y + r * 0.4, r * 0.35, r * 0.22, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(x + r * 1.4, y + r * 0.3, r * 0.18, 0, TAU); g.fill();
    g.fillStyle = '#5a3a1a'; g.beginPath(); g.arc(x + r * 1.48, y + r * 0.22, r * 0.07, 0, TAU); g.fill();
  },
  sign(g, x, y, r) {
    blob(g, x + 2, y + 3, r * 0.7, r * 0.7, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r * 0.75, 0, TAU); g.fill();
    g.strokeStyle = '#e8483f'; g.lineWidth = r * 0.16; g.beginPath(); g.arc(x, y, r * 0.62, 0, TAU); g.stroke();
    g.fillStyle = '#222'; g.font = `bold ${Math.round(r * 0.6)}px "Jua", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('30', x, y + 1);
  },
  cap(g, x, y, r) {
    blob(g, x + 2, y + 3, r * 0.8, r * 0.7, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#1a2b5c'; g.beginPath(); g.ellipse(x, y, r * 0.75, r * 0.65, 0, 0, TAU); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.ellipse(x, y + r * 0.45, r * 0.55, r * 0.25, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(x, y - r * 0.05, r * 0.18, 0, TAU); g.fill();
  },
  post(g, x, y, r) { blob(g, x + 2, y + 3, r * 0.7, r * 0.7, 0, 'rgba(0,0,0,0.25)'); blob(g, x, y, r * 0.65, r * 0.65, 0, '#ffffff'); g.strokeStyle = '#1f4fbf'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(x, y, r * 0.42, 0, TAU); g.stroke(); },
  // ── 바닷가
  parasol(g, x, y, r) {
    blob(g, x + 6, y + 8, r, r, 0, 'rgba(0,0,0,0.2)');
    const cs = [['#ff5c7a', '#ffffff'], ['#2f7dd1', '#ffffff'], ['#ffd24d', '#ff7a1a'], ['#2ea35c', '#ffffff']][Math.floor(Math.abs(x + y)) % 4];
    for (let i = 0; i < 8; i++) { g.fillStyle = cs[i % 2]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, i * TAU / 8, (i + 1) * TAU / 8); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.4, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r * 0.08, 0, TAU); g.fill();
  },
  towel(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      const cs = ['#ff5c7a', '#2f7dd1', '#ffd24d', '#2ea35c'];
      for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffffff' : cs[Math.floor(Math.abs(x)) % 4]; g.fillRect(-r * 1.2 + i * r * 0.4, -r * 0.6, r * 0.4, r * 1.2); }
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(-r * 1.2, r * 0.5, r * 2.4, r * 0.1);
    });
  },
  castle(g, x, y, r) {   // 모래성 (앞모습)
    blob(g, x + 4, y + r * 0.65, r * 1.1, r * 0.25, 0, 'rgba(120,80,30,0.25)');
    g.fillStyle = '#e2bf72';
    g.fillRect(x - r * 0.9, y - r * 0.1, r * 1.8, r * 0.7);
    [[-0.75, 0.55], [0.75, 0.55], [0, 0.85]].forEach(([cx, h]) => {
      g.fillRect(x + r * cx - r * 0.22, y - r * h, r * 0.44, r * (h + 0.6));
      for (let k = 0; k < 3; k++) g.fillRect(x + r * cx - r * 0.22 + k * r * 0.17, y - r * (h + 0.12), r * 0.1, r * 0.12);
    });
    g.fillStyle = '#c99a4e'; g.beginPath(); g.arc(x, y + r * 0.35, r * 0.2, Math.PI, TAU); g.fill(); g.fillRect(x - r * 0.2, y + r * 0.35, r * 0.4, r * 0.25);
    g.strokeStyle = '#444'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - r * 0.97); g.lineTo(x, y - r * 1.35); g.stroke();
    g.fillStyle = '#ff4d3d'; g.beginPath(); g.moveTo(x, y - r * 1.35); g.lineTo(x + r * 0.3, y - r * 1.25); g.lineTo(x, y - r * 1.15); g.fill();
  },
  surfboard(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.3, 0.2);
      g.fillStyle = ['#ff7a1a', '#2fb5e6', '#ff5c7a'][Math.floor(Math.abs(y)) % 3];
      g.beginPath(); g.ellipse(0, 0, r * 1.3, r * 0.3, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(-r * 1.2, -r * 0.04, r * 2.4, r * 0.08);
    });
  },
  palmtop(g, x, y, r, a) {    // 위에서 본 야자수 잎
    blob(g, x + r * 0.4, y + r * 0.5, r * 1.1, r * 0.9, 0, 'rgba(0,0,0,0.2)');
    for (let i = 0; i < 7; i++) {
      const aa = a + i * TAU / 7;
      rot(g, x, y, aa, () => {
        g.fillStyle = i % 2 ? '#3f9a3a' : '#2f7d2f';
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.6, -r * 0.35, r * 1.2, 0); g.quadraticCurveTo(r * 0.6, r * 0.35, 0, 0); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 1.1, 0); g.stroke();
      });
    }
    g.fillStyle = '#7a5530'; g.beginPath(); g.arc(x, y, r * 0.16, 0, TAU); g.fill();
    g.fillStyle = '#6b4a2b'; [[0.15, 0.1], [-0.12, 0.12], [0, -0.16]].forEach(([a2, b]) => { g.beginPath(); g.arc(x + r * a2, y + r * b, r * 0.1, 0, TAU); g.fill(); });
  },
  shell(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      g.fillStyle = ['#ffd1dc', '#fff0c8', '#ffe0c0'][Math.floor(Math.abs(x)) % 3];
      g.beginPath(); g.moveTo(0, r * 0.5); g.arc(0, 0, r * 0.6, Math.PI * 0.85, Math.PI * 2.15); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(200,120,100,0.6)'; g.lineWidth = 1;
      for (let t = -0.5; t <= 0.5; t += 0.25) { g.beginPath(); g.moveTo(0, r * 0.5); g.lineTo(Math.sin(t) * r * 0.6, -Math.cos(t) * r * 0.6); g.stroke(); }
    });
  },
  starfish(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      g.fillStyle = '#ff8a3d';
      g.beginPath();
      for (let i = 0; i < 10; i++) { const aa = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.3 : r * 0.8; g.lineTo(Math.cos(aa) * rad, Math.sin(aa) * rad); }
      g.closePath(); g.fill();
      g.fillStyle = '#ffd0a8'; for (let i = 0; i < 5; i++) { const aa = -Math.PI / 2 + i * TAU / 5; g.beginPath(); g.arc(Math.cos(aa) * r * 0.4, Math.sin(aa) * r * 0.4, 1.4, 0, TAU); g.fill(); }
    });
  },
  bucket(g, x, y, r) {
    blob(g, x + 2, y + 3, r * 0.7, r * 0.7, 0, 'rgba(0,0,0,0.2)');
    g.fillStyle = '#2fb5e6'; g.beginPath(); g.arc(x, y, r * 0.7, 0, TAU); g.fill();
    g.fillStyle = '#e8cb85'; g.beginPath(); g.arc(x, y, r * 0.5, 0, TAU); g.fill();
    g.strokeStyle = '#ffd24d'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + r * 0.4, y); g.lineTo(x + r * 1.3, y + r * 0.6); g.stroke();
    g.fillStyle = '#ffd24d'; g.beginPath(); g.ellipse(x + r * 1.4, y + r * 0.7, r * 0.22, r * 0.16, 0.6, 0, TAU); g.fill();
  },
  ball(g, x, y, r) {
    blob(g, x + 3, y + 4, r * 0.75, r * 0.75, 0, 'rgba(0,0,0,0.2)');
    const cs = ['#ff4d3d', '#ffffff', '#2f7dd1', '#ffffff', '#ffd24d', '#ffffff'];
    for (let i = 0; i < 6; i++) { g.fillStyle = cs[i]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.75, i * TAU / 6, (i + 1) * TAU / 6); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.22, 0, TAU); g.fill();
  },
  crab(g, x, y, r) {
    g.strokeStyle = '#e0352c'; g.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x - r * 0.3, y + i * r * 0.15); g.lineTo(x - r * 0.75, y + i * r * 0.3); g.moveTo(x + r * 0.3, y + i * r * 0.15); g.lineTo(x + r * 0.75, y + i * r * 0.3); g.stroke(); }
    g.fillStyle = '#e8483f'; g.beginPath(); g.ellipse(x, y, r * 0.45, r * 0.32, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(x - r * 0.45, y - r * 0.4, r * 0.18, 0, TAU); g.arc(x + r * 0.45, y - r * 0.4, r * 0.18, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - r * 0.14, y - r * 0.28, r * 0.1, 0, TAU); g.arc(x + r * 0.14, y - r * 0.28, r * 0.1, 0, TAU); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(x - r * 0.14, y - r * 0.28, r * 0.05, 0, TAU); g.arc(x + r * 0.14, y - r * 0.28, r * 0.05, 0, TAU); g.fill();
  },
  // ── 공룡 정글
  dinosaur(g, x, y, r, a, R) {   // 옆모습 아기 공룡 (색 여러 가지)
    const c = ['#5cbf5c', '#4aa3df', '#f2a541', '#b07ce0'][Math.floor(R() * 4)];
    const dir = R() < 0.5 ? 1 : -1;
    blob(g, x, y + r * 0.75, r * 1.1, r * 0.22, 0, 'rgba(0,0,0,0.22)');
    g.save(); g.translate(x, y); g.scale(dir, 1);
    g.fillStyle = c;
    // 꼬리
    g.beginPath(); g.moveTo(-r * 0.5, r * 0.1); g.quadraticCurveTo(-r * 1.2, r * 0.1, -r * 1.35, -r * 0.2); g.quadraticCurveTo(-r * 1.0, r * 0.45, -r * 0.4, r * 0.45); g.fill();
    // 몸
    g.beginPath(); g.ellipse(0, r * 0.15, r * 0.65, r * 0.45, 0, 0, TAU); g.fill();
    // 목·머리
    g.beginPath(); g.moveTo(r * 0.3, -r * 0.05); g.quadraticCurveTo(r * 0.55, -r * 0.7, r * 0.75, -r * 0.9); g.lineTo(r * 0.95, -r * 0.75); g.quadraticCurveTo(r * 0.7, -r * 0.4, r * 0.62, r * 0.1); g.fill();
    g.beginPath(); g.ellipse(r * 0.9, -r * 0.88, r * 0.28, r * 0.18, -0.15, 0, TAU); g.fill();
    // 다리
    [-0.38, -0.1, 0.18, 0.42].forEach(t => g.fillRect(r * t, r * 0.4, r * 0.16, r * 0.35));
    // 등 무늬, 배
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(r * 0.05, r * 0.3, r * 0.4, r * 0.18, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.15)'; [-0.3, 0, 0.3].forEach(t => { g.beginPath(); g.arc(r * t, -r * 0.08, r * 0.08, 0, TAU); g.fill(); });
    // 눈, 웃는 입
    g.fillStyle = '#fff'; g.beginPath(); g.arc(r * 0.98, -r * 0.93, r * 0.08, 0, TAU); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(r * 1.0, -r * 0.93, r * 0.045, 0, TAU); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 1.2; g.beginPath(); g.arc(r * 0.98, -r * 0.84, r * 0.1, 0.2, 1.2); g.stroke();
    g.restore();
  },
  nest(g, x, y, r) {
    blob(g, x + 3, y + 4, r, r * 0.8, 0, 'rgba(0,0,0,0.25)');
    for (let i = 0; i < 18; i++) { const aa = i * TAU / 18; g.strokeStyle = i % 2 ? '#a07040' : '#7a5530'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * (0.75 + (i % 3) * 0.08), aa, aa + 0.8); g.stroke(); }
    blob(g, x, y, r * 0.6, r * 0.5, 0, '#6b4a2b');
    [[-0.2, -0.1, '#f4e9d0'], [0.22, -0.05, '#e9f4d0'], [0, 0.2, '#f4e0d0']].forEach(([a2, b, c]) => {
      blob(g, x + r * a2, y + r * b, r * 0.2, r * 0.26, 0, c);
      g.fillStyle = 'rgba(120,90,60,0.4)'; [[-0.05, -0.08], [0.06, 0.05]].forEach(([p, q]) => { g.beginPath(); g.arc(x + r * (a2 + p), y + r * (b + q), r * 0.04, 0, TAU); g.fill(); });
    });
  },
  fern(g, x, y, r, a) {
    blob(g, x + r * 0.3, y + r * 0.4, r, r * 0.9, 0, 'rgba(0,0,0,0.2)');
    for (let i = 0; i < 6; i++) {
      rot(g, x, y, a + i * TAU / 6, () => {
        g.fillStyle = i % 2 ? '#2f7d2f' : '#3c9a3a';
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.5, -r * 0.3, r * 1.15, 0); g.quadraticCurveTo(r * 0.5, r * 0.3, 0, 0); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 1;
        for (let t = 0.2; t < 1.0; t += 0.15) { g.beginPath(); g.moveTo(r * t, 0); g.lineTo(r * (t + 0.08), -r * 0.15); g.moveTo(r * t, 0); g.lineTo(r * (t + 0.08), r * 0.15); g.stroke(); }
      });
    }
  },
  bones(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      const bone = (x1, y1, x2, y2) => {
        g.strokeStyle = '#f3ead6'; g.lineWidth = r * 0.16; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.fillStyle = '#f3ead6'; [[x1, y1], [x2, y2]].forEach(([px, py]) => { g.beginPath(); g.arc(px - r * 0.07, py, r * 0.12, 0, TAU); g.arc(px + r * 0.07, py, r * 0.12, 0, TAU); g.fill(); });
      };
      shadow(g, 0, 0, r, r * 0.6, 0.18);
      bone(-r * 0.9, -r * 0.3, r * 0.8, r * 0.2); bone(-r * 0.5, r * 0.5, r * 0.6, -r * 0.6);
      // 해골
      g.fillStyle = '#f3ead6'; g.beginPath(); g.ellipse(r * 0.9, -r * 0.5, r * 0.32, r * 0.24, 0, 0, TAU); g.fill();
      g.fillStyle = '#5a4a3a'; g.beginPath(); g.arc(r * 0.82, -r * 0.55, r * 0.06, 0, TAU); g.fill();
    });
  },
  bigrock(g, x, y, r) {
    blob(g, x + 4, y + 5, r, r * 0.8, 0, 'rgba(0,0,0,0.25)');
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
    gr.addColorStop(0, '#b8b0a4'); gr.addColorStop(1, '#6e665c');
    g.fillStyle = gr; g.beginPath();
    for (let i = 0; i < 9; i++) { const aa = i * TAU / 9, rad = r * (0.8 + ((i * 37) % 10) / 40); g.lineTo(x + Math.cos(aa) * rad, y + Math.sin(aa) * rad * 0.85); }
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(90,150,60,0.6)'; g.beginPath(); g.ellipse(x + r * 0.2, y - r * 0.4, r * 0.35, r * 0.15, 0.3, 0, TAU); g.fill();
  },
  egg(g, x, y, r) { blob(g, x + 2, y + 3, r * 0.5, r * 0.6, 0, 'rgba(0,0,0,0.2)'); blob(g, x, y, r * 0.5, r * 0.62, 0, '#f4e9d0'); g.fillStyle = 'rgba(110,170,80,0.6)'; [[-0.15, -0.2], [0.2, 0.1], [-0.05, 0.3]].forEach(([a, b]) => { g.beginPath(); g.arc(x + r * a, y + r * b, r * 0.1, 0, TAU); g.fill(); }); },
  mushroom(g, x, y, r) {
    blob(g, x + 2, y + 3, r * 0.7, r * 0.7, 0, 'rgba(0,0,0,0.2)');
    g.fillStyle = '#e8483f'; g.beginPath(); g.arc(x, y, r * 0.7, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; [[-0.3, -0.2], [0.25, -0.25], [0.05, 0.3], [-0.25, 0.25], [0.35, 0.15]].forEach(([a, b]) => { g.beginPath(); g.arc(x + r * a, y + r * b, r * 0.12, 0, TAU); g.fill(); });
  },
  rocks(g, x, y, r, a, R) {
    for (let i = 0; i < 4; i++) {
      const px = x + (R() - 0.5) * r * 1.4, py = y + (R() - 0.5) * r * 1.4, s = r * (0.3 + R() * 0.3);
      blob(g, px + 2, py + 3, s, s * 0.8, 0, 'rgba(0,0,0,0.2)');
      blob(g, px, py, s, s * 0.8, R() * 3, ['#8e8780', '#a39b92', '#77716a'][i % 3]);
    }
  },
  leaf(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      g.fillStyle = '#3c9a3a'; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.6, r, 0); g.quadraticCurveTo(0, r * 0.6, -r, 0); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-r * 0.9, 0); g.lineTo(r * 0.9, 0); g.stroke();
    });
  },
  // ── 우주 기지
  rocket(g, x, y, r) {   // 서 있는 로켓 (옆모습)
    blob(g, x + 4, y + r * 0.95, r * 0.8, r * 0.2, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#9aa3ad'; g.fillRect(x - r * 0.75, y + r * 0.8, r * 1.5, r * 0.15);
    g.fillStyle = '#f4f6f8'; rr(g, x - r * 0.28, y - r * 0.8, r * 0.56, r * 1.55, r * 0.25); g.fill();
    g.fillStyle = '#e8483f'; g.beginPath(); g.moveTo(x - r * 0.28, y - r * 0.6); g.quadraticCurveTo(x, y - r * 1.4, x + r * 0.28, y - r * 0.6); g.fill();
    g.beginPath(); g.moveTo(x - r * 0.28, y + r * 0.3); g.lineTo(x - r * 0.62, y + r * 0.85); g.lineTo(x - r * 0.28, y + r * 0.7); g.fill();
    g.beginPath(); g.moveTo(x + r * 0.28, y + r * 0.3); g.lineTo(x + r * 0.62, y + r * 0.85); g.lineTo(x + r * 0.28, y + r * 0.7); g.fill();
    g.fillStyle = '#2f7dd1'; g.beginPath(); g.arc(x, y - r * 0.25, r * 0.15, 0, TAU); g.fill();
    g.fillStyle = '#7fd0ff'; g.beginPath(); g.arc(x - r * 0.04, y - r * 0.29, r * 0.06, 0, TAU); g.fill();
  },
  dome(g, x, y, r) {
    blob(g, x + 4, y + 5, r, r, 0, 'rgba(0,0,0,0.25)');
    g.fillStyle = '#c9ced6'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r * 0.85);
    gr.addColorStop(0, 'rgba(230,248,255,0.95)'); gr.addColorStop(1, 'rgba(120,180,225,0.9)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 0.85, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { const aa = i * Math.PI / 6; g.beginPath(); g.moveTo(x + Math.cos(aa) * r * 0.85, y + Math.sin(aa) * r * 0.85); g.lineTo(x - Math.cos(aa) * r * 0.85, y - Math.sin(aa) * r * 0.85); g.stroke(); }
    blob(g, x - 1, y + 2, r * 0.3, r * 0.3, 0, 'rgba(60,140,70,0.7)');
  },
  rover(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.1, r * 0.75);
      g.fillStyle = '#2b2b2b'; [-0.8, 0, 0.8].forEach(t => { g.fillRect(r * t - r * 0.18, -r * 0.8, r * 0.36, r * 0.24); g.fillRect(r * t - r * 0.18, r * 0.56, r * 0.36, r * 0.24); });
      rr(g, -r * 1.0, -r * 0.55, r * 2.0, r * 1.1, 6); g.fillStyle = '#e9edf2'; g.fill();
      g.fillStyle = '#2f5fb8'; g.fillRect(-r * 0.85, -r * 0.4, r * 0.9, r * 0.8);
      g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1; for (let t = -0.85; t < 0.05; t += 0.18) { g.beginPath(); g.moveTo(r * t, -r * 0.4); g.lineTo(r * t, r * 0.4); g.stroke(); }
      g.fillStyle = '#ffb020'; g.beginPath(); g.arc(r * 0.55, 0, r * 0.22, 0, TAU); g.fill();
      g.fillStyle = '#333'; g.beginPath(); g.arc(r * 0.55, 0, r * 0.1, 0, TAU); g.fill();
    });
  },
  solar(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      shadow(g, 0, 0, r * 1.2, r * 0.6);
      g.fillStyle = '#c9ced6'; g.fillRect(-r * 1.25, -r * 0.62, r * 2.5, r * 1.24);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
        g.fillStyle = (i + j) % 2 ? '#2f5fb8' : '#264f9c'; g.fillRect(-r * 1.2 + i * r * 0.4, -r * 0.58 + j * r * 0.39, r * 0.37, r * 0.36);
      }
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(-r * 1.2, -r * 0.58); g.lineTo(-r * 0.4, -r * 0.58); g.lineTo(-r * 1.2, r * 0.3); g.fill();
    });
  },
  dish(g, x, y, r) {
    blob(g, x + 4, y + 5, r, r, 0, 'rgba(0,0,0,0.25)');
    const gr = g.createRadialGradient(x + r * 0.2, y + r * 0.2, 1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#a9b2bd');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = '#7d8a99'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.6); g.lineTo(x, y); g.lineTo(x + r * 0.6, y - r * 0.6); g.moveTo(x, y); g.lineTo(x, y + r * 0.8); g.stroke();
    g.fillStyle = '#e8483f'; g.beginPath(); g.arc(x, y, r * 0.12, 0, TAU); g.fill();
  },
  crystal(g, x, y, r, a) {
    rot(g, x, y, a, () => {
      ['#b58cff', '#7fd0ff', '#ff8ae0'].forEach((c, i) => {
        g.fillStyle = c; g.beginPath();
        const ox = (i - 1) * r * 0.35;
        g.moveTo(ox, -r * (0.8 - i * 0.15)); g.lineTo(ox + r * 0.18, -r * 0.1); g.lineTo(ox, r * 0.4); g.lineTo(ox - r * 0.18, -r * 0.1); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.moveTo(ox, -r * (0.8 - i * 0.15)); g.lineTo(ox + r * 0.06, -r * 0.1); g.lineTo(ox, r * 0.1); g.fill();
      });
    });
  },
  alien(g, x, y, r) {   // 귀여운 외계인 (앞모습)
    blob(g, x + 2, y + r * 0.7, r * 0.6, r * 0.18, 0, 'rgba(0,0,0,0.22)');
    g.fillStyle = '#7ee06a';
    g.beginPath(); g.ellipse(x, y + r * 0.3, r * 0.42, r * 0.4, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(x, y - r * 0.25, r * 0.55, r * 0.45, 0, 0, TAU); g.fill();
    g.strokeStyle = '#7ee06a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - r * 0.2, y - r * 0.65); g.lineTo(x - r * 0.35, y - r * 0.95); g.moveTo(x + r * 0.2, y - r * 0.65); g.lineTo(x + r * 0.35, y - r * 0.95); g.stroke();
    g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.95, r * 0.08, 0, TAU); g.arc(x + r * 0.35, y - r * 0.95, r * 0.08, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - r * 0.28, r * 0.2, 0, TAU); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(x, y - r * 0.28, r * 0.1, 0, TAU); g.fill();
    g.strokeStyle = '#2b5a20'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y - r * 0.08, r * 0.15, 0.3, Math.PI - 0.3); g.stroke();
  },
  flag(g, x, y, r) {
    blob(g, x + 2, y + 3, r * 0.3, r * 0.15, 0, 'rgba(0,0,0,0.25)');
    g.strokeStyle = '#d6dde6'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - r * 1.3); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(x, y - r * 1.3, r * 0.9, r * 0.6);
    g.fillStyle = '#e8483f'; g.beginPath(); g.arc(x + r * 0.45, y - r * 1.0, r * 0.16, 0, TAU); g.fill();
  },
  beacon(g, x, y, r) { blob(g, x + 2, y + 3, r * 0.6, r * 0.6, 0, 'rgba(0,0,0,0.25)'); blob(g, x, y, r * 0.55, r * 0.55, 0, '#5d6670'); blob(g, x, y, r * 0.32, r * 0.32, 0, '#c39bff'); blob(g, x - 1, y - 1, r * 0.1, r * 0.1, 0, '#fff'); },
};
