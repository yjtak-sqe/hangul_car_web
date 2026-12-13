import { Container, Sprite, Graphics, Rectangle } from 'pixi.js';
import { Scene } from './scene.js';
import { DW, DH, state, save, load } from '../config.js';
import { THEMES, TEX, bakeToyBox, bakePanel, bakeGift } from '../art.js';
import { randomVehicles, boxVehicles, vehicleInfo, BUNDLES, engineKind, hornKind, prebake } from '../vehicles.js';
import { CHAR_GROUPS, LANGS } from '../data.js';
import { buildLayout, GLYPH_S, roadPoint, roadLength } from '../strokes.js';
import { bakeParkingLot } from '../lot.js';
import { placeOf } from '../places.js';
import { care, withName, callName, timeOver, timeLeft, checkWarn, showRest, restShown } from '../parent.js';
import { Ease } from '../tween.js';
import { Button, BTN, label, speakerIcon, checkIcon, glowSprite, musicIcon } from '../ui.js';
import { CarView, Particles } from '../fx.js';
import { playBgm, stopBgm, speak, preloadSpeech, sfx, unlockAudio, isMusicOn, setMusic, engine, horn, speakThen, sayAfter, afterSpeech } from '../audio.js';
import { MenuScene } from './menu.js';

// 배치 영역 (설계 좌표)
const LOT = { x: 24, y: 96, w: 1000, h: 696 };
const BOX = { x: 1052, y: 104, w: 206, h: 676 };

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const angDiff = (a, b) => ((b - a + 540) % 360) - 180;



export class GameScene extends Scene {
  enter() {
    this.theme = THEMES[placeOf(state.place).night ? 2 : state.theme];
    this.night = this.theme.id === 'night';
    this.ch = this.params.ch;
    this.wordMode = !!this.params.wordMode;
    this.slots = [];
    this.ground = [];
    this.filled = 0;
    this.held = null;
    this.won = false;

    this.layers = {
      lot: new Container(), slots: new Container(), hint: new Container(), cars: new Container(),
      box: new Container(), pick: new Container(), ui: new Container(), smoke: new Container(), drag: new Container(), fx: new Container(), top: new Container(),
    };
    // 주차장 쪽(field)과 장난감 통(box)은 따로 움직일 수 있게 (통을 왼쪽/오른쪽으로 옮기기)
    this.field = new Container();
    this.field.addChild(this.layers.lot, this.layers.slots, this.layers.hint, this.layers.cars);
    this.view.addChild(this.field);
    ['box', 'pick', 'ui', 'smoke', 'drag', 'fx', 'top'].forEach(k => this.view.addChild(this.layers[k]));
    this.boxSide = state.boxSide === 'left' ? 'left' : 'right';
    const off = this._sideOffsets(this.boxSide);
    this.field.x = off.f;
    this.particles = new Particles(this.app, this.layers.fx);
    this.smoke = new Particles(this.app, this.layers.smoke);   // 배기가스 (차 아래에)

    this._makeLot();
    this._makeBox();
    this._makeUI();
    this._input();
    this.tick(t => this._update(t.deltaMS / 1000));
    this.tick(() => {
      checkWarn();
      // 놀이 시간이 끝났을 때
      //  - 아직 한 대도 안 세웠으면 (새 글자에 막 들어왔으면) 바로 쉬는 화면
      //  - 글자를 하는 중이면 끝까지 하게 두고, 완성하면 완성 안내 뒤에 쉬는 화면(_winPanel)
      //  - 하다가 멈춘 채 3분이 더 지나면 그래도 쉬는 화면
      if (!timeOver() || restShown() || this.won) return;
      const over = -timeLeft();
      if ((this.filled === 0 && !this.held) || over > 180000) {
        engine.stop();
        showRest(() => this.world.goto(MenuScene));
      }
    });
    this.time = 0;
    playBgm(this.ch);

    // 등장 연출
    this.layers.lot.alpha = 0; this.layers.lot.y = 30;
    this.tw(this.layers.lot, { alpha: 1, y: 0 }, { duration: 500, ease: Ease.outCubic });
    this.slots.forEach((s, i) => {
      s.g.scale.set(0);
      this.tw(s.g.scale, { x: 1, y: 1 }, { duration: 380, delay: 200 + i * 28, ease: Ease.outBackBig });
    });
    this.layers.box.x = off.b + (this.boxSide === 'right' ? 260 : -260);
    this.tw(this.layers.box, { x: off.b }, { duration: 600, delay: 120, ease: Ease.outBack });
  }

  onDestroy() {
    stopBgm();
    engine.stop(true);
    this.particles.destroy();
    this.smoke.destroy();
  }

  // ═══════════════════════ 주차장 ═══════════════════════
  _makeLot() {
    const lay = buildLayout(this.ch, GLYPH_S);
    const { bounds: b, d } = lay;
    const pad = d * 0.78;
    const gw = b.x1 - b.x0, gh = b.y1 - b.y0;
    const cx = LOT.x + LOT.w / 2 + 40, cy = LOT.y + LOT.h / 2;
    const ox = cx - (b.x0 + gw / 2), oy = cy - (b.y0 + gh / 2);
    const night = this.night;

    // 잔디 광장 + 글자 모양 도로 + 주차선 (한 장으로 구움)
    const roadW = d * 0.86;
    const lot = bakeParkingLot(lay, this.theme, pad, roadW, state.place);
    const lotSp = new Sprite(lot.tex);
    lotSp.position.set(ox + lot.x, oy + lot.y);
    this.layers.lot.addChild(lotSp);
    const pw = gw + pad * 2;
    // 밤: 가로등 불빛
    if (night) {
      lot.lamps.forEach((l, i) => {
        const gl = glowSprite(0xffe9a8, 1.5, 0.55);
        gl.position.set(ox + l.hx, oy + l.hy);
        this.layers.lot.addChild(gl);
        this.tw(gl, { alpha: 0.4 }, { duration: 1400 + i * 120, yoyo: true, repeat: -1, ease: Ease.inOutSine });
      });
    }

    lay.slots.forEach(sl => this.slots.push({ x: ox + sl.x, y: oy + sl.y, angle: sl.angle, cs: sl.cs, road: sl.road, s: sl.s }));
    this.roads = lay.roads.map(r => r.pts.map(([x, y]) => [ox + x, oy + y]));
    this.cs = d;
    this.total = this.slots.length;
    this.slots.forEach((sl, i) => { sl.i = i; this._drawSlot(sl); });
    this._label(cx - pw / 2 - 86, cy);
    this._makeHints();
  }

  _label(x, y) {
    preloadSpeech(this.ch);
    if (this.wordMode && state.word) preloadSpeech(Array.isArray(state.word) ? state.word.join('') : String(state.word));
    const c = new Container();
    c.position.set(Math.max(LOT.x + 70, x), y);
    const glow = glowSprite(0xffd23f, 1.6, 0.35);
    glow.y = -40;
    c.addChild(glow);
    const t = label(this.ch, 84, 0xffd23f, { stroke: 0x3a2400, strokeW: 11, shadow: true, shadowA: 0.5, shadowD: 5 });
    t.y = -40;
    c.addChild(t);
    const btn = new Button(this.world.tweens, {
      w: 70, h: 70, colors: BTN.orange, icon: speakerIcon(32), onTap: () => {
        speak(this.ch, 'letter');
        this.tw(t.scale, { x: 1.25, y: 1.25 }, { duration: 160, yoyo: true, ease: Ease.outCubic });
      },
    });
    btn.y = 60;
    c.addChild(btn);
    this.field.addChild(c);
    this.labelText = t;
    this.labelC = c;
    this.tw(glow, { alpha: 0.12 }, { duration: 1100, yoyo: true, repeat: -1, ease: Ease.inOutSine });
  }

  /** 주차칸 하나를 상태에 맞게 다시 그림 (칸 방향 = 획 방향) */
  _drawSlot(s) {
    if (!s.g) {
      s.g = new Graphics();
      s.g.position.set(s.x, s.y);
      this.layers.slots.addChild(s.g);
    }
    const g = s.g;
    g.clear();
    g.angle = s.angle;
    const cs = s.cs;
    if (!s.car) {
      // 빈 칸: 주차선은 바닥 텍스처에 그려져 있음
    } else {
      const sw = cs * 0.6, sh = cs * 1.0;
      g.roundRect(-sw / 2, -sh / 2, sw, sh, 10).fill({ color: 0x2bd96b, alpha: 0.3 });
      g.roundRect(-sw / 2, -sh / 2, sw, sh, 10).stroke({ width: 2.5, color: 0x7dffb0, alpha: 0.9 });
    }
  }

  _makeHints() {
    // 끌고 있는 차가 들어갈 칸 표시 (순서 안내는 하지 않음: 아무 칸에나 자유롭게)
    this.target = new Graphics();
    this.target.visible = false;
    this.layers.hint.addChild(this.target);
    this.targetGlow = glowSprite(0xffe066, this.cs / 55, 0.6);
    this.targetGlow.visible = false;
    this.layers.hint.addChild(this.targetGlow);
  }

  _moveNextGlow() {}

  _carLen(s) { return s.cs * 0.9; }

  // ═══════════════════════ 장난감 통 ═══════════════════════
  _makeBox() {
    const { tex, m } = bakeToyBox(BOX.w, BOX.h);
    const box = new Sprite(tex); box.position.set(BOX.x - m, BOX.y - m);
    this.layers.box.addChild(box);

    // 통 위 이름표 자리: 누르면 다른 선물 상자로 바꾸기
    this.giftBtn = new Button(this.world.tweens, {
      w: 180, h: 48, r: 24, text: '🎁 다른 선물', size: 23, colors: BTN.pink, border: 'rgba(255,240,210,0.9)',
      onTap: () => this._changeGift(),
    });
    this.giftBtn.position.set(BOX.x + BOX.w / 2, BOX.y + 2);

    // 남은 자동차 수
    const cp = new Sprite(bakePanel(176, 40, { r: 20, top: '#3b2414', bottom: '#2a170b', border: '#f2d6a2', borderW: 2.5,
      shadow: 0.3, shadowY: 3, blur: 6, gloss: 0.15 }).tex);
    cp.anchor.set(0.5);
    cp.position.set(BOX.x + BOX.w / 2, BOX.y + BOX.h - 2);
    this.layers.box.addChild(cp);
    this.boxCount = label('자동차 0대', 22, 0xffe9b8, { shadow: false });
    this.boxCount.position.set(cp.x, cp.y);
    this.layers.box.addChild(this.boxCount);

    // 보이는 칸 14개 (2열 × 7줄), 나머지는 통 속에 (stock)
    const rows = 7;
    const top = BOX.y + 34, bottom = BOX.y + BOX.h - 30;
    const sp = (bottom - top) / rows;
    this.boxLen = 86;
    this.boxSlots = [];
    for (let i = 0; i < rows * 2; i++) {
      const col = i % 2, row = Math.floor(i / 2);
      this.boxSlots.push({ x: BOX.x + (col === 0 ? BOX.w * 0.28 : BOX.w * 0.72), y: top + row * sp + sp / 2, car: null });
    }
    this.stock = [];
    this._updateBoxCount();

    this._makeHandle();
    this.layers.box.addChild(this.giftBtn);
    if (this.params.keepBox && state.boxTheme) this._fillBox(state.boxTheme, 300);
    else this._boxPicker();
  }

  _stockSize() { return Math.min(80, this.total + Math.max(6, Math.ceil(this.total * 0.35))); }

  _fillBox(theme, delay = 0) {
    state.boxTheme = theme;
    // 넉넉히 채워서 여러 종류가 차례로 나오게 (선물 하나 = 30종 이상)
    const need = Math.max(32, this.boxSlots.length, this._stockSize() - (this.filled || 0));
    this.stock = boxVehicles(need, theme, 0.05);
    prebake(this.stock);
    this._updateBoxCount();
    this.boxSlots.forEach((bs, i) => this.wait(delay + i * 70).then(() => this._popInto(bs)));
  }

  /** 통 속에서 한 대를 뽑아 빈 칸에 올림 */
  _popInto(bs) {
    if (this.dead || bs.car || !this.stock.length) return;
    const id = this.stock.shift();
    const car = new CarView(id);
    car.angle = 90;
    car.position.set(bs.x, bs.y);
    car.setLength(1);
    this.layers.box.addChild(car);
    bs.car = car;
    const o = { k: 0 };
    this.tw(o, { k: 1 }, { duration: 420, ease: Ease.outBackBig, onUpdate: () => { if (!car.destroyed && car.parent === this.layers.box) car.setLength(Math.max(1, this._boxLenOf(car) * o.k)); } });
    sfx.pop();
    if (car.rare) {
      this.particles.burst(bs.x + this.layers.box.x, bs.y, { n: 18, speed: 260, size: 0.6, colors: [0xffe066, 0xffffff, 0xffb300] });
      this._toast('✨ 황금 자동차가 나왔어요!', bs.x + this.layers.box.x + (this.boxSide === 'right' ? -240 : 240), bs.y);
      sfx.rare();
    } else {
      this.particles.burst(bs.x + this.layers.box.x, bs.y, { n: 6, speed: 120, size: 0.32 });
    }
    this._updateBoxCount();
  }

  _boxLenOf(car) { return this.boxLen / Math.max(1, car.size); }

  _refillLater(bs) { this.wait(380).then(() => this._popInto(bs)); }

  _updateBoxCount() {
    const n = this.stock.length + this.boxSlots.filter(b => b.car).length;
    this.boxCount.text = `자동차 ${n}대`;
  }

  _toast(text, x, y) {
    const c = new Container();
    const t = label(text, 26, 0x5a3a00, { shadow: false });
    const bg = new Sprite(bakePanel(Math.ceil(t.width) + 40, 52, { r: 26, top: '#fffbe6', bottom: '#ffe9a8', border: '#ffc93c', borderW: 3,
      shadow: 0.35, shadowY: 5, blur: 10, gloss: 0.5 }).tex);
    bg.anchor.set(0.5);
    c.addChild(bg, t);
    c.position.set(Math.max(180, Math.min(DW - 200, x)), y);
    c.scale.set(0.3);
    this.layers.top.addChild(c);
    this.tw(c.scale, { x: 1, y: 1 }, { duration: 420, ease: Ease.outBackBig });
    this.tw(c, { y: y - 30, alpha: 0 }, { duration: 600, delay: 1500 }).done.then(() => !c.destroyed && c.destroy({ children: true }));
  }

  /** 통에 남은 차를 비우고 선물 상자를 다시 고르기 (세워 둔 차와 바닥의 차는 그대로) */
  _changeGift() {
    if (this.won || this.picking || this.held || this.world.busy) return;
    sfx.click();
    this.boxSlots.forEach(bs => {
      const car = bs.car;
      if (!car) return;
      bs.car = null;
      this.tw(car.scale, { x: 0.2, y: 0.2 }, { duration: 220 });
      this.tw(car, { alpha: 0 }, { duration: 220 }).done.then(() => !car.destroyed && car.destroy({ children: true }));
    });
    this.stock = [];
    this._updateBoxCount();
    this.wait(250).then(() => !this.dead && this._boxPicker());
  }

  // ── 시작할 때 선물 상자 고르기 ──
  _boxPicker() {
    this.picking = true;
    if (this.labelC) this.labelC.visible = false;      // 왼쪽 상자와 겹치지 않게 잠시 숨김
    const c = new Container();
    this.layers.pick.addChild(c);      // 메뉴 버튼(ui)은 위에 남겨 둠
    const dim = new Graphics().rect(-400, -400, DW + 800, DH + 800).fill({ color: 0x050a1e, alpha: 0.55 });
    dim.eventMode = 'static';
    dim.on('pointerdown', e => e.stopPropagation());
    c.addChild(dim);
    dim.alpha = 0;
    this.tw(dim, { alpha: 1 }, { duration: 250 });

    const title = label('선물 상자를 하나 골라 보세요!', 40, 0xffffff, { stroke: 0x1d2a66, strokeW: 9, shadow: true, shadowA: 0.5, shadowD: 5 });
    title.position.set(DW / 2, 168);
    c.addChild(title);
    title.alpha = 0;
    this.tw(title, { alpha: 1 }, { duration: 300, delay: 150 });

    // 꾸러미 중 5개를 무작위로 (황금 상자는 가끔만), 상자 포장도 무작위
    const WRAPS = [['#ff5c7a', '#ffe066'], ['#3e8bff', '#ffffff'], ['#2ec27e', '#ff9fd0'], ['#9b5cff', '#ffe066'],
      ['#ff9f2e', '#3e8bff'], ['#00b8d9', '#ff5c7a'], ['#ff6fb5', '#ffffff'], ['#6d4cff', '#7cf0c8'],
      ['#e8483f', '#ffffff'], ['#1fbf9f', '#ffe066'], ['#ffb02e', '#ff5c7a'], ['#4a7dff', '#ffb6e0']];
    const N = 10;
    // 최근에 연 꾸러미는 뒤로 미뤄서, 아직 안 열어 본 꾸러미가 먼저 나오게
    const recent = load('hangulCar.recentBundles', []);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const all = BUNDLES.filter(b => !b.special);
    const pool = [...mix(all.filter(b => !recent.includes(b.id))), ...mix(all.filter(b => recent.includes(b.id)))];
    const picks = mix(pool.slice(0, N));
    // 고른 장소에 어울리는 꾸러미: 최근에 열지 않았을 때만 하나 넣어 줌
    const pb = placeOf(state.place).bundle;
    if (pb && !recent.includes(pb) && !picks.some(b => b.id === pb)) picks[Math.floor(Math.random() * N)] = BUNDLES.find(b => b.id === pb);
    if (Math.random() < 0.2) {
      const gi = picks.findIndex(b => b.id !== pb);
      picks[gi >= 0 ? gi : 0] = BUNDLES.find(b => b.id === 'gold');
    }
    const wraps = WRAPS.slice().sort(() => Math.random() - 0.5);
    const BOXES = picks.map((bd, i) => ({ theme: bd.id, name: bd.name, gold: !!bd.special,
      color: bd.special ? '#e6b422' : wraps[i][0], ribbon: bd.special ? '#fff6c8' : wraps[i][1] }));
    let chosen = false;
    const gifts = BOXES.map((bx, i) => {
      const g = new Container();
      g.position.set(DW / 2 + ((i % 5) - 2) * 206, 372 + Math.floor(i / 5) * 248);
      const base = 0.72;
      const glow = glowSprite(0xfff1b0, 2.4, 0.0);
      g.addChild(glow);
      const sp = new Sprite(bakeGift(bx.color, bx.ribbon));
      sp.anchor.set(0.5, 0.55);
      g.addChild(sp);
      const q = label('?', 64, 0xffffff, { stroke: 0x000000, strokeW: 0, shadow: true, shadowA: 0.35, shadowD: 3 });
      q.position.set(0, 22);
      g.addChild(q);
      if (bx.gold) {
        // 황금 상자는 늘 반짝반짝
        glow.tint = 0xffd24d;
        glow.alpha = 0.55;
        this.tw(glow, { alpha: 0.25 }, { duration: 700, yoyo: true, repeat: -1, ease: Ease.inOutSine });
        this.tick(t => { if (!g.destroyed && g.alpha > 0.5 && Math.random() < t.deltaMS / 250) this.particles.burst(g.x + (Math.random() - 0.5) * 140, g.y - 40 + (Math.random() - 0.5) * 120, { n: 3, speed: 60, size: 0.3, colors: [0xffe066, 0xffffff] }); });
      }
      g.eventMode = 'static'; g.cursor = 'pointer';
      g.hitArea = new Rectangle(-100, -110, 200, 220);
      g.scale.set(0);
      this.tw(g.scale, { x: base, y: base }, { duration: 520, delay: 150 + i * 60, ease: Ease.outBackBig });
      this.tw(sp, { rotation: 0.06 }, { duration: 520 + i * 60, yoyo: true, repeat: -1, ease: Ease.inOutSine, delay: i * 150 });
      g.on('pointerover', () => { if (!chosen) this.tw(glow, { alpha: 0.6 }, { duration: 200 }); });
      g.on('pointerout', () => { if (!chosen && !bx.gold) this.tw(glow, { alpha: 0 }, { duration: 200 }); });
      g.on('pointerdown', e => { e.stopPropagation(); unlockAudio(); });
      g.on('pointertap', e => {
        e.stopPropagation();
        if (chosen) return;
        chosen = true;
        this._openGift(c, gifts, i, bx, sp, q, glow, title);
      });
      c.addChild(g);
      return g;
    });
  }

  async _openGift(c, gifts, i, bx, sp, q, glow, title) {
    sfx.click();
    if (!bx.gold) save('hangulCar.recentBundles', [bx.theme, ...load('hangulCar.recentBundles', []).filter(x => x !== bx.theme)].slice(0, 5));
    gifts.forEach((g, k) => { if (k !== i) this.tw(g, { alpha: 0 }, { duration: 250 }); });
    this.tw(title, { alpha: 0 }, { duration: 200 });
    const g = gifts[i];
    this.world.tweens.killOf(sp);
    this.tw(g, { x: DW / 2, y: DH / 2 + 10 }, { duration: 420, ease: Ease.outCubic });
    this.tw(g.scale, { x: 1.35, y: 1.35 }, { duration: 420, ease: Ease.outBack });
    this.tw(glow, { alpha: 0.9 }, { duration: 300 });
    await this.wait(440);
    // 흔들흔들
    for (let k = 0; k < 3; k++) {
      sfx.pick();
      await this.tw(sp, { rotation: k % 2 ? -0.18 : 0.18 }, { duration: 110 }).done;
    }
    await this.tw(sp, { rotation: 0 }, { duration: 90 }).done;
    if (this.dead) return;
    // 펑!
    sfx.win();
    sp.visible = false; q.visible = false;
    this.particles.burst(DW / 2, DH / 2, { n: 26, speed: 420, size: 0.8, colors: [0xffffff, 0xffe066, 0xff9fd0, 0x8ef0ff] });
    this.particles.confetti(DW, { n: 60 });
    const name = label(bx.name, 56, 0xffffff, { stroke: 0x1d2a66, strokeW: 10, shadow: true, shadowA: 0.5, shadowD: 6 });
    name.position.set(DW / 2, DH / 2 - 10);
    name.scale.set(0.3);
    c.addChild(name);
    this.tw(name.scale, { x: 1, y: 1 }, { duration: 600, ease: Ease.outElastic });
    // 미리 보기 자동차 3대가 통으로 날아감
    randomVehicles(3, bx.theme).forEach((id, k) => {
      const car = new CarView(id); car.setLength(110); car.angle = -90 + (k - 1) * 20;
      car.position.set(DW / 2 + (k - 1) * 130, DH / 2 + 90);
      c.addChild(car);
      this.tw(car, { x: BOX.x + BOX.w / 2, y: BOX.y + 120 + k * 120, angle: 90, alpha: 0.2 }, { duration: 650, delay: 700 + k * 120, ease: Ease.inCubic });
    });
    await this.wait(1400);
    if (this.dead) return;
    await this.tw(c, { alpha: 0 }, { duration: 300 }).done;
    c.destroy({ children: true });
    this.picking = false;
    if (this.labelC) { this.labelC.visible = true; this.labelC.alpha = 0; this.tw(this.labelC, { alpha: 1 }, { duration: 300 }); }
    this._fillBox(bx.theme, 0);
  }

  _newCar(type, lights) {
    return new CarView(type, { lights });
  }

  _inBox(p) {
    const b = this._toBox(p);
    return b.x >= BOX.x - 8 && b.x <= BOX.x + BOX.w + 8 && b.y >= BOX.y && b.y <= BOX.y + BOX.h;
  }

  _toField(p) { return { x: p.x - this.field.x, y: p.y - this.field.y }; }
  _toBox(p) { return { x: p.x - this.layers.box.x, y: p.y - this.layers.box.y }; }
  /** 화면 위치를 그대로 둔 채 다른 층으로 옮기기 */
  _reparent(obj, layer) {
    const gp = obj.parent ? obj.parent.toGlobal(obj.position) : null;
    layer.addChild(obj);
    if (gp) obj.position.copyFrom(layer.toLocal(gp));
  }
  _sideOffsets(side) { return side === 'left' ? { f: 236, b: 22 - BOX.x } : { f: 0, b: 0 }; }

  /**
   * 바닥 차가 놓일 수 있는 안전한 위치 (주차장 좌표).
   * fieldX: 주차장 묶음의 x 이동량, side: 장난감 통 위치, len: 차 길이
   */
  _safeGround(x, y, fieldX, side, len) {
    const m = Math.max(30, len * 0.55);
    const minGX = (side === 'left' ? BOX.w + 40 : 0) + m;            // 화면 좌표 기준 범위
    const maxGX = (side === 'left' ? DW : BOX.x - 18) - m;
    const gx = Math.max(minGX, Math.min(maxGX, x + fieldX));
    const gy = Math.max(96 + m * 0.6, Math.min(DH - m * 0.6, y));
    return { x: gx - fieldX, y: gy };
  }

  /** 장난감 통을 반대쪽으로 옮기기 (게임 중에도 가능) */
  _flipBox() {
    if (this.flipping) return;
    this.flipping = true;
    this.boxSide = this.boxSide === 'right' ? 'left' : 'right';
    state.boxSide = this.boxSide;
    save('hangulCar.boxSide', this.boxSide);
    const off = this._sideOffsets(this.boxSide);
    sfx.drop();
    this.tw(this.field, { x: off.f }, { duration: 480, ease: Ease.inOutCubic });
    // 바닥에 둔 차가 화면 밖이나 통 아래로 밀려나지 않게 같이 옮겨 줌
    for (const car of this.ground) {
      const safe = this._safeGround(car.x, car.y, off.f, this.boxSide, car.len);
      if (safe.x !== car.x || safe.y !== car.y) this.tw(car, { x: safe.x, y: safe.y }, { duration: 480, ease: Ease.inOutCubic });
    }
    this.tw(this.layers.box, { x: off.b }, { duration: 520, ease: Ease.inOutCubic }).done.then(() => {
      this.flipping = false;
      if (!this.dead) this._makeHandle();
    });
    if (this.handle) { this.handle.destroy({ children: true }); this.handle = null; }
  }

  /** 통 옆에 붙은 손잡이 (누르면 반대쪽으로) */
  _makeHandle() {
    if (this.handle) this.handle.destroy({ children: true });
    const right = this.boxSide === 'right';
    const b = new Button(this.world.tweens, {
      w: 40, h: 96, r: 18, text: right ? '◀' : '▶', size: 24, colors: ['#c98a55', '#8a542e'], border: 'rgba(255,240,210,0.8)',
      onTap: () => this._flipBox(),
    });
    b.position.set(right ? BOX.x - 18 : BOX.x + BOX.w + 18, BOX.y + BOX.h / 2);
    this.layers.box.addChild(b);          // 맨 위에 (통 그림이 클릭을 가리지 않게)
    this.handle = b;
  }

  // ═══════════════════════ UI ═══════════════════════
  _makeUI() {
    const ui = this.layers.ui;
    const back = new Button(this.world.tweens, {
      w: 150, h: 60, text: '◀ 메뉴', size: 26, colors: BTN.dark, border: 'rgba(255,255,255,0.4)',
      onTap: () => {
        if (this.wordMode) state.tab = LANGS[state.lang].tabs[0];
        this.world.goto(MenuScene);
      },
    });
    back.position.set(24 + 75, 48);
    ui.addChild(back);

    // 음악 켜기/끄기
    const mkMusic = () => {
      if (this.musicBtn) this.musicBtn.destroy({ children: true });
      const on = isMusicOn();
      const b = new Button(this.world.tweens, {
        w: 60, h: 60, colors: on ? BTN.purple : BTN.dark, icon: musicIcon(28, on), border: 'rgba(255,255,255,0.4)',
        onTap: () => { setMusic(!isMusicOn()); mkMusic(); },
      });
      b.position.set(214, 48);
      ui.addChild(b);
      this.musicBtn = b;
    };
    mkMusic();

    // 진행 막대
    const pw = 300, ph = 56;
    const prog = new Container();
    prog.position.set(this.wordMode ? 420 : 540, 48);
    const pbg = new Sprite(bakePanel(pw, ph, { r: ph / 2, top: 'rgba(8,16,48,0.7)', bottom: 'rgba(8,16,48,0.55)',
      border: 'rgba(255,255,255,0.35)', borderW: 2, shadow: 0.3, shadowY: 5, blur: 10, gloss: 0.1 }).tex);
    pbg.anchor.set(0.5);
    prog.addChild(pbg);
    this.progBar = new Graphics();
    prog.addChild(this.progBar);
    this.progText = label(`0 / ${this.total}`, 28, 0xffffff, { stroke: 0x0a1640, strokeW: 5, shadow: false });
    prog.addChild(this.progText);
    ui.addChild(prog);
    this.prog = { c: prog, w: pw - 16, h: ph - 16, v: 0 };
    this._drawProg();

    if (this.wordMode && state.word) this._wordTiles();
  }

  _drawProg() {
    const { w, h, v } = this.prog;
    const g = this.progBar;
    g.clear();
    const fw = Math.max(h, w * v);
    if (v > 0) {
      g.roundRect(-w / 2, -h / 2, fw, h, h / 2).fill({ color: 0x2bd96b });
      g.roundRect(-w / 2 + 4, -h / 2 + 3, fw - 8, h * 0.35, h / 4).fill({ color: 0xffffff, alpha: 0.35 });
    }
  }

  _updateProg() {
    this.progText.text = `${this.filled} / ${this.total}`;
    this.tw(this.prog, { v: this.filled / this.total }, { duration: 350, ease: Ease.outCubic, onUpdate: () => this._drawProg() });
    this.world.tweens.killOf(this.progText.scale);
    this.progText.scale.set(1.3);
    this.tw(this.progText.scale, { x: 1, y: 1 }, { duration: 300, ease: Ease.outBack });
  }

  _wordTiles() {
    const word = state.word;
    const tw = 56, gap = 10, n = word.length;
    const total = n * tw + (n - 1) * gap;
    const sx = LOT.x + LOT.w - total;
    word.forEach((chr, i) => {
      const done = i < state.wordIdx, active = i === state.wordIdx;
      const colors = done ? BTN.green : active ? BTN.blue : BTN.dark;
      const t = new Button(this.world.tweens, {
        w: tw, h: tw, r: 16, text: chr, size: 30, colors,
        border: active ? '#ffffff' : 'rgba(255,255,255,0.35)',
        onTap: () => {
          if (this.won || i === state.wordIdx) return;
          state.wordIdx = i;
          this.world.goto(GameScene, { ch: word[i], wordMode: true, keepBox: true });
        },
      });
      t.position.set(sx + i * (tw + gap) + tw / 2, 48);
      if (done) {
        const ck = checkIcon(14); ck.position.set(tw / 2 - 8, -tw / 2 + 8);
        const dot = new Graphics().circle(tw / 2 - 8, -tw / 2 + 8, 11).fill(0x1b8a3a);
        t.addChild(dot, ck);
      }
      if (active) {
        const g = glowSprite(0x7fc4ff, 0.9, 0.5);
        t.addChildAt(g, 0);
        this.tw(g, { alpha: 0.15 }, { duration: 800, yoyo: true, repeat: -1, ease: Ease.inOutSine });
      }
      this.layers.ui.addChild(t);
    });
  }

  // ═══════════════════════ 입력 ═══════════════════════
  _input() {
    this.listen('pointerdown', e => this._down(e));
    this.listen('pointermove', e => this._move(e));
    this.listen('pointerup', e => this._up(e));
    this.listen('pointerupoutside', e => this._up(e));
  }

  _down(e) {
    unlockAudio();
    if (this.won || this.picking || this.world.busy) return;
    const p = this.local(e);
    if (this.held) {
      // 탭-탭 방식: 두 번째 탭에 내려놓기
      if (!this.held.fresh) this._drop(p);
      return;
    }
    const fp = this._toField(p);
    // 바닥에 놓인 차
    for (let i = this.ground.length - 1; i >= 0; i--) {
      const gc = this.ground[i];
      if (dist(fp.x, fp.y, gc.x, gc.y) < Math.max(46, gc.len * 0.45)) {
        this.ground.splice(i, 1);
        this._hold(gc, p, null);
        return;
      }
    }
    // 장난감 통
    if (this._inBox(p)) {
      let best = null, bd = Infinity;
      for (const bs of this.boxSlots) {
        if (!bs.car) continue;
        const bp = this._toBox(p);
        const d = dist(bp.x, bp.y, bs.x, bs.y);
        if (d < bd) { bd = d; best = bs; }
      }
      if (!best) return;
      const car = best.car; best.car = null;
      this._hold(car, p, best);
      this._refillLater(best);
      this._updateBoxCount();
      return;
    }
    // 이미 주차된 차 다시 빼기
    for (const s of this.slots) {
      if (!s.car) continue;
      const r = s.cs / 2 + 6;
      if (Math.abs(fp.x - s.x) < r && Math.abs(fp.y - s.y) < r) {
        const car = s.car;
        s.car = null;
        this.filled--;
        this._drawSlot(s);
        this.tw(s.g.scale, { x: 1, y: 1 }, { duration: 1 });
        car.setLights(false);
        this._updateProg();
        this._moveNextGlow();
        this._hold(car, p, null);
        sfx.back();
        return;
      }
    }
  }

  _hold(car, p, origin) {
    this.world.tweens.killOf(car);
    this.world.tweens.killOf(car.scale);
    const gp = car.parent ? car.parent.toGlobal(car.position) : null;
    this.layers.drag.addChild(car);
    if (gp) car.position.copyFrom(this.layers.drag.toLocal(gp));
    car.alpha = 1;
    this.held = { car, origin, start: { x: p.x, y: p.y }, moved: false, fresh: true, target: null, px: p.x, py: p.y };
    // 장난감 통에서 꺼낸 차는 주차장 쪽을 바라보게 (통이 왼쪽이면 오른쪽을 향함)
    this.held.heading = origin && this.boxSlots.includes(origin) ? (this.boxSide === 'left' ? -90 : 90) : car.angle;
    const info = vehicleInfo(car.type);
    this._nameTag(info.name, car.rare);
    // '빨간 세단' 처럼 색깔과 이름을 말한 뒤 빵빵 (긴급차는 삐뽀삐뽀)
    speakThen(info.name, () => { if (!this.dead) horn(hornKind(car.type)); }, 'carName');
    this.held.kind = engineKind(car.type);
    this.held.smokeT = 0;
    engine.start(this.held.kind);     // 옮기는 동안 부릉부릉
    this.held.lx = car.x; this.held.ly = car.y;
    const len0 = car.len;
    const o = { k: 0 };
    this.tw(o, { k: 1 }, {
      duration: 200, ease: Ease.outBack,
      onUpdate: () => { if (!car.destroyed) { car.setLength(len0 + (112 - len0) * o.k); car.setLift(o.k); } },
    });
    sfx.pick();
  }

  _nameTag(text, rare) {
    if (!this.tag) {
      this.tag = new Container();
      this.tagText = label('', 22, 0x1d2a66, { shadow: false });
      this.tagBg = new Graphics();
      this.tag.addChild(this.tagBg, this.tagText);
      this.layers.fx.addChild(this.tag);
    }
    this.tagText.text = text;
    const w = this.tagText.width + 28;
    this.tagBg.clear().roundRect(-w / 2, -19, w, 38, 19).fill({ color: rare ? 0xffe066 : 0xffffff, alpha: 0.95 })
      .roundRect(-w / 2, -19, w, 38, 19).stroke({ width: 2.5, color: rare ? 0xffb300 : 0x7fa8ff });
    this.world.tweens.killOf(this.tag);
    this.tag.alpha = 1;
    this.tag.visible = true;
    this.tw(this.tag, { alpha: 0 }, { duration: 400, delay: 1400 });
  }

  _move(e) {
    if (!this.held) return;
    const p = this.local(e);
    this.held.px = p.x; this.held.py = p.y;
    if (!this.held.moved && dist(p.x, p.y, this.held.start.x, this.held.start.y) > 14) this.held.moved = true;
  }

  _up(e) {
    if (!this.held || !this.held.fresh) return;
    const p = this.local(e);
    this.held.fresh = false;
    if (this.held.moved) this._drop(p);   // 끌어다 놓기
    // 움직이지 않았으면 손에 든 채로 → 다음 탭에 내려놓기
  }

  _findTarget(x, y) {
    let best = null, bd = Infinity;
    for (const s of this.slots) {
      if (s.car) continue;
      const d = dist(x, y, s.x, s.y);
      if (d < s.cs * 0.98 && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  _drop(p) {
    const h = this.held;
    if (!h) return;
    this.held = null;
    engine.stop();
    this.target.visible = false;
    this.targetGlow.visible = false;
    if (this.tag) this.tag.visible = false;
    const car = h.car;
    if (this._inBox(p)) { this._returnToBox(car, h.origin); return; }
    const fp = this._toField(p);
    const s = this._findTarget(fp.x, fp.y);
    if (s) { this._park(car, s); return; }
    // 바닥에 내려놓기 (화면·장난감 통 밖으로 나가지 않게)
    this._reparent(car, this.layers.cars);
    const safe = this._safeGround(car.x, car.y, this.field.x, this.boxSide, 84);
    if (safe.x !== car.x || safe.y !== car.y) this.tw(car, { x: safe.x, y: safe.y }, { duration: 260, ease: Ease.outCubic });
    const len0 = car.len, o = { k: 1 };
    this.tw(o, { k: 0 }, {
      duration: 220, ease: Ease.outBounce,
      onUpdate: () => { car.setLength(84 + (len0 - 84) * o.k); car.setLift(o.k); },
    });
    this.ground.push(car);
    sfx.drop();
  }

  _returnToBox(car, origin) {
    const slot = origin && !origin.car ? origin : this.boxSlots.find(b => !b.car);
    const len0 = car.len, o = { k: 0 };
    const a0 = car.angle, a1 = a0 + angDiff(a0, 90);
    this._reparent(car, this.layers.box);
    if (!slot) {
      // 보이는 칸이 다 찼으면 통 속으로 쏙
      this.stock.unshift(car.type);
      this.tw(car, { x: BOX.x + BOX.w / 2, y: BOX.y + BOX.h * 0.5, alpha: 0 }, { duration: 280, ease: Ease.inCubic })
        .done.then(() => !car.destroyed && car.destroy({ children: true }));
      this._updateBoxCount();
      sfx.drop();
      return;
    }
    slot.car = car;
    this.tw(car, { x: slot.x, y: slot.y }, { duration: 260, ease: Ease.outBack });
    this.tw(o, { k: 1 }, {
      duration: 260, onUpdate: () => {
        if (car.destroyed) return;
        car.setLength(len0 + (this._boxLenOf(car) - len0) * o.k); car.setLift(1 - o.k); car.angle = a0 + (a1 - a0) * o.k;
      },
    });
    this._updateBoxCount();
    sfx.drop();
  }

  _park(car, s) {
    s.car = car;
    this._reparent(car, this.layers.cars);
    const len0 = car.len, len1 = this._carLen(s);
    const a0 = car.angle, a1 = a0 + angDiff(a0, s.angle);
    const o = { k: 0 };
    this.tw(car, { x: s.x, y: s.y }, { duration: 230, ease: Ease.outCubic });
    this.tw(o, { k: 1 }, {
      duration: 260, ease: Ease.outBack,
      onUpdate: () => { if (car.destroyed) return; car.setLength(len0 + (len1 - len0) * o.k); car.setLift(1 - Math.min(1, o.k)); car.angle = a0 + (a1 - a0) * o.k; },
    }).done.then(() => {
      if (this.dead || car.destroyed) return;
      car.angle = s.angle;
      if (this.night) car.setLights(true);
    });
    this._drawSlot(s);
    s.g.scale.set(0.6);
    this.tw(s.g.scale, { x: 1, y: 1 }, { duration: 380, ease: Ease.outBackBig });
    this.particles.burst(s.x + this.field.x, s.y, { n: 12, speed: 220 + s.cs, size: 0.45 + s.cs / 300 });
    sfx.park(this.filled);
    if (this.filled + 1 < this.total && Math.random() < 0.3) {
      const praise = ['좋아', '최고', '잘했어요', '주차 성공!'];
      // 마지막 칸이면 칭찬은 건너뜀 → 완성 안내 한 번만 나오게
      const last = this.slots.every(x => x.car);
      if (!last) this.wait(280).then(() => !this.dead && !this.held && speak(praise[Math.floor(Math.random() * praise.length)]));
    }
    this.filled++;
    this._updateProg();
    this._moveNextGlow();
    if (this.filled === this.total) { this.won = true; this.wait(380).then(() => !this.dead && this._win()); }
  }

  // ═══════════════════════ 매 프레임 ═══════════════════════
  _update(dt) {
    this.time += dt;
    // 다음 칸 안내 빛 깜빡임
    // 밤에는 경찰차/구급차 경광등
    if (this.night) for (const s of this.slots) if (s.car) s.car.tickSiren(this.time * 1000);

    const h = this.held;
    if (!h || h.car.destroyed) { if (this.tag) this.tag.visible = this.tag.alpha > 0.01 && !!h; return; }
    const car = h.car;
    if (this.tag) this.tag.position.set(car.x, car.y - 78);
    // 손가락을 부드럽게 따라가기
    const k = 1 - Math.exp(-dt * 22);
    car.x += (h.px - car.x) * k;
    car.y += (h.py - car.y) * k;
    const vx = car.x - h.lx, vy = car.y - h.ly;
    const sp = Math.hypot(vx, vy) / Math.max(dt, 0.001);
    // 움직이는 쪽으로 차 앞머리를 돌리기 (배기가스는 자연스럽게 뒤로)
    if (sp > 90) h.heading = Math.atan2(-vx, vy) * 180 / Math.PI;
    h.lx = car.x; h.ly = car.y;
    engine.setSpeed(sp / 1400);
    // 배기가스: 차 꽁무니에서 뿜뿜 (전기차·헬기는 없음, 비행기는 하얀 구름)
    if (h.kind !== 'ev' && h.kind !== 'heli') {
      h.smokeT += dt * (h.kind === 'jet' ? 30 : 5 + Math.min(22, sp / 45));
      const th = car.rotation, fx = -Math.sin(th), fy = Math.cos(th);   // 차 앞 방향
      const half = car.len * car.size * 0.5;
      while (h.smokeT >= 1) {
        h.smokeT -= 1;
        const big = h.kind === 'big', jet = h.kind === 'jet';
        this.smoke.puff(car.x - fx * half * 0.95, car.y - fy * half * 0.95, -fx * 50, -fy * 50, {
          tint: jet ? 0xffffff : big ? 0x5d6269 : 0x8f959e, size: jet ? 0.55 : big ? 0.6 : 0.42,
          alpha: jet ? 0.7 : big ? 0.7 : 0.6, life: jet ? 1.1 : 0.75,
        });
      }
    }
    const t = this._findTarget(h.px - this.field.x, h.py - this.field.y);
    const goal = t ? t.angle : h.heading;
    car.angle += angDiff(car.angle, goal) * Math.min(1, dt * (t ? 14 : 9));
    if (t !== h.target) {
      h.target = t;
      if (t) {
        const sw = t.cs * 0.64, sh = t.cs * 1.04;
        this.target.clear()
          .roundRect(-sw / 2, -sh / 2, sw, sh, 10).fill({ color: 0xffe066, alpha: 0.18 })
          .roundRect(-sw / 2, -sh / 2, sw, sh, 10).stroke({ width: 4, color: 0xffe066, alpha: 0.95 });
        this.target.position.set(t.x, t.y);
        this.target.angle = t.angle;
        this.target.visible = true;
        this.targetGlow.position.set(t.x, t.y);
        this.targetGlow.visible = true;
      } else {
        this.target.visible = false;
        this.targetGlow.visible = false;
      }
    }
    if (this.target.visible) this.target.alpha = 0.75 + 0.25 * Math.sin(this.time * 10);
  }

  // ═══════════════════════ 완성! ═══════════════════════
  async _win() {
    this.target.visible = false;
    this.targetGlow.visible = false;
    sfx.win();
    // 큰 글자 반짝
    this.tw(this.ghost || this.labelText, { alpha: this.ghost ? 0.35 : 1 }, { duration: 300, yoyo: true, repeat: 1 });
    this.tw(this.labelText.scale, { x: 1.3, y: 1.3 }, { duration: 260, yoyo: true, repeat: 1, ease: Ease.outCubic });
    await this.wait(450);
    if (this.dead) return;
    await this._depart();
    if (this.dead) return;
    this.particles.confetti(DW, { n: 140 });
    this._winPanel();
  }

  /** 완성: 획 순서대로, 쓰는 방향으로 차들이 출발하며 빛 자국을 남긴다 */
  _depart() {
    const list = this.slots.filter(s => s.car && !s.car.destroyed).map(s => ({ s, car: s.car }));
    if (!list.length || !this.roads) return Promise.resolve();
    const byRoad = new Map();
    for (const c of list) { if (!byRoad.has(c.s.road)) byRoad.set(c.s.road, []); byRoad.get(c.s.road).push(c); }
    const roads = [...byRoad.keys()].sort((a, b) => a - b);
    const gap = Math.max(0.5, Math.min(1.0, 6 / roads.length));      // 획과 획 사이 (초)
    const trails = new Graphics();
    this.layers.lot.addChild(trails);
    const badges = new Container();
    this.layers.lot.addChild(badges);
    const prog = new Map();
    roads.forEach((ri, k) => {
      const cars = byRoad.get(ri).sort((a, b) => b.s.s - a.s.s);     // 앞차부터
      cars.forEach((c, rank) => { c.t0 = k * gap + rank * 0.12; c.a0 = c.car.angle; c.ri = ri; c.k = k; });
      prog.set(ri, 0);
    });
    const shown = new Set();
    const badge = (ri, k) => {
      const p = roadPoint(this.roads[ri], 0);
      const b = new Container();
      const r = Math.max(16, this.cs * 0.24);
      b.addChild(new Graphics().circle(0, 0, r).fill(0xffb300).circle(0, 0, r).stroke({ width: 3, color: 0xffffff }));
      const t = label(String(k + 1), r * 1.2, 0x412402, { shadow: false });
      b.addChild(t);
      const n = Math.hypot(p.dx, p.dy) || 1;
      // 획 시작점 바로 뒤에, 다른 번호와 겹치면 조금씩 더 뒤로
      let d = r * 1.6, bx, by;
      for (let i = 0; i < 6; i++) {
        bx = p.x - p.dx / n * d; by = p.y - p.dy / n * d;
        if (!badges.children.some(o => Math.hypot(o.x - bx, o.y - by) < r * 2.1)) break;
        d += r * 1.1;
      }
      b.position.set(bx, by);
      b.scale.set(0);
      badges.addChild(b);
      this.tw(b.scale, { x: 1, y: 1 }, { duration: 300, ease: Ease.outBackBig });
    };
    engine.start('car'); engine.setSpeed(0.5);
    const place = placeOf(state.place);
    const siren = place.id === 'fire' || place.id === 'police';
    horn(siren ? 'siren' : (place.id === 'harbor' || place.id === 'dino') ? 'big' : 'car');
    if (siren) list.forEach(c => !c.car.destroyed && c.car.setLights(true));
    let time = 0, done = false;
    const end = roads.length * gap + 2.2;
    return new Promise(res => {
      this.tick(tk => {
        if (done || this.dead) return;
        const dt = tk.deltaMS / 1000; time += dt;
        engine.setSpeed(0.55 + 0.35 * Math.sin(time * 3) ** 2);
        for (const c of list) {
          if (c.car.destroyed) continue;
          const tt = time - c.t0;
          if (tt <= 0) continue;
          if (!shown.has(c.ri)) { shown.add(c.ri); badge(c.ri, c.k); }
          const pts = this.roads[c.ri], L = roadLength(pts);
          const s = c.s.s + 260 * tt + 420 * tt * tt;
          const q = roadPoint(pts, s);
          c.car.position.set(q.x, q.y);
          const goal = Math.atan2(q.dx, -q.dy) * 180 / Math.PI + 180;       // 앞이 가는 쪽
          const k = Math.min(1, tt / 0.25);
          c.car.angle = c.a0 + angDiff(c.a0, goal) * k;
          if (k >= 1) c.a0 = c.car.angle;
          prog.set(c.ri, Math.max(prog.get(c.ri), Math.min(s, L)));
          // 장소별 효과: 소방서=경광등과 물방울, 공사장=흙먼지, 눈 마을=눈보라
          const hx = c.car.x + this.field.x, hy = c.car.y;
          const fx = place.id;
          if (siren) c.car.tickSiren(time * 1000);
          if (fx === 'fire' || fx === 'harbor') {
            if (Math.random() < dt * 14) this.particles.emit(TEX.dot, hx, hy, {
              vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 120, ay: 520, life: 0.6,
              scale: 0.35 + Math.random() * 0.25, scaleTo: 0.15, tint: fx === 'fire' ? 0x8fd3ff : 0x5fd8e8, alpha: 0.9, fade: 0.5 });
          } else if (fx === 'build' || fx === 'dino') {
            if (Math.random() < dt * 10) this.smoke.puff(hx - q.dx * 0.2, hy - q.dy * 0.2, -q.dx, -q.dy, { tint: fx === 'dino' ? 0x9a7a4a : 0xc49a6a, size: 0.5, alpha: 0.55, life: 0.9 });
          } else if (fx === 'snow' || fx === 'beach') {
            if (Math.random() < dt * 12) this.smoke.puff(hx, hy, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, { tint: fx === 'beach' ? 0xf0d69a : 0xffffff, size: 0.38, alpha: 0.8, life: 0.7 });
          } else if (fx === 'airport' || fx === 'space' || fx === 'police') {
            if (Math.random() < dt * 8) this.particles.burst(hx, hy, { n: 3, speed: 70, size: 0.28, colors: fx === 'space' ? [0xc39bff, 0x7fd0ff, 0xffffff] : fx === 'police' ? [0xff3b30, 0x4d8bff] : [0x7fd3ff, 0xffffff] });
          }
          if (s > L) c.car.alpha = Math.max(0, 1 - (s - L) / 160);
        }
        trails.clear();
        for (const [ri, upto] of prog) {
          if (upto <= 0) continue;
          const pts = this.roads[ri];
          trails.moveTo(pts[0][0], pts[0][1]);
          for (let s = 6; s < upto; s += 6) { const q = roadPoint(pts, s); trails.lineTo(q.x, q.y); }
          const q = roadPoint(pts, upto); trails.lineTo(q.x, q.y);
          trails.stroke({ width: this.cs * 0.42, color: place.trail, alpha: 0.8, cap: 'round', join: 'round' });
        }
        if (time > end) {
          done = true;
          engine.stop();
          for (const c of list) if (!c.car.destroyed) c.car.visible = false;
          res();
        }
      });
    });
  }

  _winPanel() {
    const top = this.layers.top;
    const dim = new Graphics().rect(-400, -400, DW + 800, DH + 800).fill({ color: 0x050a1e, alpha: 0.6 });
    dim.alpha = 0;
    dim.eventMode = 'static';
    dim.on('pointerdown', e => e.stopPropagation());
    top.addChild(dim);
    this.tw(dim, { alpha: 1 }, { duration: 300 });

    const pw = 680, ph = 440;
    const panel = new Container();
    panel.position.set(DW / 2, DH / 2 + 10);
    const rays = new Graphics();
    for (let i = 0; i < 16; i++) {
      const a0 = i * Math.PI * 2 / 16, a1 = a0 + 0.16;
      rays.poly([0, 0, Math.cos(a0) * 520, Math.sin(a0) * 520, Math.cos(a1) * 520, Math.sin(a1) * 520]);
    }
    rays.fill({ color: 0xffe9a0, alpha: 0.14 });
    rays.blendMode = 'add';
    rays.y = -70;
    panel.addChild(rays);
    this.tick(t => { if (!rays.destroyed) rays.rotation += t.deltaMS / 1000 * 0.25; });
    const bg = new Sprite(bakePanel(pw, ph, { r: 36, top: '#fffdf2', bottom: '#ffeec2', border: '#ffc93c', borderW: 8,
      shadow: 0.55, shadowY: 16, blur: 30, gloss: 0.45 }).tex);
    bg.anchor.set(0.5);
    panel.addChild(bg);
    top.addChild(panel);
    panel.scale.set(0.4); panel.alpha = 0;
    this.tw(panel, { alpha: 1 }, { duration: 200 });
    this.tw(panel.scale, { x: 1, y: 1 }, { duration: 600, ease: Ease.outElastic });

    const addText = (str, size, color, y, o = {}) => {
      const t = label(str, size, color, o);
      t.y = y;
      panel.addChild(t);
      return t;
    };
    const bigLetter = (str, size) => {
      const glow = glowSprite(0xffb84d, 2.6, 0.6); glow.y = -40; panel.addChild(glow);
      const t = addText(str, size, 0xff4d6d, -40, { stroke: 0xffffff, strokeW: 12, shadow: 0xa0303a, shadowA: 0.45, shadowD: 7 });
      t.scale.set(0.2);
      this.tw(t.scale, { x: 1, y: 1 }, { duration: 700, delay: 150, ease: Ease.outElastic });
      this.tw(glow, { alpha: 0.2 }, { duration: 900, yoyo: true, repeat: -1, ease: Ease.inOutSine });
      return t;
    };
    const stars = () => {
      [-1, 0, 1].forEach((k, i) => {
        const s = new Sprite(TEX.star); s.anchor.set(0.5); s.tint = 0xffc93c;
        s.position.set(k * 74, -ph / 2 + 6 - (k === 0 ? 16 : 0));
        s.scale.set(0);
        panel.addChild(s);
        this.tw(s.scale, { x: k === 0 ? 1.35 : 1.05, y: k === 0 ? 1.35 : 1.05 }, { duration: 500, delay: 300 + i * 150, ease: Ease.outBackBig });
        this.tw(s, { rotation: 0.25 }, { duration: 1200, yoyo: true, repeat: -1, ease: Ease.inOutSine, delay: 800 });
      });
    };
    const btn = (text, colors, x, y, fn, w = 200) => {
      const b = new Button(this.world.tweens, { w, h: 62, text, size: 26, colors, onTap: fn });
      b.position.set(x, y);
      b.scale.set(0);
      this.tw(b.scale, { x: 1, y: 1 }, { duration: 420, delay: 500, ease: Ease.outBackBig });
      panel.addChild(b);
      return b;
    };
    const go = (scene, params) => this.world.goto(scene, params);

    const word = state.word;
    const isWord = this.wordMode && word;
    const lastChar = isWord && state.wordIdx >= word.length - 1;
    stars();

    if (isWord && lastChar) {
      const w = word.join('');
      addText('단어 완성!', 40, 0x5a3a00, -ph / 2 + 70);
      bigLetter(w, w.length <= 3 ? 130 : 96);
      addText('단어를 모두 주차했어요!', 28, 0x1f63d6, 68);
      if (care.name) { sayAfter(w, 'letter'); sayAfter(`${callName()}, 단어를 모두 주차했어! 최고야!`); }
      else speak([[w, 'letter'], '단어를 모두 주차했어요!']);
      btn('🔊 단어 읽기', BTN.teal, -210, 150, () => speak(w, 'letter'), 190);
      btn('🔄 다시 하기', BTN.green, 0, 150, () => { state.wordIdx = 0; go(GameScene, { ch: word[0], wordMode: true }); }, 190);
      btn('메뉴로 ▶', BTN.blue, 210, 150, () => { state.tab = LANGS[state.lang].tabs[0]; go(MenuScene); }, 190);
    } else if (isWord) {
      addText(`${state.wordIdx + 1} / ${word.length} 완성!`, 36, 0x5a3a00, -ph / 2 + 70);
      bigLetter(this.ch, 150);
      const next = word[state.wordIdx + 1];
      addText(`다음 글자: ${next}`, 30, 0x1f63d6, 68);
      speak([[this.ch, 'letter'], ['좋아', '최고', '잘했어요'][Math.floor(Math.random() * 3)]]);
      let advanced = false;
      btn('🔊 다시 읽기', BTN.teal, -120, 150, () => speak(this.ch, 'letter'));
      btn('다음 글자 ▶', BTN.blue, 120, 150, () => {
        if (advanced) return; advanced = true;
        state.wordIdx++;
        go(GameScene, { ch: next, wordMode: true, keepBox: true });
      });
    } else {
      addText('완성! 잘했어요!', 42, 0x5a3a00, -ph / 2 + 70);
      bigLetter(this.ch, 150);
      addText('브라보! 정말 잘했어요!', 28, 0x1f63d6, 68);
      // 순서 고정: 글자 → 칭찬 한 마디 (이름이 있으면 이름 불러 칭찬)
      if (care.name) { sayAfter(this.ch, 'letter'); sayAfter(`${callName()}, 완성! 정말 잘했어!`); }
      else speak([[this.ch, 'letter'], '완성! 잘했어요!']);
      btn('🔊 다시 읽기', BTN.teal, -210, 150, () => speak(this.ch, 'letter'), 190);
      btn('🔄 다시 하기', BTN.green, 0, 150, () => go(GameScene, { ch: this.ch }), 190);
      btn('다음 글자 ▶', BTN.blue, 210, 150, () => {
        const list = CHAR_GROUPS[state.tab] || CHAR_GROUPS[LANGS[state.lang].tabs[0]];
        const i = list.indexOf(this.ch);
        go(GameScene, { ch: list[(i + 1) % list.length] });
      }, 190);
    }
    // 놀이 시간이 끝났으면 완성 안내가 끝난 뒤 쉬는 화면으로
    this.wait(1500).then(() => {
      if (this.dead || !timeOver() || restShown()) return;
      afterSpeech().then(() => !this.dead && !restShown() && showRest(() => this.world.goto(MenuScene)));
    });
  }
}
