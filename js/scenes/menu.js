import { Container, Sprite, Rectangle, Graphics } from 'pixi.js';
import { Scene } from './scene.js';
import { DW, DH as DH_, state, save } from '../config.js';
import { THEMES, bakePanel } from '../art.js';
import { randomVehicle } from '../vehicles.js';
import { CHAR_GROUPS, getCharDef, LANGS } from '../data.js';
import { carCount, strokeCount } from '../strokes.js';
import { Ease } from '../tween.js';
import { Button, BTN, label, sunIcon, sunsetIcon, moonIcon, fullscreenIcon, glowSprite } from '../ui.js';
import { CarView } from '../fx.js';
import { sfx, unlockAudio, speak } from '../audio.js';
import { PLACES, placeOf } from '../places.js';
import { openSettings, greetOnce, timeOver, showRest, restShown, checkWarn } from '../parent.js';
import { defineSection } from '../settings.js';
import { GameScene } from './game.js';
import { HardScene } from './hard.js';

const playScene = () => (state.mode === 'hard' ? HardScene : GameScene);

const L = () => LANGS[state.lang] || LANGS.ko;
const TABS_ = () => L().tabs;

// ── 통합 설정: 화면 구역 (시간대) ──
let menuWorld = null;
defineSection({
  id: 'screen', title: '화면', icon: '🖼️', order: 5,
  items: [{
    type: 'custom', render(box) {
      const row = document.createElement('div'); row.className = 'pc-row';
      const lab = document.createElement('label'); lab.textContent = '시간대'; row.appendChild(lab);
      const btns = document.createElement('div'); btns.className = 'pc-btns';
      const list = [['☀️ 낮', 0], ['🌇 저녁', 1], ['🌙 밤', 2]];
      const els = list.map(([t, i]) => {
        const bt = document.createElement('button'); bt.className = 'pc-btn' + (i === state.theme ? ' on' : ''); bt.textContent = t;
        bt.onclick = () => {
          state.theme = i; save('hangulCar.theme', i);
          if (menuWorld) menuWorld.setTheme(i);
          els.forEach(e => e.classList.remove('on')); bt.classList.add('on');
        };
        btns.appendChild(bt); return bt;
      });
      row.appendChild(btns);
      const note = document.createElement('div'); note.className = 'pc-note'; note.textContent = '닫으면 메뉴에도 바로 적용돼요. 우주 기지는 늘 밤이에요.';
      row.appendChild(note);
      box.appendChild(row);
      // 게임 모드
      const row2 = document.createElement('div'); row2.className = 'pc-row';
      const lab2 = document.createElement('label'); lab2.textContent = '게임 모드'; row2.appendChild(lab2);
      const btns2 = document.createElement('div'); btns2.className = 'pc-btns';
      const els2 = [['🎈 놀이 (쉬움)', 'easy'], ['✏️ 획순 (어려움)', 'hard']].map(([t, m]) => {
        const bt = document.createElement('button'); bt.className = 'pc-btn' + (m === state.mode ? ' on' : ''); bt.textContent = t;
        bt.onclick = () => { state.mode = m; save('hangulCar.mode', m); els2.forEach(e => e.classList.remove('on')); bt.classList.add('on'); };
        btns2.appendChild(bt); return bt;
      });
      row2.appendChild(btns2);
      const note2 = document.createElement('div'); note2.className = 'pc-note';
      note2.textContent = '획순 모드: 획 하나에 긴 탈것 한 대, 쓰는 순서대로만 세울 수 있어요. 화면도 차분하게 바뀌어요.';
      row2.appendChild(note2);
      box.appendChild(row2);
    },
  }],
});

export class MenuScene extends Scene {
  enter() {
    menuWorld = this.world;
    const theme = THEMES[state.theme];
    this.theme = theme;
    state.word = null; state.wordIdx = 0; state.wordDefs = null;

    this._title(theme);
    this._themeButtons();
    this._fullscreenButton();
    this._parentButton();
    this._langToggle();
    this._garageButton();
    this._placeButton();
    this._modeToggle();
    if (!TABS_().includes(state.tab)) state.tab = TABS_()[0];
    this._tabs(theme);
    this.cards = null;
    this._showTab(state.tab, true);
  }

  // ── 제목 ──
  _title(theme) {
    const title = L().title;
    try { document.title = L().docTitle || title; } catch (e) {}
    const c = new Container();
    const chars = [...title];
    const texts = chars.map(ch => label(ch, 78, 0xffffff, {
      stroke: theme.textStroke, strokeW: 12, shadow: true, shadowA: 0.45, shadowD: 6, shadowBlur: 6,
    }));
    const gap = 2;
    let total = texts.reduce((s, t) => s + (t.text === ' ' ? 26 : t.width) + gap, -gap);
    let x = -total / 2;
    const palette = [0xffe066, 0xffe066]; // 브랜드 '삡삡'만 노란색
    texts.forEach((t, i) => {
      const w = t.text === ' ' ? 26 : t.width;
      t.x = x + w / 2;
      t.tint = palette[i] ?? 0xffffff;
      x += w + gap;
      c.addChild(t);
      // 통통 튀는 글자 물결
      t.y = -40; t.alpha = 0;
      this.tw(t, { y: 0, alpha: 1 }, { duration: 520, delay: 80 + i * 55, ease: Ease.outBounce }).done.then(() => {
        if (this.dead) return;
        this.tw(t, { y: -9 }, { duration: 720, ease: Ease.inOutSine, yoyo: true, repeat: -1, delay: i * 110 });
      });
    });
    c.position.set(DW / 2 + 40, 118);
    this.view.addChild(c);

    // 제목 옆 자동차 (달려 들어옴)
    const car = new CarView(placeOf(state.place).car || { fire: 'fire:0', build: 'dump:0', snow: 'snowplow:0' }[state.place] || 'coupe:0', { lights: theme.id === 'night' });
    car.setLength(96);
    car.angle = -90;
    car.position.set(-200, 122);
    this.view.addChild(car);
    const carX = DW / 2 - total / 2 - 30;
    this.tw(car, { x: carX }, { duration: 900, ease: Ease.outBack, delay: 150 }).done.then(() => {
      if (this.dead) return;
      this.tw(car, { y: 116 }, { duration: 380, yoyo: true, repeat: -1, ease: Ease.inOutSine });
    });
    this.titleCar = car;

    // 부제목: 탭마다 '삡삡자음 · 배울 글자를 골라보세요!' 처럼 바뀜
    const sub = new Container();
    sub.position.set(DW / 2, 192);
    sub.alpha = 0;
    this.tw(sub, { alpha: 1 }, { duration: 500, delay: 600 });
    this.view.addChild(sub);
    this.subC = sub;
    this.subTheme = theme;
  }

  _setSub(tab, animate) {
    const sub = this.subC;
    if (!sub) return;
    let [name, hint] = (L().subs && L().subs[tab]) || ['', '배울 글자를 골라보세요!'];
    if (state.mode === 'hard') hint = state.lang === 'en' ? 'Park in stroke order!' : '획순대로 차를 세워 봐요!';
    sub.removeChildren().forEach(c => c.destroy());
    const o = { shadow: true, shadowA: 0.5, shadowD: 3, stroke: this.subTheme.textStroke, strokeW: 5 };
    const parts = [];
    if (name) {
      parts.push(label(name, 32, 0xffe066, { ...o, strokeW: 6 }));
      parts.push(label('·', 30, this.subTheme.sub, o));
    }
    parts.push(label(hint, 30, this.subTheme.sub, o));
    const gap = 12;
    const total = parts.reduce((w, t) => w + t.width + gap, -gap);
    let x = -total / 2;
    parts.forEach(t => { t.x = x + t.width / 2; x += t.width + gap; sub.addChild(t); });
    if (animate) {
      sub.scale.set(0.85);
      this.tw(sub.scale, { x: 1, y: 1 }, { duration: 300, ease: Ease.outBack });
    }
  }

  // ── 낮/저녁/밤 ──
  // ── ⚙️ 설정 (일반 설정은 바로 열림, 부모님 설정은 그 안에서 부모님 확인 후) ──
  _themeButtons() {
    const b = new Button(this.world.tweens, {
      w: 136, h: 64, text: '⚙️ 설정', size: 26, colors: BTN.dark, border: 'rgba(255,255,255,0.55)',
      onTap: () => openSettings(() => this.world.goto(MenuScene, {}, { fade: false })),
    });
    b.position.set(DW - 20 - 68, 50);
    this.view.addChild(b);
  }

  // ── 한글 / ABC 전환 ──
  _langToggle() {
    const W = 230, h = 64, segW = (W - 12) / 2;
    const c = new Container();
    c.position.set(110 + W / 2, 52);
    const bg = new Sprite(bakePanel(W, h, { r: h / 2, top: 'rgba(8,16,48,0.62)', bottom: 'rgba(8,16,48,0.5)',
      border: 'rgba(255,255,255,0.35)', borderW: 2, shadow: 0.3, shadowY: 6, blur: 12, gloss: 0.12 }).tex);
    bg.anchor.set(0.5);
    c.addChild(bg);
    const ind = new Sprite(bakePanel(segW, h - 12, { r: (h - 12) / 2, top: BTN.orange[0], bottom: BTN.orange[1],
      border: 'rgba(255,255,255,0.7)', borderW: 2, shadow: 0.25, shadowY: 3, blur: 6, gloss: 0.45 }).tex);
    ind.anchor.set(0.5);
    const langs = ['ko', 'en'];
    ind.x = (langs.indexOf(state.lang) - 0.5) * segW;
    c.addChild(ind);
    ['한글', 'ABC'].forEach((txt, i) => {
      const x = (i - 0.5) * segW;
      const t = label(txt, 28, 0xffffff, { shadow: true, shadowA: 0.35, shadowD: 2 });
      t.x = x;
      t.alpha = langs[i] === state.lang ? 1 : 0.6;
      c.addChild(t);
      const hit = new Graphics().rect(x - segW / 2, -h / 2, segW, h).fill({ color: 0xffffff, alpha: 0.001 });
      hit.eventMode = 'static'; hit.cursor = 'pointer';
      hit.on('pointerdown', e => { e.stopPropagation(); unlockAudio(); });
      hit.on('pointertap', e => {
        e.stopPropagation();
        if (state.lang === langs[i]) return;
        sfx.click();
        state.lang = langs[i];
        save('hangulCar.lang', state.lang);
        state.tab = L().tabs[0];
        this.tw(ind, { x }, { duration: 260, ease: Ease.outBack }).done.then(() => {
          if (!this.dead) this.world.goto(MenuScene, {}, { fade: false });
        });
      });
      c.addChild(hit);
    });
    this.view.addChild(c);
  }

  // ── 아이 돌봄: 첫 터치에 이름 인사, 놀이 시간 확인 ──
  _parentButton() {
    this.listen('pointerdown', () => greetOnce());
    this.tick(() => { checkWarn(); if (timeOver() && !restShown()) showRest(() => {}); });
  }

  // ── 놀이 모드(쉬움) / 획순 모드(어려움) ──
  _modeToggle() {
    const W = 300, h = 58, segW = (W - 12) / 2;
    const c = new Container();
    c.position.set(DW - 20 - W / 2, 128);
    const bg = new Sprite(bakePanel(W, h, { r: h / 2, top: 'rgba(8,16,48,0.62)', bottom: 'rgba(8,16,48,0.5)',
      border: 'rgba(255,255,255,0.35)', borderW: 2, shadow: 0.3, shadowY: 6, blur: 12, gloss: 0.12 }).tex);
    bg.anchor.set(0.5);
    c.addChild(bg);
    const modes = ['easy', 'hard'];
    const ind = new Sprite(bakePanel(segW, h - 10, { r: (h - 10) / 2, top: BTN.teal[0], bottom: BTN.teal[1],
      border: 'rgba(255,255,255,0.7)', borderW: 2, shadow: 0.25, shadowY: 3, blur: 6, gloss: 0.45 }).tex);
    ind.anchor.set(0.5);
    ind.x = (modes.indexOf(state.mode) - 0.5) * segW;
    c.addChild(ind);
    ['🎈 놀이', '✏️ 획순'].forEach((txt, i) => {
      const x = (i - 0.5) * segW;
      const t = label(txt, 25, 0xffffff, { shadow: true, shadowA: 0.35, shadowD: 2 });
      t.x = x;
      t.alpha = modes[i] === state.mode ? 1 : 0.6;
      c.addChild(t);
      const hit = new Graphics().rect(x - segW / 2, -h / 2, segW, h).fill({ color: 0xffffff, alpha: 0.001 });
      hit.eventMode = 'static'; hit.cursor = 'pointer';
      hit.on('pointerdown', e => { e.stopPropagation(); unlockAudio(); });
      hit.on('pointertap', e => {
        e.stopPropagation();
        if (state.mode === modes[i]) return;
        sfx.click();
        state.mode = modes[i];
        save('hangulCar.mode', state.mode);
        speak(i ? '획순 모드' : '놀이 모드');
        this.tw(ind, { x }, { duration: 260, ease: Ease.outBack }).done.then(() => {
          if (!this.dead) this.world.goto(MenuScene, {}, { fade: false });
        });
      });
      c.addChild(hit);
    });
    this.view.addChild(c);
  }

  // ── 장소 고르기 (도시·소방서·공사장·눈 마을) ──
  _placeButton() {
    const cur = placeOf(state.place);
    const b = new Button(this.world.tweens, {
      w: 190, h: 58, text: `${cur.icon} ${cur.name}`, size: 26, colors: BTN.green, border: 'rgba(255,255,255,0.7)',
      onTap: () => this._placePicker(),
    });
    b.position.set(110 + 95, 128);
    this.view.addChild(b);
  }

  _placePicker() {
    if (this.pickerOpen) return;
    this.pickerOpen = true;
    const c = new Container();
    const dim = new Graphics().rect(-400, -400, DW + 800, 1600).fill({ color: 0x050a1e, alpha: 0.72 });
    dim.eventMode = 'static';
    const close = () => { this.pickerOpen = false; c.destroy({ children: true }); };
    dim.on('pointerdown', e => { e.stopPropagation(); close(); });
    c.addChild(dim);
    const t = label('어디에서 주차할까요?', 44, 0xffffff, { stroke: 0x1d2a66, strokeW: 9, shadow: true, shadowA: 0.5, shadowD: 5 });
    t.position.set(DW / 2, 320);
    c.addChild(t);
    PLACES.forEach((p, i) => {
      const active = p.id === state.place;
      const b = new Button(this.world.tweens, {
        w: 220, h: 92, text: `${p.icon} ${p.name}`, size: p.name.length > 3 ? 28 : 32, colors: active ? BTN.blue : BTN.green,
        border: active ? '#ffffff' : 'rgba(255,255,255,0.6)',
        onTap: () => {
          speak(p.name);
          if (p.id === state.place) { close(); return; }
          state.place = p.id; save('hangulCar.place', p.id);
          this.world.setTheme(state.theme);
          this.world.goto(MenuScene, {}, { fade: false });
        },
      });
      b.position.set(DW / 2 + ((i % 5) - 2) * 240, 440 + Math.floor(i / 5) * 120);
      b.scale.set(0);
      this.tw(b.scale, { x: 1, y: 1 }, { duration: 380, delay: i * 60, ease: Ease.outBackBig });
      c.addChild(b);
    });
    c.alpha = 0;
    this.tw(c, { alpha: 1 }, { duration: 200 });
    this.view.addChild(c);
  }

  // ── 자동차 도감 ──
  _garageButton() {
    const b = new Button(this.world.tweens, {
      w: 136, h: 64, text: '🚗 도감', size: 26, colors: BTN.orange, border: 'rgba(255,255,255,0.7)',
      onTap: () => openGarage(),
    });
    b.position.set(DW - 20 - 136 - 14 - 68, 50);
    this.view.addChild(b);
  }

  _fullscreenButton() {
    const can = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
    if (!can) return;
    const b = new Button(this.world.tweens, {
      w: 68, h: 68, colors: BTN.dark, icon: fullscreenIcon(30), border: 'rgba(255,255,255,0.35)',
      onTap: () => {
        const d = document;
        if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
        else (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen).call(d.documentElement);
      },
    });
    b.position.set(52, 52);
    this.view.addChild(b);
  }

  // ── 탭 ──
  _tabs(theme) {
    const TABS = TABS_();
    const segW = 170, h = 66, W = segW * TABS.length + 12;
    const c = new Container();
    c.position.set(DW / 2, 266);
    const bg = new Sprite(bakePanel(W, h, { r: h / 2, top: 'rgba(8,16,48,0.62)', bottom: 'rgba(8,16,48,0.5)',
      border: 'rgba(255,255,255,0.35)', borderW: 2, shadow: 0.3, shadowY: 6, blur: 12, gloss: 0.12 }).tex);
    bg.anchor.set(0.5);
    c.addChild(bg);
    const ind = new Sprite(bakePanel(segW - 8, h - 12, { r: (h - 12) / 2, top: BTN.blue[0], bottom: BTN.blue[1],
      border: 'rgba(255,255,255,0.7)', borderW: 2, shadow: 0.25, shadowY: 3, blur: 6, gloss: 0.45 }).tex);
    ind.anchor.set(0.5);
    c.addChild(ind);
    this.tabInd = ind;
    this.tabLabels = [];
    TABS.forEach((tab, i) => {
      const x = (i - 1) * segW;
      const n = CHAR_GROUPS[tab] ? CHAR_GROUPS[tab].length : 0;
      const t = label(tab + (n ? `  ${n}` : ''), 30, 0xffffff, { shadow: true, shadowA: 0.35, shadowD: 2 });
      t.x = x;
      c.addChild(t);
      this.tabLabels.push(t);
      const hit = new Graphics().rect(x - segW / 2, -h / 2, segW, h).fill({ color: 0xffffff, alpha: 0.001 });
      hit.hitArea = new Rectangle(x - segW / 2, -h / 2, segW, h);
      hit.eventMode = 'static'; hit.cursor = 'pointer';
      hit.on('pointerdown', e => { e.stopPropagation(); unlockAudio(); });
      hit.on('pointertap', e => {
        e.stopPropagation();
        if (state.tab === tab) return;
        sfx.click();
        this._showTab(tab);
      });
      c.addChild(hit);
    });
    this.view.addChild(c);
    this.tabC = c;
    this.segW = segW;
  }

  _showTab(tab, first = false) {
    state.tab = tab;
    const i = TABS_().indexOf(tab);
    const x = (i - 1) * this.segW;
    if (first) this.tabInd.x = x;
    else this.tw(this.tabInd, { x }, { duration: 320, ease: Ease.outBack });
    this.tabLabels.forEach((t, k) => { t.alpha = k === i ? 1 : 0.6; });
    this._setSub(tab, !first);

    if (this.cards) {
      const old = this.cards;
      this.tw(old, { alpha: 0, y: old.y + 20 }, { duration: 160 }).done.then(() => old.destroy({ children: true }));
    }
    this.cards = null;
    if (tab === '단어') { this._showWordUI(); return; }
    this._hideWordUI();
    this._cards(CHAR_GROUPS[tab], tab);
  }

  // ── 글자 카드 ──
  _cards(list, tab) {
    const dark = this.theme.card === 'dark';
    const many = list.length > 14;
    const cw = many ? 118 : 150, ch = cw, gap = many ? 16 : 24;
    const perRow = many ? 9 : list.length > 10 ? 7 : 5;
    const k = cw / 150;
    const first = TABS_().indexOf(tab) === 0;
    const rows = Math.ceil(list.length / perRow);
    const totalH = rows * ch + (rows - 1) * gap;
    const c = new Container();
    const top = 345 + (800 - 345 - 30 - totalH) / 2;
    const panel = bakePanel(cw, ch, dark
      ? { r: 30, top: '#2a3f72', bottom: '#131d3e', border: '#6f93e6', borderW: 3, shadow: 0.5, shadowY: 10, blur: 16, gloss: 0.18 }
      : { r: 30, top: '#ffffff', bottom: '#e1eaff', border: '#ffffff', borderW: 3, shadow: 0.35, shadowY: 10, blur: 16, gloss: 0.5 });
    const letterColor = first ? (dark ? 0x9fd0ff : 0x1d3f9e) : (dark ? 0xffa8c6 : 0xd6406a);
    const glowColor = first ? 0x5aa9ff : 0xff6f9f;

    list.forEach((chr, idx) => {
      const row = Math.floor(idx / perRow), col = idx % perRow;
      const inRow = row === rows - 1 ? list.length - row * perRow : perRow;
      const rowW = inRow * cw + (inRow - 1) * gap;
      const x = (DW - rowW) / 2 + col * (cw + gap) + cw / 2;
      const y = top + row * (ch + gap) + ch / 2;

      const card = new Container();
      card.position.set(x, y);
      const glow = glowSprite(glowColor, 2.0, 0);
      card.addChild(glow);
      const bg = new Sprite(panel.tex); bg.anchor.set(0.5); card.addChild(bg);
      const t = label(chr, Math.round(96 * k), letterColor, { shadow: dark ? 0x000000 : 0x7090d0, shadowA: dark ? 0.5 : 0.25, shadowD: 4 });
      t.y = -14 * k;
      card.addChild(t);

      // 자동차 대수 칩
      const chip = new Container();
      chip.y = 50 * k;
      chip.scale.set(Math.max(0.85, k));
      const chipBg = new Graphics().roundRect(-40, -15, 80, 30, 15)
        .fill({ color: dark ? 0x0a1230 : 0x1d3f9e, alpha: dark ? 0.75 : 0.12 });
      chip.addChild(chipBg);
      const hard = state.mode === 'hard';
      if (hard) {
        const pen = label('✏️', 18, 0xffffff, { shadow: false }); pen.x = -20;
        chip.addChild(pen);
      } else {
        const mini = new CarView(randomVehicle('city')); mini.setLength(30); mini.angle = -90; mini.x = -16;
        mini.shadow.visible = false;
        chip.addChild(mini);
      }
      const cnt = label(hard ? `${strokeCount(chr)}획` : `${carCount(chr)}`, 22, dark ? 0xcfe2ff : 0x1d3f9e);
      cnt.x = hard ? 12 : 15; cnt.y = -1;
      chip.addChild(cnt);
      card.addChild(chip);

      card.eventMode = 'static';
      card.cursor = 'pointer';
      card.hitArea = new Rectangle(-cw / 2, -ch / 2, cw, ch);
      card.scale.set(0);
      this.tw(card.scale, { x: 1, y: 1 }, { duration: 480, delay: 120 + idx * 40, ease: Ease.outBackBig });
      card.on('pointerover', () => {
        this.world.tweens.killOf(card.scale);
        this.tw(card.scale, { x: 1.08, y: 1.08 }, { duration: 180, ease: Ease.outBack });
        this.tw(card, { y: y - 8 }, { duration: 180 });
        this.tw(glow, { alpha: 0.55 }, { duration: 200 });
      });
      card.on('pointerout', () => {
        this.world.tweens.killOf(card.scale);
        this.tw(card.scale, { x: 1, y: 1 }, { duration: 200 });
        this.tw(card, { y }, { duration: 200 });
        this.tw(glow, { alpha: 0 }, { duration: 200 });
      });
      card.on('pointerdown', e => { e.stopPropagation(); unlockAudio(); this.tw(card.scale, { x: 0.94, y: 0.94 }, { duration: 90 }); });
      card.on('pointertap', e => {
        e.stopPropagation();
        sfx.click();
        this.world.goto(playScene(), { ch: chr });
      });
      c.addChild(card);
    });
    this.view.addChild(c);
    this.cards = c;
  }

  // ── 단어 입력 (HTML) ──
  _showWordUI() {
    const el = document.getElementById('wordUI');
    const lang = L();
    el.querySelector('.word-title').textContent = lang.wordTitle;
    const inputEl = document.getElementById('wordInput');
    inputEl.placeholder = lang.placeholder;
    inputEl.maxLength = lang.max;
    if (inputEl.value && !lang.valid.test(inputEl.value.trim())) inputEl.value = '';
    const chipsEl = document.getElementById('wordChips');
    chipsEl.innerHTML = '';
    lang.chips.forEach(w => { const b = document.createElement('button'); b.dataset.word = w; b.textContent = w; chipsEl.appendChild(b); });
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    document.getElementById('wordErr').textContent = '';
    this.world.placeOverlay(el, DW / 2, 545);
    const input = document.getElementById('wordInput');
    setTimeout(() => { if (!this.dead && state.tab === '단어') input.focus(); }, 250);

    if (!this._wordBound) {
      this._wordBound = true;
      this._onStart = () => this._startWord();
      this._onKey = e => { if (e.key === 'Enter') this._startWord(); };
      this._onChip = e => {
        const b = e.target.closest('[data-word]');
        if (!b) return;
        input.value = b.dataset.word;
        this._startWord();
      };
      document.getElementById('wordStartBtn').addEventListener('click', this._onStart);
      input.addEventListener('keydown', this._onKey);
      document.getElementById('wordChips').addEventListener('click', this._onChip);
    }
  }

  _hideWordUI() {
    const el = document.getElementById('wordUI');
    el.hidden = true;
    el.classList.remove('show');
  }

  async _startWord() {
    const input = document.getElementById('wordInput');
    const err = document.getElementById('wordErr');
    const raw = input.value.trim().replace(/\s+/g, '');
    if (!raw) { err.textContent = '글자를 입력해 주세요'; return; }
    const chars = [...raw];
    const lang = L();
    if (chars.length > lang.max) { err.textContent = `최대 ${lang.max}글자까지 할 수 있어요`; return; }
    if (!lang.valid.test(raw)) { err.textContent = lang.invalidMsg; return; }
    err.textContent = '';
    unlockAudio();
    input.blur();
    await this.world.ensureFont(raw);
    state.word = chars;
    state.wordIdx = 0;
    state.wordDefs = chars.map(c => getCharDef(c));
    this._hideWordUI();
    this.world.goto(playScene(), { ch: chars[0], wordMode: true });
  }

  onLayout() {
    const el = document.getElementById('wordUI');
    if (!el.hidden) this.world.placeOverlay(el, DW / 2, 545);
  }

  onDestroy() {
    this._hideWordUI();
    if (this._wordBound) {
      document.getElementById('wordStartBtn').removeEventListener('click', this._onStart);
      document.getElementById('wordInput').removeEventListener('keydown', this._onKey);
      document.getElementById('wordChips').removeEventListener('click', this._onChip);
    }
  }
}

// 도감은 페이지를 옮기지 않고 같은 화면 위에 띄운다 (전체 화면이 풀리지 않도록)
function openGarage() {
  if (document.getElementById('garageFrame')) return;
  const f = document.createElement('iframe');
  f.id = 'garageFrame';
  f.src = 'garage.html?embed=1';
  f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9999;background:#0f1838';
  const close = e => { if (e.data === 'closeGarage') { f.remove(); window.removeEventListener('message', close); } };
  window.addEventListener('message', close);
  document.body.appendChild(f);
}
