// 통합 설정
// - 설정 항목은 "구역(section)" 단위로 등록한다. 새 기능은 defineSection() 한 번으로 설정 화면에 붙는다.
// - 값은 이 기기 브라우저(localStorage 'hangulCar.settings')에만 저장한다.
// - 다른 모듈은 getSetting(key) 로 읽고, onSetting(fn) 으로 바뀔 때 알림을 받는다.
//
// 항목 종류 (type)
//   toggle : 켜기/끄기   { key, label, desc?, default: true|false, parent?: '상위 key' }
//   custom : 직접 그리는 영역  { render(container) }   (예: 아이 이름 입력, 놀이 시간 버튼)

const KEY = 'hangulCar.settings';
const SECTIONS = [];
const DEFAULTS = {};
const listeners = new Set();
let values = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();

export function defineSection(section) {
  const old = SECTIONS.findIndex(s => s.id === section.id);
  if (old >= 0) SECTIONS.splice(old, 1, section); else SECTIONS.push(section);
  SECTIONS.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
  for (const it of section.items || []) if (it.key && !(it.key in DEFAULTS)) DEFAULTS[it.key] = it.default;
}
export function sections() { return SECTIONS; }

export function getSetting(key) { return key in values ? values[key] : DEFAULTS[key]; }
export function setSetting(key, v) {
  values[key] = v;
  try { localStorage.setItem(KEY, JSON.stringify(values)); } catch { /* 무시 */ }
  for (const fn of listeners) { try { fn(key, v); } catch (e) { console.error(e); } }
}
export function onSetting(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// ── 소리 (초안) ─────────────────────────────────────────────
// 예전 음악 설정(hangulCar.music)이 있으면 그대로 이어받기
try { if (!('sound.bgm' in values) && localStorage.getItem('hangulCar.music') === '0') values['sound.bgm'] = false; } catch { /* 무시 */ }

defineSection({
  id: 'sound', title: '소리', icon: '🔊', order: 10,
  items: [
    { key: 'sound.all', label: '모든 소리', desc: '끄면 아래 소리가 모두 꺼져요.', default: true, type: 'toggle', master: true },
    { key: 'sound.bgm', label: '배경 음악', desc: '글자 노래와 배경 멜로디', default: true, type: 'toggle', parent: 'sound.all' },
    { key: 'sound.letter', label: '글자 읽어 주기', desc: '글자를 고르거나 다시 읽기를 누를 때', default: true, type: 'toggle', parent: 'sound.all' },
    { key: 'sound.guide', label: '칭찬·안내 음성', desc: '잘했어요, 완성, 이름 인사, 놀이 시간 안내', default: true, type: 'toggle', parent: 'sound.all' },
    { key: 'sound.carName', label: '자동차 이름 읽어 주기', desc: '장난감 통에서 차를 집을 때 색과 이름', default: true, type: 'toggle', parent: 'sound.all' },
    { key: 'sound.horn', label: '경적·사이렌', desc: '차를 집을 때, 출발할 때', default: true, type: 'toggle', parent: 'sound.all' },
    { key: 'sound.engine', label: '배기음 (엔진 소리)', desc: '차를 끌고 갈 때, 출발할 때', default: true, type: 'toggle', parent: 'sound.all' },
    { key: 'sound.sfx', label: '효과음', desc: '주차 딩동, 버튼, 축하 소리', default: true, type: 'toggle', parent: 'sound.all' },
  ],
});

defineSection({
  id: 'gfx', title: '그래픽', icon: '🚗', order: 8,
  items: [
    { key: 'gfx.3d', label: '자동차 입체로 보기', desc: '느린 기기에서 끊기면 꺼 보세요. 다음 화면부터 적용돼요.', default: true, type: 'toggle' },
    {
      // 자동차 모양 고르기: 바퀴 달린 둥근 차 / 예전 네모 차
      type: 'custom', render(box) {
        DEFAULTS['gfx.model'] ??= 'round';
        const row = document.createElement('div'); row.className = 'pc-row';
        const lab = document.createElement('label'); lab.textContent = '자동차 모양'; row.appendChild(lab);
        const btns = document.createElement('div'); btns.className = 'pc-btns';
        const els = [['🛞 바퀴 달린 둥근 차', 'round'], ['🧱 예전 네모 차', 'classic']].map(([t, v]) => {
          const bt = document.createElement('button');
          bt.className = 'pc-btn' + ((getSetting('gfx.model') === 'classic' ? 'classic' : 'round') === v ? ' on' : '');
          bt.textContent = t;
          bt.onclick = () => { setSetting('gfx.model', v); els.forEach(e => e.classList.remove('on')); bt.classList.add('on'); };
          btns.appendChild(bt); return bt;
        });
        row.appendChild(btns);
        const note = document.createElement('div'); note.className = 'pc-note';
        note.textContent = '입체로 보기가 켜져 있을 때 적용돼요. 다음 화면부터 바뀌어요.';
        row.appendChild(note);
        box.appendChild(row);
      },
    },
  ],
});

/** 소리 항목이 실제로 켜져 있는지 (모든 소리 + 그 항목) */
export function soundOn(key) { return getSetting('sound.all') !== false && getSetting(key) !== false; }
