// 설계 해상도: 모든 장면은 1280×800 좌표로 배치하고 화면 크기에 맞춰 확대/축소한다
export const DW = 1280;
export const DH = 800;

export function load(key, def) {
  try { const v = localStorage.getItem(key); return v === null ? def : JSON.parse(v); } catch { return def; }
}
export function save(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 저장 불가 환경 무시 */ }
}

export const state = {
  theme: load('hangulCar.theme', 0),   // 0=낮 1=저녁 2=밤
  lang: load('hangulCar.lang', 'ko'),   // 'ko' | 'en'
  boxSide: load('hangulCar.boxSide', 'right'),   // 장난감 통 위치
  place: load('hangulCar.place', 'city'),   // 장소 테마
  mode: load('hangulCar.mode', 'easy'),     // 'easy' 놀이 | 'hard' 획순
  tab: load('hangulCar.lang', 'ko') === 'en' ? '대문자' : '자음',
  word: null,       // 단어 모드: 글자 배열
  wordIdx: 0,
  wordDefs: null,
};
