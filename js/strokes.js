// 획(중심선) 기반 글자 모양 → 자동차 주차칸 배치
//
// 1) 자모 하나를 0~1 정사각형 안의 '획 중심선'으로 정의 (직선 L, 곡선 Q, 타원 E)
// 2) 음절은 모음 모양(세로형/가로형/겹모음)과 받침 유무에 따라 초·중·종성 상자를 나눠 조립
// 3) 각 획을 따라 일정한 간격으로 칸을 놓고, 칸 방향 = 그 지점의 획 방향
// 4) 서로 많이 겹치는 칸은 빼서 깔끔하게
// 순서는 상관없음: 아이는 아무 칸에나 원하는 순서로 주차하면 된다.

/** 게임 화면에서 글자 한 개가 차지하는 상자 크기(설계 px) */
export const GLYPH_S = 560;

// 획 = 구간 배열. 구간: ['L', x0,y0,x1,y1] | ['Q', x0,y0,cx,cy,x1,y1] | ['E', cx,cy,rx,ry]
const L = (x0, y0, x1, y1) => ['L', x0, y0, x1, y1];
const Q = (x0, y0, cx, cy, x1, y1) => ['Q', x0, y0, cx, cy, x1, y1];
const E = (cx, cy, rx, ry) => ['E', cx, cy, rx, ry];

// ── 자음 ────────────────────────────────────────────────────
const G = [[L(.14, .2, .8, .2), Q(.8, .2, .82, .62, .56, .88)]];
const C = {
  'ㄱ': G,
  'ㄴ': [[L(.2, .12, .2, .8), L(.2, .8, .86, .8)]],
  'ㄷ': [[L(.2, .18, .82, .18)], [L(.2, .18, .2, .82), L(.2, .82, .86, .82)]],
  'ㄹ': [[L(.18, .14, .8, .14), L(.8, .14, .8, .48), L(.8, .48, .2, .48), L(.2, .48, .2, .84), L(.2, .84, .86, .84)]],
  'ㅁ': [[L(.18, .18, .18, .82)], [L(.18, .18, .82, .18), L(.82, .18, .82, .82)], [L(.18, .82, .82, .82)]],
  'ㅂ': [[L(.2, .12, .2, .86)], [L(.8, .12, .8, .86)], [L(.2, .48, .8, .48)], [L(.2, .86, .8, .86)]],
  'ㅅ': [[Q(.5, .14, .44, .6, .12, .86)], [Q(.47, .42, .62, .72, .88, .86)]],
  'ㅇ': [[E(.5, .5, .33, .33)]],
  'ㅈ': [[L(.14, .18, .86, .18)], [Q(.5, .18, .42, .62, .12, .88)], [Q(.47, .46, .62, .74, .88, .88)]],
  'ㅊ': [[L(.4, .06, .6, .06)], [L(.14, .28, .86, .28)], [Q(.5, .28, .42, .68, .12, .92)], [Q(.47, .54, .62, .78, .88, .92)]],
  'ㅋ': [[L(.14, .2, .8, .2), Q(.8, .2, .82, .62, .56, .88)], [L(.16, .52, .78, .52)]],
  'ㅌ': [[L(.2, .16, .84, .16)], [L(.2, .49, .8, .49)], [L(.2, .16, .2, .84), L(.2, .84, .86, .84)]],
  'ㅍ': [[L(.1, .18, .9, .18)], [L(.34, .18, .34, .82)], [L(.66, .18, .66, .82)], [L(.08, .82, .92, .82)]],
  'ㅎ': [[L(.38, .06, .62, .06)], [L(.12, .26, .88, .26)], [E(.5, .64, .27, .24)]],
};

// ── 모음 (자기 상자 기준) ────────────────────────────────────
const V = {
  'ㅏ': [[L(.4, .06, .4, .94)], [L(.4, .5, .82, .5)]],
  'ㅐ': [[L(.3, .06, .3, .94)], [L(.3, .5, .56, .5)], [L(.72, .04, .72, .96)]],
  'ㅑ': [[L(.4, .06, .4, .94)], [L(.4, .35, .82, .35)], [L(.4, .65, .82, .65)]],
  'ㅒ': [[L(.3, .06, .3, .94)], [L(.3, .35, .56, .35)], [L(.3, .65, .56, .65)], [L(.72, .04, .72, .96)]],
  'ㅓ': [[L(.18, .5, .6, .5)], [L(.6, .06, .6, .94)]],
  'ㅔ': [[L(.06, .5, .36, .5)], [L(.36, .06, .36, .94)], [L(.74, .04, .74, .96)]],
  'ㅕ': [[L(.18, .35, .6, .35)], [L(.18, .65, .6, .65)], [L(.6, .06, .6, .94)]],
  'ㅖ': [[L(.06, .35, .36, .35)], [L(.06, .65, .36, .65)], [L(.36, .06, .36, .94)], [L(.74, .04, .74, .96)]],
  'ㅗ': [[L(.5, .2, .5, .62)], [L(.06, .62, .94, .62)]],
  'ㅛ': [[L(.34, .2, .34, .62)], [L(.66, .2, .66, .62)], [L(.06, .62, .94, .62)]],
  'ㅜ': [[L(.06, .38, .94, .38)], [L(.5, .38, .5, .82)]],
  'ㅠ': [[L(.06, .38, .94, .38)], [L(.34, .38, .34, .82)], [L(.66, .38, .66, .82)]],
  'ㅡ': [[L(.06, .5, .94, .5)]],
  'ㅣ': [[L(.5, .06, .5, .94)]],
};

const VERT = new Set(['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅣ']);
const HORIZ = new Set(['ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ']);
const COMP_V = { 'ㅘ': ['ㅗ', 'ㅏ'], 'ㅙ': ['ㅗ', 'ㅐ'], 'ㅚ': ['ㅗ', 'ㅣ'], 'ㅝ': ['ㅜ', 'ㅓ'], 'ㅞ': ['ㅜ', 'ㅔ'], 'ㅟ': ['ㅜ', 'ㅣ'], 'ㅢ': ['ㅡ', 'ㅣ'] };
const COMP_C = {
  'ㄲ': ['ㄱ', 'ㄱ'], 'ㄸ': ['ㄷ', 'ㄷ'], 'ㅃ': ['ㅂ', 'ㅂ'], 'ㅆ': ['ㅅ', 'ㅅ'], 'ㅉ': ['ㅈ', 'ㅈ'],
  'ㄳ': ['ㄱ', 'ㅅ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄶ': ['ㄴ', 'ㅎ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'], 'ㄽ': ['ㄹ', 'ㅅ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅀ': ['ㄹ', 'ㅎ'], 'ㅄ': ['ㅂ', 'ㅅ'],
};

const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
const JONG = [null, 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

// ── 상자 배치 ────────────────────────────────────────────────
// 상자: [x0, y0, x1, y1] (음절 0~1 정사각형 기준)
function place(strokes, [x0, y0, x1, y1]) {
  const sx = x1 - x0, sy = y1 - y0;
  const tx = (x, y) => [x0 + x * sx, y0 + y * sy];
  return strokes.map(st => st.map(seg => {
    const [t, ...a] = seg;
    if (t === 'E') { const [cx, cy] = tx(a[0], a[1]); return ['E', cx, cy, a[2] * sx, a[3] * sy]; }
    const out = [t];
    for (let i = 0; i < a.length; i += 2) out.push(...tx(a[i], a[i + 1]));
    return out;
  }));
}

function consonant(ch, box) {
  if (C[ch]) return place(C[ch], box);
  const pair = COMP_C[ch];
  if (!pair) return [];
  const [x0, y0, x1, y1] = box;
  const mid = (x0 + x1) / 2, gap = (x1 - x0) * 0.03;
  return [...consonant(pair[0], [x0, y0, mid + gap, y1]), ...consonant(pair[1], [mid - gap, y0, x1, y1])];
}

function vowelOnly(ch) {
  if (V[ch]) return place(V[ch], [0.1, 0.06, 0.9, 0.94]);
  const pair = COMP_V[ch];
  if (pair) return [...place(V[pair[0]], [0.02, 0.3, 0.7, 0.96]), ...place(V[pair[1]], [0.5, 0.04, 1.0, 0.96])];
  return [];
}

function syllable(code) {
  const jongI = code % 28, jungI = Math.floor(code / 28) % 21, choI = Math.floor(code / 28 / 21);
  const cho = CHO[choI], jung = JUNG[jungI], jong = JONG[jongI];
  const has = !!jong;
  let parts = [];
  if (VERT.has(jung)) {
    // 세로 모음: 초성 왼쪽, 모음 오른쪽, 받침 아래
    parts.push(...consonant(cho, has ? [0.02, 0.04, 0.58, 0.54] : [0.0, 0.1, 0.6, 0.9]));
    parts.push(...place(V[jung], has ? [0.5, 0.0, 1.0, 0.6] : [0.5, 0.0, 1.0, 1.0]));
    if (has) parts.push(...consonant(jong, [0.14, 0.6, 0.86, 0.98]));
  } else if (HORIZ.has(jung)) {
    // 가로 모음: 초성 위, 모음 아래, 받침 맨 아래
    parts.push(...consonant(cho, has ? [0.2, 0.0, 0.8, 0.32] : [0.16, 0.0, 0.84, 0.44]));
    parts.push(...place(V[jung], has ? [0.0, 0.22, 1.0, 0.66] : [0.0, 0.42, 1.0, 1.0]));
    if (has) parts.push(...consonant(jong, [0.16, 0.64, 0.84, 0.98]));
  } else {
    // 겹모음 (ㅘ ㅝ ㅢ …): 초성 왼쪽 위, 가로 부분 아래, 세로 부분 오른쪽
    const [h, v] = COMP_V[jung];
    parts.push(...consonant(cho, has ? [0.04, 0.0, 0.54, 0.32] : [0.04, 0.0, 0.56, 0.48]));
    parts.push(...place(V[h], has ? [0.0, 0.18, 0.7, 0.66] : [0.0, 0.34, 0.7, 1.0]));
    parts.push(...place(V[v], has ? [0.52, 0.0, 1.0, 0.64] : [0.52, 0.0, 1.0, 1.0]));
    if (has) parts.push(...consonant(jong, [0.16, 0.66, 0.84, 0.98]));
  }
  return parts;
}

/** 글자 하나(자모 또는 음절) → 0~1 정사각형 안의 획 목록 */
export function glyphStrokes(ch) {
  const code = ch.charCodeAt(0) - 0xAC00;
  if (code >= 0 && code <= 11171) return syllable(code);
  if (C[ch] || COMP_C[ch]) return consonant(ch, [0.06, 0.06, 0.94, 0.94]);
  if (V[ch] || COMP_V[ch]) return vowelOnly(ch);
  return [[L(.2, .5, .8, .5)]];
}

// ── 획 → 촘촘한 꺾은선 ───────────────────────────────────────
function flatten(stroke, S) {
  const pts = [];
  let closed = false;
  const push = (x, y) => {
    const p = pts[pts.length - 1];
    if (!p || Math.hypot(p[0] - x * S, p[1] - y * S) > 0.5) pts.push([x * S, y * S]);
  };
  for (const seg of stroke) {
    const [t, ...a] = seg;
    if (t === 'L') { push(a[0], a[1]); push(a[2], a[3]); }
    else if (t === 'Q') {
      for (let i = 0; i <= 24; i++) {
        const u = i / 24, m = 1 - u;
        push(m * m * a[0] + 2 * m * u * a[2] + u * u * a[4], m * m * a[1] + 2 * m * u * a[3] + u * u * a[5]);
      }
    } else if (t === 'E') {
      // 꼭대기에서 시작해서 시계 방향
      for (let i = 0; i <= 72; i++) {
        const th = -Math.PI / 2 + (i / 72) * Math.PI * 2;
        push(a[0] + a[2] * Math.cos(th), a[1] + a[3] * Math.sin(th));
      }
      closed = true;
    }
  }
  return { pts, closed };
}

function measure(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
}

function at(pts, cum, s) {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = cum[i] - cum[i - 1] || 1;
  const k = Math.max(0, Math.min(1, (s - cum[i - 1]) / seg));
  // 방향은 앞뒤를 조금 넓게 봐서 곡선에서 부드럽게
  const back = pointOnly(pts, cum, Math.max(0, s - 6)), fwd = pointOnly(pts, cum, Math.min(cum[cum.length - 1], s + 6));
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx: fwd[0] - back[0], dy: fwd[1] - back[1] };
}

function pointOnly(pts, cum, s) {
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = cum[i] - cum[i - 1] || 1;
  const k = Math.max(0, Math.min(1, (s - cum[i - 1]) / seg));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

// 회전된 직사각형 겹침 (분리축)
function overlap(A, B) {
  const axes = [A.ux, A.uy, B.ux, B.uy];
  const d = [B.x - A.x, B.y - A.y];
  for (const ax of [[A.ux, A.uy], [-A.uy, A.ux], [B.ux, B.uy], [-B.uy, B.ux]]) {
    const ra = A.hl * Math.abs(A.ux * ax[0] + A.uy * ax[1]) + A.hw * Math.abs(-A.uy * ax[0] + A.ux * ax[1]);
    const rb = B.hl * Math.abs(B.ux * ax[0] + B.uy * ax[1]) + B.hw * Math.abs(-B.uy * ax[0] + B.ux * ax[1]);
    if (Math.abs(d[0] * ax[0] + d[1] * ax[1]) > ra + rb) return false;
  }
  void axes;
  return true;
}

/**
 * 글자 ch를 S×S 픽셀 상자에 배치.
 * 반환: { roads: [{pts, closed}], slots: [{x, y, angle, cs}], d, bounds }
 *  - cs: 칸 크기(차 길이 ≈ cs × 0.9)
 */
export function buildLayout(ch, S) {
  const roads = glyphStrokes(ch).map(st => flatten(st, S));
  const lens = roads.map(r => measure(r.pts));
  const total = lens.reduce((s, c) => s + c[c.length - 1], 0);

  // 차 간격: 기본은 상자의 14.5%, 너무 많거나 적으면 조절
  let d = S * 0.145;
  if (total / d > 30) d = total / 30;
  if (total / d < 7) d = total / 7;
  d = Math.max(S * 0.085, Math.min(S * 0.19, d));

  const cand = [];
  roads.forEach((r, ri) => {
    const cum = lens[ri];
    const len = cum[cum.length - 1];
    const n = Math.max(1, Math.round(len / d));
    const sp = len / n;
    const cs = Math.max(0.72 * d, Math.min(d, sp));
    for (let i = 0; i < n; i++) {
      const s = r.closed ? i * sp : (i + 0.5) * sp;
      const p = at(r.pts, cum, s);
      const angle = (Math.atan2(p.dx, -p.dy) * 180 / Math.PI + 360) % 360;
      cand.push({ x: p.x, y: p.y, angle, cs, road: ri });
    }
  });

  // 크게 겹치는 칸은 빼기 (조금 닿는 건 허용)
  const slots = [];
  const box = s => {
    const a = s.angle * Math.PI / 180;
    const len = s.cs * 0.9;
    return { x: s.x, y: s.y, ux: Math.sin(a), uy: -Math.cos(a), hl: len / 2 * 0.72, hw: len * 0.46 / 2 * 0.7 };
  };
  for (const c of cand) {
    const b = box(c);
    if (slots.some(s => overlap(b, s._b))) continue;
    c._b = b;
    slots.push(c);
  }
  slots.forEach(s => delete s._b);

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of roads) for (const [x, y] of r.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { roads, slots, d, bounds: { x0, y0, x1, y1 } };
}

/** 메뉴 카드에 표시할 자동차 대수 */
const _countCache = {};
export function carCount(ch) {
  if (!(ch in _countCache)) _countCache[ch] = buildLayout(ch, GLYPH_S).slots.length;
  return _countCache[ch];
}
