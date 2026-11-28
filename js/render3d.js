// 입체 렌더러 (시험판)
// 위에서 본 자동차를 "높이 지도"로 만들고, 그 높이로 빛·반사·그림자를 계산해서
// 다이캐스트(금속 장난감 자동차)처럼 반짝이는 입체감을 낸다. Canvas2D 만 사용.
//
// 좌표: 차 길이 L=140, 폭 W, 앞이 +y(아래쪽). 단위 1 = S 픽셀.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** 모양을 그려서 흐리게 → 0..1 값 배열 (가장자리가 둥근 언덕이 된다) */
function layer(w, h, S, pad, draw, blur) {
  const c = canvas(w, h), g = c.getContext('2d');
  if (blur) g.filter = `blur(${blur * S}px)`;
  g.setTransform(S, 0, 0, S, pad * S, pad * S);
  g.fillStyle = '#fff';
  draw(g);
  const d = g.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255;
  return out;
}

/** 색 지도: 그린 그대로의 RGBA */
function paintMap(w, h, S, pad, draw) {
  const c = canvas(w, h), g = c.getContext('2d');
  g.setTransform(S, 0, 0, S, pad * S, pad * S);
  draw(g);
  return g.getImageData(0, 0, w, h).data;
}

function blurArr(src, w, h, px) {
  const c = canvas(w, h), g = c.getContext('2d');
  const im = g.createImageData(w, h);
  for (let i = 0; i < src.length; i++) { im.data[i * 4 + 3] = clamp(src[i], 0, 1) * 255; }
  g.putImageData(im, 0, 0);
  const c2 = canvas(w, h), g2 = c2.getContext('2d');
  g2.filter = `blur(${px}px)`; g2.drawImage(c, 0, 0);
  const d = g2.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3] / 255;
  return out;
}

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// 둥근 사각형
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
// 앞뒤가 좁아지는 차체 윤곽 (앞 = 아래)
function bodyPath(g, W, L, o = {}) {
  const nf = o.noseIn ?? 5, tf = o.tailIn ?? 3, r = o.r ?? 16;
  g.beginPath();
  g.moveTo(W / 2, 0);
  g.bezierCurveTo(W - tf, 0, W, r * 0.4, W, r);
  g.lineTo(W, L * 0.55);
  g.bezierCurveTo(W, L - r * 1.6, W - nf * 0.3, L - r * 0.5, W - nf, L - 2);
  g.quadraticCurveTo(W / 2, L + 1, nf, L - 2);
  g.bezierCurveTo(nf * 0.3, L - r * 0.5, 0, L - r * 1.6, 0, L * 0.55);
  g.lineTo(0, r);
  g.bezierCurveTo(0, r * 0.4, tf, 0, W / 2, 0);
  g.closePath();
}
// 유리 지붕(그린하우스): 아래쪽(앞)이 앞유리
function cabinPath(g, W, y0, y1, inset, taper) {
  g.beginPath();
  g.moveTo(inset + taper, y0);
  g.lineTo(W - inset - taper, y0);
  g.quadraticCurveTo(W - inset, y0 + 2, W - inset, y0 + 8);
  g.lineTo(W - inset + 1, y1 - 8);
  g.quadraticCurveTo(W - inset + 1, y1, W - inset - taper * 1.6, y1);
  g.lineTo(inset + taper * 1.6, y1);
  g.quadraticCurveTo(inset - 1, y1, inset - 1, y1 - 8);
  g.lineTo(inset, y0 + 8);
  g.quadraticCurveTo(inset, y0 + 2, inset + taper, y0);
  g.closePath();
}

/**
 * 경찰 스포츠카 (시험용 하나). 반환: 캔버스 (S 배율)
 * o: { W, paint, roofPaint, S }
 */
export function renderPatrolCar(o = {}) {
  const W = o.W ?? 62, L = 140, S = o.S ?? 4, pad = 14;
  const w = Math.ceil((W + pad * 2) * S), h = Math.ceil((L + pad * 2) * S);
  const n = w * h;

  // ── 1) 높이 지도 ──
  const wheelsY = [30, 104];                       // 뒷바퀴, 앞바퀴 중심
  const drawBody = g => { bodyPath(g, W, L, { noseIn: 7, tailIn: 4, r: 18 }); g.fill(); };
  const body = layer(w, h, S, pad, drawBody, 5);   // 둥근 차체
  const bodyMask = layer(w, h, S, pad, drawBody, 0);
  const fender = layer(w, h, S, pad, g => {
    for (const y of wheelsY) for (const x of [4, W - 4]) { g.beginPath(); g.ellipse(x, y, 9, 17, 0, 0, Math.PI * 2); g.fill(); }
  }, 6);
  const hoodBulge = layer(w, h, S, pad, g => { rr(g, W / 2 - 11, 86, 22, 40, 10); g.fill(); }, 7);
  const cab0 = 28, cab1 = 86;                       // 그린하우스 (뒤 → 앞)
  const cabin = layer(w, h, S, pad, g => { cabinPath(g, W, cab0, cab1, 8, 4); g.fill(); }, 7);
  const roof = layer(w, h, S, pad, g => { rr(g, 12, cab0 + 12, W - 24, cab1 - cab0 - 30, 9); g.fill(); }, 5);
  const spoiler = layer(w, h, S, pad, g => { rr(g, 5, 6, W - 10, 6, 3); g.fill(); }, 1);
  const lightbar = layer(w, h, S, pad, g => { rr(g, 14, 52, W - 28, 7, 3); g.fill(); }, 0.8);
  const mirrors = layer(w, h, S, pad, g => { for (const x of [-3, W + 3]) { g.beginPath(); g.ellipse(x, cab1 - 6, 4, 2.6, 0, 0, Math.PI * 2); g.fill(); } }, 0.8);
  const tires = layer(w, h, S, pad, g => { for (const y of wheelsY) for (const x of [3.5, W - 3.5]) { rr(g, x - 5, y - 10.5, 10, 21, 4); g.fill(); } }, 1.2);

  const H = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const b = Math.sqrt(body[i]) * 0.42 + fender[i] * 0.08 + hoodBulge[i] * 0.04 * bodyMask[i];
    const c = cabin[i] * 0.30 + roof[i] * 0.10;
    let v = b + c * bodyMask[i] + spoiler[i] * 0.12 + lightbar[i] * 0.07 + mirrors[i] * 0.34;
    v = Math.max(v, tires[i] * 0.22);
    H[i] = v;
  }

  // ── 2) 색 지도 (재질: 0 도장, 1 유리, 2 고무, 3 빛나는 등, 4 크롬) ──
  const paint = hex(o.paint ?? '#1d1f24'), roofPaint = hex(o.roofPaint ?? '#f4f6f8');
  const PAINT = 0, GLASS = 1, RUBBER = 2, LAMP = 3, CHROME = 4;
  // 위에서 보이는 윗면(흰색)과 옆면(검정)으로 나누는 투톤
  const topMask = layer(w, h, S, pad, g => { g.save(); g.translate(W / 2, L / 2); g.scale((W - 19) / W, (L - 6) / L); g.translate(-W / 2, -L / 2); drawBody(g); g.restore(); }, 1.5);
  const glassMask = layer(w, h, S, pad, g => {
    cabinPath(g, W, cab0, cab1, 8, 4); g.fill();
    g.globalCompositeOperation = 'destination-out';
    rr(g, 12.5, cab0 + 12, W - 25, cab1 - cab0 - 30, 8); g.fill();
    // 문 기둥(필러)
    g.fillRect(8, cab0 + 30, W - 16, 3);
  }, 0.4);
  const deco = paintMap(w, h, S, pad, g => {
    // 경광등: 빨강 두 칸 + 가운데 은색
    rr(g, 14, 52, (W - 28) / 2 - 1, 7, 3); g.fillStyle = '#ff2a2a'; g.fill();
    rr(g, W / 2 + 1, 52, (W - 28) / 2 - 1, 7, 3); g.fillStyle = '#ff2a2a'; g.fill();
    g.fillStyle = '#cfd6de'; g.fillRect(W / 2 - 1.5, 52, 3, 7);
    // 전조등, 후미등
    g.fillStyle = '#fff6d8';
    for (const x of [7, W - 19]) { g.beginPath(); g.ellipse(x + 6, L - 9, 6.5, 3, x < W / 2 ? -0.35 : 0.35, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ff3b30';
    for (const x of [4, W - 16]) rr(g, x, 2.5, 12, 3.2, 1.5), g.fill();
    // 앞 그릴 (크롬)
    g.fillStyle = '#9aa3ad'; rr(g, W / 2 - 10, L - 5.5, 20, 3, 1.5); g.fill();
  });
  // 패널 선 (문틈, 본넷, 트렁크)
  const seams = layer(w, h, S, pad, g => {
    g.strokeStyle = '#fff'; g.lineWidth = 0.45;
    g.beginPath(); g.moveTo(9, 84); g.quadraticCurveTo(W / 2, 80, W - 9, 84); g.stroke();       // 본넷
    g.beginPath(); g.moveTo(9, 22); g.quadraticCurveTo(W / 2, 25, W - 9, 22); g.stroke();       // 트렁크
    for (const x of [6.3, W - 6.3]) { g.beginPath(); g.moveTo(x, 48); g.lineTo(x, 80); g.stroke(); }
  }, 0);

  // ── 3) 빛 계산 ──
  const blurH = blurArr(H, w, h, 5 * S);           // 주변 가림(AO) 용
  const Lx = -0.45, Ly = -0.55, Lz = 0.70;          // 왼쪽 위에서 비추는 빛
  const ll = Math.hypot(Lx, Ly, Lz), lx = Lx / ll, ly = Ly / ll, lz = Lz / ll;
  const hx = lx, hy = ly, hz = lz + 1, hl = Math.hypot(hx, hy, hz);
  const out = new Uint8ClampedArray(n * 4);
  const k = 46 / S;                                   // 기울기 세기

  // 하늘·스튜디오 조명 반사 (반사 방향 → 색)
  const env = (rx, ry, rz) => {
    const up = clamp(rz, 0, 1);
    let r = 0.30 + 0.55 * up, g = 0.34 + 0.55 * up, b = 0.42 + 0.55 * up;
    if (rz < 0.25) { const t = (0.25 - rz) / 1.25; r = r * (1 - t) + 0.22 * t; g = g * (1 - t) + 0.20 * t; b = b * (1 - t) + 0.18 * t; }
    // 길쭉한 소프트박스 조명 두 줄
    const box = (Math.exp(-(((ry + 0.38) / 0.12) ** 2)) + Math.exp(-(((ry - 0.42) / 0.10) ** 2)) * 0.8) * clamp(rz * 1.4, 0, 1);
    const box2 = Math.exp(-(((rx - 0.45) / 0.10) ** 2)) * clamp(rz * 1.4, 0, 1) * 0.6;
    return [r + box + box2, g + box + box2, b + box * 1.05 + box2];
  };

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const hv = H[i];
      if (hv < 0.015) continue;
      const dx = (H[i + 1] - H[i - 1]) * k, dy = (H[i + w] - H[i - w]) * k;
      let nx = -dx, ny = -dy, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
      const ndh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl);
      // 반사 벡터 (눈은 바로 위)
      const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1;
      const [er, eg, eb] = env(rx, ry, rz);
      const fres = 0.06 + 0.94 * Math.pow(1 - nz, 4);
      const ao = 1 - clamp((blurH[i] - hv) * 2.6, 0, 0.55);

      // 재질 고르기
      let mat = PAINT, base;
      const dr = deco[i * 4] / 255, dg = deco[i * 4 + 1] / 255, db = deco[i * 4 + 2] / 255, da = deco[i * 4 + 3] / 255;
      if (tires[i] > 0.5 && bodyMask[i] < 0.5) { mat = RUBBER; base = [0.07, 0.07, 0.08]; }
      else if (glassMask[i] > 0.5) { mat = GLASS; base = [0.015, 0.02, 0.035]; }
      else if (mirrors[i] > 0.5 && bodyMask[i] < 0.5) { base = paint; }
      else {
        const t = topMask[i];
        base = [paint[0] + (roofPaint[0] - paint[0]) * t, paint[1] + (roofPaint[1] - paint[1]) * t, paint[2] + (roofPaint[2] - paint[2]) * t];
      }
      if (da > 0.5 && mat === PAINT) {
        base = [dr, dg, db];
        mat = (dr > 0.85 && dg > 0.85) || dr > 0.9 ? LAMP : CHROME;
      }

      let r, g, b;
      if (mat === GLASS) {
        const s = Math.pow(ndh, 90) * 1.6;
        const gl = 0.24 + fres * 0.9;
        r = base[0] + er * gl + s; g = base[1] + eg * gl + s; b = base[2] + eb * gl * 1.08 + s;
      } else if (mat === RUBBER) {
        const lit = 0.25 + 0.6 * diff;
        r = base[0] * lit + Math.pow(ndh, 8) * 0.06; g = base[1] * lit + Math.pow(ndh, 8) * 0.06; b = base[2] * lit + Math.pow(ndh, 8) * 0.07;
      } else if (mat === LAMP) {
        const s = Math.pow(ndh, 60) * 1.2;
        r = base[0] * 0.9 + 0.1 + s; g = base[1] * 0.9 + 0.1 + s; b = base[2] * 0.9 + 0.1 + s;
      } else if (mat === CHROME) {
        r = er * 0.85 + base[0] * 0.15; g = eg * 0.85 + base[1] * 0.15; b = eb * 0.85 + base[2] * 0.15;
      } else {
        // 도장: 바탕색 × 빛 + 유광 반사 (클리어코트)
        const lit = (0.22 + 0.95 * diff) * ao;
        const s = Math.pow(ndh, 120) * 1.5 + Math.pow(ndh, 18) * 0.12;
        const refl = 0.10 + fres * 0.55;
        r = base[0] * lit + er * refl + s; g = base[1] * lit + eg * refl + s; b = base[2] * lit + eb * refl + s;
      }
      // 패널 선: 살짝 어둡게
      // 톤 매핑: 밝은 흰색 차도 굴곡이 보이도록 부드럽게 눌러 준다
      r = 1 - Math.exp(-r * 1.35); g = 1 - Math.exp(-g * 1.35); b = 1 - Math.exp(-b * 1.35);
      const sm = seams[i] * 0.55;
      r *= 1 - sm; g *= 1 - sm; b *= 1 - sm;
      const a = clamp(Math.max(bodyMask[i], tires[i] * 1.2, mirrors[i] * 1.2, spoiler[i] * 1.2), 0, 1);
      const j = i * 4;
      out[j] = clamp(r, 0, 1) * 255; out[j + 1] = clamp(g, 0, 1) * 255; out[j + 2] = clamp(b, 0, 1) * 255; out[j + 3] = a * 255;
    }
  }

  // ── 4) 바닥 그림자 + 합치기 ──
  const res = canvas(w, h), rg = res.getContext('2d');
  rg.save();
  rg.filter = `blur(${4 * S}px)`;
  rg.globalAlpha = 0.55;
  rg.setTransform(S, 0, 0, S, (pad + 3) * S, (pad + 5) * S);
  rg.fillStyle = '#000'; drawBody(rg);
  rg.restore();
  rg.save();
  rg.filter = `blur(${1.2 * S}px)`; rg.globalAlpha = 0.6;
  rg.setTransform(S, 0, 0, S, (pad + 0.8) * S, (pad + 1.2) * S);
  rg.fillStyle = '#000'; drawBody(rg);
  rg.restore();
  const top = canvas(w, h); top.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
  rg.drawImage(top, 0, 0);
  return res;
}
