// 한글 자모/음절 → 주차칸 레이아웃 데이터
// (classic/index.html 의 Phaser 버전 로직을 그대로 옮김)
// ── 한글 자모 경로 정의 ──
// path: [row, col] 배열, 인접 셀만 연결 (상하좌우)
export const CHARS = {
  // ㄱ: 위 가로 + 오른 세로 (7칸, 4×4)
  // X X X X
  // . . . X
  // . . . X
  // . . . X
  'ㄱ': { path:[[0,0],[0,1],[0,2],[0,3],[1,3],[2,3],[3,3]], rows:4, cols:4 },

  // ㄴ: 왼 세로 + 아래 가로 (7칸, 4×4)
  // X . . .
  // X . . .
  // X . . .
  // X X X X
  'ㄴ': { path:[[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3]], rows:4, cols:4 },

  // ㄷ: 위 가로 + 왼 세로 + 아래 가로 (10칸, 4×4)
  // X X X X
  // X . . .
  // X . . .
  // X X X X
  'ㄷ': { path:[[0,3],[0,2],[0,1],[0,0],[1,0],[2,0],[3,0],[3,1],[3,2],[3,3]], rows:4, cols:4 },

  // ㄹ: 세 가로줄 + 교대 연결 (14칸, 5×4)
  // X X X X
  // . . . X
  // X X X X
  // X . . .
  // X X X X
  'ㄹ': { path:[[0,0],[0,1],[0,2],[0,3],[1,3],[2,3],[2,2],[2,1],[2,0],[3,0],[4,0],[4,1],[4,2],[4,3]], rows:5, cols:4 },

  // ㅁ: 직사각형 테두리 (12칸, 4×4)
  // X X X X
  // X . . X
  // X . . X
  // X X X X
  'ㅁ': { path:[[0,0],[0,1],[0,2],[0,3],[1,3],[2,3],[3,3],[3,2],[3,1],[3,0],[2,0],[1,0]], rows:4, cols:4 },

  // ㅂ: 두 세로 기둥 + 두 가로 (strokes)
  'ㅂ': { type:'strokes', strokes:[
    {from:[0,0],   to:[3,0],   n:4},    // 왼쪽 기둥
    {from:[0,3],   to:[3,3],   n:4},    // 오른쪽 기둥
    {from:[1,1],   to:[1,2],   n:2},    // 가운데 가로 (기둥 사이)
    {from:[3,1],   to:[3,2],   n:2},    // 아래 가로 (기둥 사이)
  ], rows:4, cols:4 },

  // ㅅ: 꼭대기 중앙에서 좌하/우하로 뻗는 대각선 두 획
  'ㅅ': { type:'strokes', strokes:[
    {from:[0,2], to:[3,0.5], n:5},
    {from:[0,2], to:[3,3.5], n:5},
  ], rows:4, cols:4 },

  'ㅇ': { type:'circle', count:10 },

  // ㅈ: 가로획 + 가로획 바로 아래에서 좌하/우하로 뻗는 두 대각선
  'ㅈ': { type:'strokes', strokes:[
    {from:[0,0],     to:[0,4],  n:5},
    {from:[1,1.5],   to:[3,0],  n:3},
    {from:[1,2.5],   to:[3,4],  n:3},
  ], rows:4, cols:5 },
  // ㅊ: 위 짧은 가로 + 가로획 + 가로획 바로 아래에서 두 대각선
  'ㅊ': { type:'strokes', strokes:[
    {from:[0,1.5],   to:[0,2.5], n:2},
    {from:[1,0],     to:[1,4],   n:5},
    {from:[2,1.5],   to:[4,0],   n:3},
    {from:[2,2.5],   to:[4,4],   n:3},
  ], rows:5, cols:5 },

  // ㅋ: ㄱ + 중간 짧은 가로 (9칸, 4×4)
  // X X X X
  // . . . X
  // . X X X
  // . . . X
  'ㅋ': { path:[[0,0],[0,1],[0,2],[0,3],[1,3],[2,3],[2,2],[2,1],[3,3]], rows:4, cols:4 },

  // ㅌ: 세 가로줄 + 왼쪽 연결 (14칸, 5×4)
  // X X X X
  // X . . .
  // X X X X
  // X . . .
  // X X X X
  'ㅌ': { path:[[0,0],[0,1],[0,2],[0,3],[1,0],[2,0],[2,1],[2,2],[2,3],[3,0],[4,0],[4,1],[4,2],[4,3]], rows:5, cols:4 },

  // ㅍ: H 모양 — 위/아래 가로 + 가운데 열 빈 두 기둥 (18칸, 4×5)
  // X X X X X
  // X X . X X
  // X X . X X
  // X X X X X
  // ㅍ: 위/아래 전체 가로 + 안쪽 두 기둥(1열,3열) (14칸, 4×5)
  // X X X X X
  // . X . X .
  // . X . X .
  // X X X X X
  'ㅍ': { path:[[0,0],[0,1],[1,1],[2,1],[3,1],[3,0],[3,2],[3,3],[3,4],[2,3],[1,3],[0,3],[0,4],[0,2]], rows:4, cols:5 },

  // ㅎ: 위 점 + 가로 + 원 (9칸, 4×3)
  // ㅎ: 짧은 위 대시 + 긴 가로 + ㅇ 테두리 (strokes)
  'ㅎ': { type:'strokes', strokes:[
    {from:[0,1.5], to:[0,2.5], n:2},    // 위 짧은 가로
    {from:[1,0],   to:[1,4],   n:5},    // 긴 가로
    {from:[2,1],   to:[2,3],   n:3},    // ㅇ 위
    {from:[2.5,3], to:[3.5,3], n:1},    // ㅇ 오른쪽 (가운데 한 칸)
    {from:[4,3],   to:[4,1],   n:3},    // ㅇ 아래
    {from:[3.5,1], to:[2.5,1], n:1},    // ㅇ 왼쪽 (가운데 한 칸)
  ], rows:5, cols:5 },

  // ── 모음 ──
  // ㅏ: 왼 세로 + 오른쪽 중간 가로 (7칸, 5×3)
  // X . .
  // X . .
  // X X X
  // X . .
  // X . .
  'ㅏ': { path:[[0,0],[1,0],[2,0],[2,1],[2,2],[3,0],[4,0]], rows:5, cols:3 },

  // ㅑ: 왼 세로 + 가로 두 줄 (간격 한 칸)
  'ㅑ': { type:'strokes', strokes:[
    {from:[0,0], to:[5,0], n:6},   // 왼 세로
    {from:[1,1], to:[1,2], n:2},   // 위 가로 (cols 1-2)
    {from:[3,1], to:[3,2], n:2},   // 아래 가로 (cols 1-2, 한 칸 아래)
  ], rows:6, cols:3 },

  // ㅓ: 오른 세로 + 왼쪽 중간 가로 (7칸, 5×3)
  // . . X
  // . . X
  // X X X
  // . . X
  // . . X
  'ㅓ': { path:[[0,2],[1,2],[2,2],[2,1],[2,0],[3,2],[4,2]], rows:5, cols:3 },

  // ㅕ: 오른 세로 + 가로 두 줄 (간격 한 칸)
  'ㅕ': { type:'strokes', strokes:[
    {from:[0,2], to:[5,2], n:6},   // 오른 세로
    {from:[1,1], to:[1,0], n:2},   // 위 가로 (cols 1-0)
    {from:[3,1], to:[3,0], n:2},   // 아래 가로 (cols 1-0)
  ], rows:6, cols:3 },

  // ㅗ: 아래 전체 가로 + 위 중앙 세로 (7칸, 3×5)
  // . . X . .
  // . . X . .
  // X X X X X
  'ㅗ': { path:[[0,2],[1,2],[2,2],[2,1],[2,0],[2,3],[2,4]], rows:3, cols:5 },

  // ㅛ: 아래 전체 가로 + 위 두 세로 (9칸, 3×5)
  // . X . X .
  // . X . X .
  // X X X X X
  'ㅛ': { path:[[0,1],[1,1],[2,1],[2,0],[2,2],[2,3],[1,3],[0,3],[2,4]], rows:3, cols:5 },

  // ㅜ: 위 전체 가로 + 아래 중앙 세로 (7칸, 3×5)
  // X X X X X
  // . . X . .
  // . . X . .
  'ㅜ': { path:[[0,0],[0,1],[0,2],[0,3],[0,4],[1,2],[2,2]], rows:3, cols:5 },

  // ㅠ: 위 전체 가로 + 아래 두 세로 (9칸, 3×5)
  // X X X X X
  // . X . X .
  // . X . X .
  'ㅠ': { path:[[0,0],[0,1],[0,2],[0,3],[0,4],[1,3],[2,3],[1,1],[2,1]], rows:3, cols:5 },

  // ㅡ: 가로줄 (6칸, 1×6)
  'ㅡ': { path:[[0,0],[0,1],[0,2],[0,3],[0,4],[0,5]], rows:1, cols:6 },

  // ㅣ: 세로줄 (6칸, 6×1)
  'ㅣ': { path:[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0]], rows:6, cols:1 },
};


// ── 한글 음절 자모 분해 기반 주차 레이아웃 ──────────────────────────────────
// 폰트/캔버스 의존 없이 유니코드 자모를 분해해서 CHARS 경로를 조합
const _CHO  = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const _JUNG = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const _JONG = [null,'ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
// 겹자음/합성모음 → CHARS에 있는 기본 자모로 매핑
const _CHO_NORM  = {'ㄲ':'ㄱ','ㄸ':'ㄷ','ㅃ':'ㅂ','ㅆ':'ㅅ','ㅉ':'ㅈ'};
const _JUNG_NORM = {'ㅐ':'ㅏ','ㅒ':'ㅑ','ㅔ':'ㅓ','ㅖ':'ㅕ',
                    'ㅘ':'ㅗ','ㅙ':'ㅗ','ㅚ':'ㅗ','ㅝ':'ㅜ','ㅞ':'ㅜ','ㅟ':'ㅜ','ㅢ':'ㅡ'};
const _JONG_NORM = {'ㄲ':'ㄱ','ㄳ':'ㄱ','ㄵ':'ㄴ','ㄶ':'ㄴ',
                    'ㄺ':'ㄹ','ㄻ':'ㄹ','ㄼ':'ㄹ','ㄽ':'ㄹ','ㄾ':'ㄹ','ㄿ':'ㄹ','ㅀ':'ㄹ',
                    'ㅄ':'ㅂ','ㅆ':'ㅅ'};
const _HORIZ_V   = new Set(['ㅗ','ㅛ','ㅜ','ㅠ','ㅡ']);

// 자모 하나의 주차 레이아웃 (원/strokes 타입은 path 기반으로 변환)
function _jamoDef(ch) {
  if (!ch) return { path:[[0,0]], rows:1, cols:1 };
  const key = _CHO_NORM[ch] || ch;
  const d = CHARS[key];
  if (!d) return { path:[[0,0],[0,1],[0,2]], rows:1, cols:3 };
  if (d.type === 'circle') return { path:[[0,0],[0,1],[1,1],[1,0]], rows:2, cols:2 };
  if (d.type === 'strokes') {
    const seen = new Map();
    d.strokes.forEach(({from, to, n}) => {
      const count = n || 4;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const r = Math.round(from[0] + (to[0] - from[0]) * t);
        const c = Math.round(from[1] + (to[1] - from[1]) * t);
        seen.set(`${r},${c}`, [r, c]);
      }
    });
    return { path: [...seen.values()], rows: d.rows, cols: d.cols };
  }
  return d;
}

// 한글 음절(가-힣)을 자모 분해해서 공간 배치된 복합 주차 레이아웃 생성
function _syllableDef(ch) {
  const code = ch.charCodeAt(0) - 0xAC00;
  const jongIdx = code % 28;
  const jungIdx = Math.floor(code / 28) % 21;
  const choIdx  = Math.floor(code / 28 / 21);

  const choJ  = _CHO_NORM[_CHO[choIdx]]  || _CHO[choIdx];
  const jungJ = _JUNG_NORM[_JUNG[jungIdx]] || _JUNG[jungIdx];
  const jongRaw = _JONG[jongIdx];
  const jongJ = jongRaw ? (_JONG_NORM[jongRaw] || jongRaw) : null;

  const cd = _jamoDef(choJ);
  const jd = _jamoDef(jungJ);
  const nd = jongJ ? _jamoDef(jongJ) : null;

  let cells, rows, cols;
  if (_HORIZ_V.has(jungJ)) {
    // 수평 모음(ㅗ,ㅛ,ㅜ,ㅠ,ㅡ): 초성 위, 중성 아래, 종성 더 아래
    cols = Math.max(cd.cols, jd.cols, nd ? nd.cols : 0);
    cells = [
      ...cd.path.map(([r,c]) => [r, c]),
      ...jd.path.map(([r,c]) => [r + cd.rows, c]),
    ];
    rows = cd.rows + jd.rows;
    if (nd) { cells.push(...nd.path.map(([r,c]) => [r + rows, c])); rows += nd.rows; }
  } else {
    // 수직 모음(ㅏ,ㅑ,ㅓ,ㅕ,ㅣ): 초성 왼쪽, 중성 오른쪽, 종성 아래
    const topRows = Math.max(cd.rows, jd.rows);
    cells = [
      ...cd.path.map(([r,c]) => [r, c]),
      ...jd.path.map(([r,c]) => [r, c + cd.cols]),
    ];
    rows = topRows; cols = cd.cols + jd.cols;
    if (nd) {
      cells.push(...nd.path.map(([r,c]) => [r + topRows, c]));
      rows += nd.rows; cols = Math.max(cols, nd.cols);
    }
  }
  return { path: _buildSnakePath(cells), rows, cols };
}

export function getCharDef(ch) {
  if (CHARS[ch]) return CHARS[ch];
  const code = ch.charCodeAt(0) - 0xAC00;
  if (code >= 0 && code <= 11171) return _syllableDef(ch);  // 한글 음절
  return { path:[[0,0],[0,1],[0,2],[1,2],[1,1],[1,0]], rows:2, cols:3 };  // 기타 기본값
}

// 채워진 셀들을 탐욕적 최근접 이웃으로 순서화 (뱀 경로)
function _buildSnakePath(cells) {
  const set = new Set(cells.map(([r,c])=>`${r},${c}`));
  const visited = new Set();
  const sorted = cells.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const path = [sorted[0]];
  visited.add(`${sorted[0][0]},${sorted[0][1]}`);
  while (path.length < cells.length) {
    const [cr,cc] = path[path.length-1];
    // 인접 셀 우선
    let found = false;
    for (const [nr,nc] of [[cr-1,cc],[cr,cc+1],[cr+1,cc],[cr,cc-1]]) {
      const k=`${nr},${nc}`;
      if (set.has(k)&&!visited.has(k)) { path.push([nr,nc]); visited.add(k); found=true; break; }
    }
    if (!found) {
      // 가장 가까운 미방문 셀로 점프
      let minD=Infinity, next=null;
      for (const [r,c] of cells) {
        if (!visited.has(`${r},${c}`)) {
          const d=Math.abs(r-cr)+Math.abs(c-cc);
          if (d<minD){minD=d;next=[r,c];}
        }
      }
      if (!next) break;
      path.push(next); visited.add(`${next[0]},${next[1]}`);
    }
  }
  return path;
}

export const CHAR_GROUPS = {
  '자음': ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'],
  '모음': ['ㅏ','ㅑ','ㅓ','ㅕ','ㅗ','ㅛ','ㅜ','ㅠ','ㅡ','ㅣ'],
  '대문자': [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
  '소문자': [...'abcdefghijklmnopqrstuvwxyz'],
};

// 메뉴 언어: 한글 / ABC
export const LANGS = {
  ko: {
    title: '삡삡한글', docTitle: '삡삡한글 - 자동차로 배우는 한글', tabs: ['자음', '모음', '단어'],
    subs: { '자음': ['삡삡자음', '배울 글자를 골라보세요!'], '모음': ['삡삡모음', '배울 글자를 골라보세요!'], '단어': ['삡삡단어', '만들고 싶은 단어를 써 보세요!'] },
    wordTitle: '만들고 싶은 단어를 써 보세요', placeholder: '예) 사랑해', max: 5,
    chips: ['엄마', '아빠', '사랑해', '자동차', '고마워'],
    valid: /^[가-힣ㄱ-ㅎㅏ-ㅣ]+$/, invalidMsg: '한글만 입력해 주세요',
  },
  en: {
    title: '삡삡영어', docTitle: '삡삡영어 - 자동차로 배우는 ABC', tabs: ['대문자', '소문자', '단어'],
    subs: { '대문자': ['삡삡대문자', '배울 글자를 골라보세요!'], '소문자': ['삡삡소문자', '배울 글자를 골라보세요!'], '단어': ['삡삡영단어', '영어 단어를 써 보세요!'] },
    wordTitle: '영어 단어를 써 보세요', placeholder: 'ex) cat', max: 6,
    chips: ['cat', 'dog', 'car', 'bus', 'mom', 'love'],
    valid: /^[A-Za-z]+$/, invalidMsg: '영어 알파벳만 입력해 주세요',
  },
};

export function cellAngle(path, i) {
  let dR, dC;
  if (i < path.length - 1) {
    dR = path[i+1][0] - path[i][0];
    dC = path[i+1][1] - path[i][1];
  } else {
    dR = path[i][0] - path[i-1][0];
    dC = path[i][1] - path[i-1][1];
  }
  // 비인접 점프도 주요 방향으로 처리
  if (Math.abs(dC) >= Math.abs(dR)) return dC >= 0 ? 90 : 270;
  return dR > 0 ? 180 : 0;
}

// 메뉴 카드에 표시할 자동차 대수
export function carCount(ch) {
  const d = CHARS[ch];
  if (!d) return 0;
  if (d.type === 'circle') return d.count;
  return slotCells(d, d.type === 'strokes').length;
}

/** 글자 정의 → 칸 목록 [{r, c, angle, diag}] (겹치는 칸은 하나로) */
export function slotCells(def, strokes) {
  const out = [];
  if (!strokes) {
    def.path.forEach(([r, c], i) => out.push({ r, c, angle: cellAngle(def.path, i), diag: false }));
    return out;
  }
  def.strokes.forEach(({ from, to, n }) => {
    const [r0, c0] = from, [r1, c1] = to;
    const dr = r1 - r0, dc = c1 - c0;
    const count = n || Math.max(2, Math.round(Math.sqrt(dr * dr + dc * dc) * 1.8));
    const angle = Math.round((Math.atan2(dc, -dr) * 180 / Math.PI) / 45) * 45;
    const diag = Math.round(angle / 90) * 90 !== angle;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const r = r0 + dr * t, c = c0 + dc * t;
      // ㅅ처럼 두 획이 같은 점에서 시작하면 칸이 겹치므로 건너뜀
      if (out.some(o => Math.hypot(o.r - r, o.c - c) < 0.3)) continue;
      out.push({ r, c, angle, diag });
    }
  });
  return out;
}

// 낱자 → 읽는 이름 (TTS용)
export const JAMO_SAY = {
  'ㄱ':'기역','ㄴ':'니은','ㄷ':'디귿','ㄹ':'리을','ㅁ':'미음','ㅂ':'비읍',
  'ㅅ':'시옷','ㅇ':'이응','ㅈ':'지읒','ㅊ':'치읓','ㅋ':'키읔','ㅌ':'티읕',
  'ㅍ':'피읖','ㅎ':'히읗',
  'ㅏ':'아','ㅑ':'야','ㅓ':'어','ㅕ':'여','ㅗ':'오','ㅛ':'요',
  'ㅜ':'우','ㅠ':'유','ㅡ':'으','ㅣ':'이',
};
