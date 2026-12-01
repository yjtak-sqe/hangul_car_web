// 부모 공간: 부모 확인(문제 풀기) → 설정 (아이 이름 · 놀이 시간 · 음악)
// 모든 정보는 이 기기 브라우저 안(localStorage)에만 저장한다. 서버로 보내지 않는다.
import { save } from './config.js';
import { speak, sayAfter, unlockAudio, sfx } from './audio.js';
import { defineSection, sections, getSetting, setSetting } from './settings.js';

const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };

export const care = {
  name: load('hangulCar.childName', ''),
  playUntil: load('hangulCar.playUntil', 0),      // 0 = 놀이 시간 제한 없음
  warned: false,
};

// ── 이름 부르기 ─────────────────────────────────────────────
/** '민준' → '민준아', '서아' → '서아야' (받침 있으면 아, 없으면 야) */
export function callName(n = care.name) {
  if (!n) return '';
  const c = n.charCodeAt(n.length - 1) - 0xAC00;
  if (c >= 0 && c <= 11171) return n + ((c % 28) ? '아' : '야');
  return n;
}
/** 이름이 있으면 '민준아, ' 를 앞에 붙인 문장 */
export function withName(sentence) { return care.name ? `${callName()}, ${sentence}` : sentence; }

let greeted = false;
/** 첫 터치 때 한 번 인사 (소리는 사용자가 화면을 만진 뒤에만 나올 수 있음) */
export function greetOnce() {
  if (greeted || !care.name) return;
  greeted = true;
  sayAfter(`${callName()}, 반가워! 이제부터 글자 놀이를 해 보자!`);
}

// ── 놀이 시간 ───────────────────────────────────────────────
export function timeLeft() { return care.playUntil ? care.playUntil - Date.now() : Infinity; }
export function timeOver() { return !!care.playUntil && timeLeft() <= 0; }
function setPlay(min) {
  care.playUntil = min ? Date.now() + min * 60000 : 0;
  care.warned = false;
  save('hangulCar.playUntil', care.playUntil);
}
/** 1분 남으면 한 번 알려 주기 (장면의 tick에서 부름) */
export function checkWarn() {
  if (!care.playUntil || care.warned) return;
  const left = timeLeft();
  if (left > 0 && left < 60000) { care.warned = true; sayAfter(withName('1분 뒤에 자동차들이 집에 갈 거야.')); }
}

// ── 화면 (HTML 위에 띄움) ───────────────────────────────────
const CSS = `
.pc-wrap{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(5,10,30,.72);font-family:"Jua","Apple SD Gothic Neo","Malgun Gothic",sans-serif}
.pc-box{background:#fff;border-radius:28px;padding:26px 30px;width:min(560px,92vw);max-height:92vh;overflow:auto;box-shadow:0 16px 40px rgba(0,0,0,.4);color:#1d2a66}
.pc-box h2{margin:0 0 6px;font-size:28px;font-weight:400}
.pc-box p{margin:6px 0 14px;color:#5a6488;font-size:17px}
.pc-row{margin:16px 0}
.pc-row label{display:block;font-size:20px;margin-bottom:8px}
.pc-btns{display:flex;flex-wrap:wrap;gap:10px}
.pc-btn{font-family:inherit;font-size:20px;border:0;border-radius:16px;padding:12px 18px;background:#e8eefc;color:#1d2a66;cursor:pointer}
.pc-btn.on{background:#1f63d6;color:#fff}
.pc-btn.big{font-size:34px;min-width:84px;padding:14px 10px}
.pc-btn.go{background:#2e9e46;color:#fff}
.pc-btn.close{background:#f07a1a;color:#fff}
.pc-input{font-family:inherit;font-size:22px;padding:10px 14px;border-radius:14px;border:2px solid #c9d3ec;width:200px}
.pc-note{font-size:15px;color:#7a84a6}
.pc-sec{margin:18px 0 6px;padding-top:14px;border-top:2px solid #eef1f8}
.pc-sec h3{margin:0 0 4px;font-size:24px;font-weight:400}
.pc-tg{display:flex;align-items:center;gap:14px;padding:10px 4px;border-bottom:1px solid #f0f2f8}
.pc-tg.child{padding-left:18px}
.pc-tg.dim{opacity:.45}
.pc-tg .tx{flex:1}
.pc-tg .tx b{display:block;font-weight:400;font-size:20px}
.pc-tg .tx span{font-size:14px;color:#7a84a6}
.pc-sw{position:relative;width:64px;height:36px;border-radius:18px;background:#c9d0e0;border:0;cursor:pointer;transition:background .2s;flex:none}
.pc-sw::after{content:'';position:absolute;top:4px;left:4px;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.25);transition:left .2s}
.pc-sw.on{background:#2e9e46}
.pc-sw.on::after{left:32px}
.pc-rest{position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,#24346e,#070b22);color:#fff;font-family:"Jua",sans-serif;text-align:center}
.pc-rest .moon{font-size:110px;animation:pcbob 3s ease-in-out infinite}
.pc-rest h1{font-size:44px;font-weight:400;margin:10px 0}
.pc-rest p{font-size:24px;color:#c9d6ff;margin:4px}
.pc-rest .cars{font-size:46px;margin-top:18px;letter-spacing:10px}
.pc-unlock{position:absolute;right:18px;bottom:16px;font-family:inherit;font-size:16px;border:0;border-radius:14px;padding:10px 14px;background:rgba(255,255,255,.14);color:#c9d6ff}
@keyframes pcbob{50%{transform:translateY(-10px)}}
`;
let styled = false;
function style() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
}
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function stop(e) { e.stopPropagation(); }

/** 부모 확인: 간단한 덧셈 (아이 혼자서는 열기 어렵게) */
export function parentGate(onPass) {
  style();
  const a = 2 + Math.floor(Math.random() * 6), b = 2 + Math.floor(Math.random() * 6), ans = a + b;
  const opts = new Set([ans]);
  while (opts.size < 4) opts.add(Math.max(2, ans + Math.floor(Math.random() * 9) - 4));
  const wrap = el('div', 'pc-wrap');
  const box = el('div', 'pc-box');
  box.appendChild(el('h2', null, '부모님 확인'));
  box.appendChild(el('p', null, `${a} + ${b} = ?  정답을 누르면 부모님 설정이 열려요.`));
  const row = el('div', 'pc-btns');
  [...opts].sort(() => Math.random() - 0.5).forEach(v => {
    const bt = el('button', 'pc-btn big', String(v));
    bt.onclick = () => { wrap.remove(); if (v === ans) onPass(); };
    row.appendChild(bt);
  });
  box.appendChild(row);
  const cancel = el('button', 'pc-btn close', '닫기'); cancel.style.marginTop = '18px';
  cancel.onclick = () => wrap.remove();
  box.appendChild(cancel);
  wrap.appendChild(box);
  ['pointerdown', 'touchstart', 'mousedown'].forEach(ev => wrap.addEventListener(ev, stop));
  // 바깥을 눌러 닫기는 하지 않음: 터치한 손가락을 뗄 때 생기는 click이 방금 열린 창을 바로 닫아 버리기 때문
  document.body.appendChild(wrap);
}

// ── 아이 돌봄 구역 (통합 설정에 붙음) ─────────────────────────
defineSection({
  id: 'care', title: '아이 돌봄', icon: '👪', order: 20, scope: 'parent',
  items: [{
    type: 'custom', render(box) {
      // 아이 이름
      const r1 = el('div', 'pc-row');
      r1.appendChild(el('label', null, '아이 이름'));
      const nameRow = el('div', 'pc-btns');
      const input = el('input', 'pc-input'); input.maxLength = 8; input.placeholder = '예: 민준'; input.value = care.name;
      const saveBtn = el('button', 'pc-btn go', '저장하고 들어 보기');
      saveBtn.onclick = () => {
        care.name = input.value.trim().replace(/[^가-힣a-zA-Z ]/g, '').slice(0, 8);
        input.value = care.name;
        save('hangulCar.childName', care.name);
        unlockAudio();
        speak(care.name ? `${callName()}, 반가워! 이제부터 글자 놀이를 해 보자!` : '이름을 지웠어요.', 'force');
      };
      nameRow.append(input, saveBtn);
      r1.appendChild(nameRow);
      r1.appendChild(el('div', 'pc-note', '이름을 넣으면 인사·칭찬·놀이 시간 안내를 이름을 불러 주며 해요. 지우면 이름 없이 안내해요.'));
      box.appendChild(r1);
      // 놀이 시간
      const r2 = el('div', 'pc-row');
      r2.appendChild(el('label', null, '놀이 시간 (지금부터)'));
      const tRow = el('div', 'pc-btns');
      const status = el('div', 'pc-note');
      const showStatus = () => {
        const left = timeLeft();
        status.textContent = !care.playUntil ? '지금은 시간 제한이 없어요.'
          : left > 0 ? `남은 시간: ${left >= 120000 ? Math.ceil(left / 60000) + '분' : (() => { const t = Math.ceil(left / 1000), m = Math.floor(t / 60), sec = t % 60; return (m ? m + '분 ' : '') + (sec ? sec + '초' : ''); })()}. 시간이 되면 하던 글자까지 마치고 쉬는 화면으로 바뀌어요.`
            : '놀이 시간이 끝났어요. 다시 시간을 정하거나 제한 없음을 눌러 주세요.';
      };
      const opts = [[0, '제한 없음'], [10, '10분'], [15, '15분'], [20, '20분'], [30, '30분']];
      const btns = opts.map(([m, t]) => {
        const bt = el('button', 'pc-btn', t);
        bt.onclick = () => { setPlay(m); btns.forEach(x => x.classList.remove('on')); bt.classList.add('on'); showStatus(); };
        tRow.appendChild(bt);
        return bt;
      });
      if (!care.playUntil || timeOver()) btns[0].classList.add('on');
      // 직접 입력 (분)
      const cRow = el('div', 'pc-btns'); cRow.style.marginTop = '10px'; cRow.style.alignItems = 'center';
      const min = el('input', 'pc-input'); min.type = 'number'; min.min = '1'; min.max = '180'; min.step = '1';
      min.inputMode = 'numeric'; min.placeholder = '분'; min.style.width = '110px';
      const go = el('button', 'pc-btn go', '분으로 시작');
      const err = el('div', 'pc-note');
      go.onclick = () => {
        const m = Math.round(Number(min.value));
        if (!(m >= 1 && m <= 180)) { err.textContent = '1분에서 180분 사이로 넣어 주세요.'; err.style.color = '#d8312a'; return; }
        err.textContent = ''; err.style.color = '';
        setPlay(m); btns.forEach(x => x.classList.remove('on')); showStatus();
      };
      min.addEventListener('keydown', e => { if (e.key === 'Enter') go.onclick(); });
      const lb = el('span', null, '직접 입력'); lb.style.fontSize = '20px';
      cRow.append(lb, min, go);
      r2.append(tRow, cRow, err, status);
      showStatus();
      box.appendChild(r2);
    },
  }],
});

/** 켜기/끄기 줄 하나 */
function toggleRow(it, refreshAll) {
  const row = el('div', 'pc-tg' + (it.parent ? ' child' : ''));
  const tx = el('div', 'tx');
  tx.appendChild(el('b', null, it.label));
  if (it.desc) tx.appendChild(el('span', null, it.desc));
  const sw = el('button', 'pc-sw');
  sw.setAttribute('role', 'switch');
  const paint = () => {
    const v = getSetting(it.key) !== false;
    sw.classList.toggle('on', v); sw.setAttribute('aria-checked', String(v));
    row.classList.toggle('dim', !!it.parent && getSetting(it.parent) === false);
  };
  sw.onclick = () => {
    setSetting(it.key, !(getSetting(it.key) !== false));
    unlockAudio(); sfx.click();
    refreshAll();
  };
  row.append(tx, sw);
  row._paint = paint;
  paint();
  return row;
}

/**
 * 설정 화면 그리기
 *  scope 'general' : 일반 설정 (화면·소리 등) — 누구나 바로 열 수 있음
 *  scope 'parent'  : 부모님 설정 (아이 돌봄 등) — 부모님 확인(덧셈)을 거쳐야 열림
 * 구역은 defineSection({ scope: 'parent' }) 처럼 표시해 두면 알맞은 화면에 들어간다 (기본은 general).
 */
function renderPanel(scope, onClose) {
  style();
  const wrap = el('div', 'pc-wrap');
  const box = el('div', 'pc-box');
  box.appendChild(el('h2', null, scope === 'parent' ? '👪 부모님 설정' : '⚙️ 설정'));
  box.appendChild(el('p', null, '이 설정은 이 기기에만 저장돼요.'));
  const rows = [];
  const refreshAll = () => rows.forEach(r => r._paint());
  for (const sec of sections()) {
    if ((sec.scope || 'general') !== scope) continue;
    const sc = el('div', 'pc-sec');
    sc.appendChild(el('h3', null, `${sec.icon || ''} ${sec.title}`));
    for (const it of sec.items || []) {
      if (it.type === 'toggle') { const r = toggleRow(it, refreshAll); rows.push(r); sc.appendChild(r); }
      else if (it.type === 'custom') it.render(sc);
    }
    box.appendChild(sc);
  }
  const btns = el('div', 'pc-btns'); btns.style.marginTop = '16px';
  if (scope === 'general') {
    const toParent = el('button', 'pc-btn', '👪 부모님 설정 (아이 이름 · 놀이 시간)');
    toParent.onclick = () => { wrap.remove(); openParent(onClose); };
    btns.appendChild(toParent);
  }
  const close = el('button', 'pc-btn close', scope === 'parent' ? '닫고 아이에게 건네주기' : '닫기');
  close.onclick = () => { wrap.remove(); onClose(); };
  btns.appendChild(close);
  box.appendChild(btns);
  wrap.appendChild(box);
  ['pointerdown', 'touchstart', 'mousedown'].forEach(ev => wrap.addEventListener(ev, stop));
  document.body.appendChild(wrap);
}
/** 일반 설정: 바로 열림 */
export function openSettings(onClose = () => {}) { renderPanel('general', onClose); }
/** 부모님 설정: 부모님 확인 후 열림 */
export function openParent(onClose = () => {}) { parentGate(() => renderPanel('parent', onClose)); }

/** 놀이 시간이 끝났을 때: 쉬는 화면 (부모님만 풀 수 있음) */
let restEl = null;
export function showRest(onUnlock = () => {}) {
  if (restEl) return;
  style();
  restEl = el('div', 'pc-rest');
  restEl.appendChild(el('div', 'moon', '🌙'));
  restEl.appendChild(el('h1', null, care.name ? `${callName()}, 오늘은 여기까지!` : '오늘은 여기까지!'));
  restEl.appendChild(el('p', null, '자동차들이 집에 가서 쉬고 있어요.'));
  restEl.appendChild(el('p', null, '내일 또 같이 놀자!'));
  restEl.appendChild(el('div', 'cars', '🚗💤 🚌💤 🚒💤'));
  const un = el('button', 'pc-unlock', '부모님 🔒');
  un.onclick = () => openParent(() => {
    if (!timeOver()) { restEl.remove(); restEl = null; onUnlock(); }
  });
  restEl.appendChild(un);
  ['pointerdown', 'touchstart', 'mousedown'].forEach(ev => restEl.addEventListener(ev, stop));
  document.body.appendChild(restEl);
  sayAfter(withName('자동차들이 집에 갈 시간이야. 오늘도 정말 재미있었어! 내일 또 놀자!'));
}
export function restShown() { return !!restEl; }
