import { Container, Sprite, Graphics } from 'pixi.js';
import { Scene } from './scene.js';
import { DW, DH, state } from '../config.js';
import { THEMES, TEX, CAR_IDS, bakeLotRect, bakeLotRing, bakeToyBox, bakePanel } from '../art.js';
import { CHAR_GROUPS, getCharDef, slotCells } from '../data.js';
import { Ease } from '../tween.js';
import { Button, BTN, label, speakerIcon, checkIcon, glowSprite } from '../ui.js';
import { CarView, Particles } from '../fx.js';
import { playBgm, stopBgm, speak, sfx, unlockAudio } from '../audio.js';
import { MenuScene } from './menu.js';

// 배치 영역 (설계 좌표)
const LOT = { x: 24, y: 100, w: 1000, h: 688 };
const BOX = { x: 1052, y: 104, w: 206, h: 676 };
const LABEL_H = 92;
const CS_MAX = 118;

const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const angDiff = (a, b) => ((b - a + 540) % 360) - 180;



export class GameScene extends Scene {
  enter() {
    this.theme = THEMES[state.theme];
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
      box: new Container(), ui: new Container(), drag: new Container(), fx: new Container(), top: new Container(),
    };
    Object.values(this.layers).forEach(l => this.view.addChild(l));
    this.particles = new Particles(this.app, this.layers.fx);

    this._makeLot();
    this._makeBox();
    this._makeUI();
    this._input();
    this.tick(t => this._update(t.deltaMS / 1000));
    this.time = 0;
    playBgm(this.ch);

    // 등장 연출
    this.layers.lot.alpha = 0; this.layers.lot.y = 30;
    this.tw(this.layers.lot, { alpha: 1, y: 0 }, { duration: 500, ease: Ease.outCubic });
    this.slots.forEach((s, i) => {
      s.g.scale.set(0);
      this.tw(s.g.scale, { x: 1, y: 1 }, { duration: 380, delay: 200 + i * 28, ease: Ease.outBackBig });
    });
    this.layers.box.x = 260;
    this.tw(this.layers.box, { x: 0 }, { duration: 600, delay: 120, ease: Ease.outBack });
  }

  onDestroy() {
    stopBgm();
    this.particles.destroy();
  }

  // ═══════════════════════ 주차장 ═══════════════════════
  _def() {
    if (this.wordMode && state.wordDefs && state.wordDefs[state.wordIdx]) return state.wordDefs[state.wordIdx];
    return getCharDef(this.ch);
  }

  _makeLot() {
    const def = this._def();
    if (def.type === 'circle') this._circleLot(def);
    else if (def.type === 'strokes') this._gridLot(def, true);
    else this._gridLot(def, false);
    this.total = this.slots.length;
    this.slots.forEach((s, i) => { s.i = i; this._drawSlot(s); });
    this._makeHints();
  }

  _gridLot(def, strokes) {
    // 1) 칸 위치를 '칸 단위' 좌표(r, c)로 먼저 계산
    const cells = slotCells(def, strokes);
    // 2) 실제 칸들이 차지하는 범위로 주차장 크기 결정 (대각선 끝이 밖으로 나가지 않게)
    const minR = Math.min(...cells.map(s => s.r)), maxR = Math.max(...cells.map(s => s.r));
    const minC = Math.min(...cells.map(s => s.c)), maxC = Math.max(...cells.map(s => s.c));
    const rows = maxR - minR + 1, cols = maxC - minC + 1;
    const pad = 22;
    const cs = Math.min(CS_MAX,
      Math.floor((LOT.w - pad * 2) / cols),
      Math.floor((LOT.h - LABEL_H - pad * 2) / rows));
    const lotW = Math.round(cols * cs + pad * 2), lotH = Math.round(rows * cs + pad * 2);
    const top = LOT.y + (LOT.h - LABEL_H - lotH) / 2 + LABEL_H;
    const left = LOT.x + (LOT.w - lotW) / 2;
    const ox = left + pad - minC * cs, oy = top + pad - minR * cs;

    const { tex, m } = bakeLotRect(lotW, lotH, this.theme);
    const lot = new Sprite(tex); lot.position.set(left - m, top - m);
    this.layers.lot.addChild(lot);
    this._ghost(left + lotW / 2, top + lotH / 2, Math.min(lotW, lotH) * 0.86);
    this._label(left + lotW / 2, top - 46);
    this.cs = cs;
    cells.forEach(s => {
      this.slots.push({ x: ox + s.c * cs + cs / 2, y: oy + s.r * cs + cs / 2, angle: s.angle, cs, diag: s.diag });
    });
  }

  _circleLot({ count }) {
    const k = count * 0.94 / (2 * Math.PI);
    const cs = Math.min(CS_MAX, Math.floor((LOT.h - LABEL_H - 20) / (2 * (k + 0.58))));
    const R = Math.round(count * cs * 0.94 / (2 * Math.PI));
    const outer = R + cs * 0.58, inner = R - cs * 0.58;
    const cx = LOT.x + LOT.w / 2;
    const cy = LOT.y + LABEL_H + (LOT.h - LABEL_H) / 2;
    const { tex, m } = bakeLotRing(outer, inner, this.theme);
    const lot = new Sprite(tex); lot.anchor.set(0.5); lot.position.set(cx, cy);
    this.layers.lot.addChild(lot);
    this._label(cx, cy - outer - 46);
    this.cs = cs;
    for (let i = 0; i < count; i++) {
      const th = -Math.PI / 2 + (i / count) * 2 * Math.PI;
      const thn = -Math.PI / 2 + ((i + 1) / count) * 2 * Math.PI;
      const dx = Math.cos(thn) - Math.cos(th), dy = Math.sin(thn) - Math.sin(th);
      const angle = Math.round((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360);
      this.slots.push({ x: cx + R * Math.cos(th), y: cy + R * Math.sin(th), angle, cs, diag: false, arc: true });
    }
  }

  _ghost(x, y, size) {
    const t = label(this.ch, Math.round(size), 0xffffff, { shadow: false });
    t.position.set(x, y);
    t.alpha = 0.075;
    this.layers.lot.addChild(t);
    this.ghost = t;
  }

  _label(x, y) {
    const c = new Container();
    c.position.set(x, y);
    const glow = glowSprite(0xffd23f, 1.6, 0.35);
    c.addChild(glow);
    const t = label(this.ch, 74, 0xffd23f, { stroke: 0x3a2400, strokeW: 10, shadow: true, shadowA: 0.5, shadowD: 5 });
    c.addChild(t);
    const btn = new Button(this.world.tweens, {
      w: 64, h: 64, colors: BTN.orange, icon: speakerIcon(30), onTap: () => {
        speak(this.ch);
        this.tw(t.scale, { x: 1.25, y: 1.25 }, { duration: 160, yoyo: true, ease: Ease.outCubic });
      },
    });
    btn.x = t.width / 2 + 52;
    c.addChild(btn);
    c.x -= 26;
    this.layers.ui.addChild(c);
    this.labelText = t;
    this.labelC = c;
    this.tw(glow, { alpha: 0.12 }, { duration: 1100, yoyo: true, repeat: -1, ease: Ease.inOutSine });
  }

  /** 주차칸 하나를 상태에 맞게 다시 그림 */
  _drawSlot(s) {
    if (!s.g) {
      s.g = new Graphics();
      s.g.position.set(s.x, s.y);
      this.layers.slots.addChild(s.g);
    }
    const g = s.g;
    g.clear();
    const cs = s.cs;
    if (!s.car) {
      g.angle = s.angle;
      const sw = s.diag ? cs * 0.5 : cs * 0.86;
      const sh = s.diag ? cs * 0.8 : cs * 0.95;
      const x = -sw / 2, y = -sh / 2;
      g.roundRect(x, y, sw, sh, 6).fill({ color: 0x1f2125, alpha: 0.85 });
      g.roundRect(x + 2, y + 2, sw - 4, sh * 0.5, 5).fill({ color: 0xffffff, alpha: 0.03 });
      // 흰색 주차선
      const lw = Math.max(2.5, cs * 0.035);
      g.roundRect(x + 1, y + 4, lw, sh - 8, lw / 2).fill({ color: 0xffffff, alpha: 0.85 });
      g.roundRect(x + sw - lw - 1, y + 4, lw, sh - 8, lw / 2).fill({ color: 0xffffff, alpha: 0.85 });
      // 방향 화살표 (쉐브론)
      const a = Math.min(sw, sh) * 0.22;
      g.moveTo(-a, -sh * 0.1 + a * 0.6).lineTo(0, -sh * 0.1 - a * 0.4).lineTo(a, -sh * 0.1 + a * 0.6)
        .stroke({ width: Math.max(3, cs * 0.05), color: 0xffffff, alpha: 0.32, cap: 'round', join: 'round' });
      g.moveTo(-a, sh * 0.12 + a * 0.6).lineTo(0, sh * 0.12 - a * 0.4).lineTo(a, sh * 0.12 + a * 0.6)
        .stroke({ width: Math.max(3, cs * 0.05), color: 0xffffff, alpha: 0.18, cap: 'round', join: 'round' });
    } else {
      // 칸 방향 그대로, 초록빛으로
      g.angle = s.angle;
      const sw = s.diag ? cs * 0.56 : cs * 0.9, sh = s.diag ? cs * 0.86 : cs * 0.98;
      g.roundRect(-sw / 2, -sh / 2, sw, sh, 12).fill({ color: 0x2bd96b, alpha: 0.28 });
      g.roundRect(-sw / 2, -sh / 2, sw, sh, 12).stroke({ width: 3, color: 0x7dffb0, alpha: 0.85 });
      g.roundRect(-sw / 2 + 5, -sh / 2 + 5, sw - 10, sh - 10, 8).stroke({ width: 1.5, color: 0xd0ffe2, alpha: 0.4 });
    }
  }

  _makeHints() {
    // 다음 칸 안내 빛 (획 순서대로)
    this.nextGlow = glowSprite(0x7fe9ff, this.cs / 60, 0.0);
    this.layers.hint.addChild(this.nextGlow);
    // 끌고 있는 차가 들어갈 칸 표시
    this.target = new Graphics();
    this.target.visible = false;
    this.layers.hint.addChild(this.target);
    this.targetGlow = glowSprite(0xffe066, this.cs / 50, 0.6);
    this.targetGlow.visible = false;
    this.layers.hint.addChild(this.targetGlow);
    this._moveNextGlow(true);
  }

  _nextSlot() { return this.slots.find(s => !s.car) || null; }

  _moveNextGlow(instant = false) {
    const s = this._nextSlot();
    if (!s) { this.tw(this.nextGlow, { alpha: 0 }, { duration: 200 }); return; }
    if (instant) { this.nextGlow.position.set(s.x, s.y); return; }
    this.tw(this.nextGlow, { x: s.x, y: s.y }, { duration: 320, ease: Ease.outCubic });
  }

  _carLen(s) { return s.diag ? s.cs * 0.8 : s.cs * 0.9; }

  // ═══════════════════════ 장난감 통 ═══════════════════════
  _makeBox() {
    const { tex, m } = bakeToyBox(BOX.w, BOX.h);
    const box = new Sprite(tex); box.position.set(BOX.x - m, BOX.y - m);
    this.layers.box.addChild(box);

    const plate = new Sprite(bakePanel(150, 40, { r: 20, top: '#fff3d6', bottom: '#f2d6a2', border: '#8a542e', borderW: 3,
      shadow: 0.3, shadowY: 3, blur: 6, gloss: 0.5 }).tex);
    plate.anchor.set(0.5);
    plate.position.set(BOX.x + BOX.w / 2, BOX.y + 2);
    this.layers.box.addChild(plate);
    const pt = label('장난감 통', 24, 0x6b3f22, { shadow: false });
    pt.position.set(plate.x, plate.y);
    this.layers.box.addChild(pt);

    const count = Math.max(this.total, 14);
    const rows = Math.ceil(count / 2);
    const top = BOX.y + 40, bottom = BOX.y + BOX.h - 18;
    const sp = (bottom - top) / rows;
    this.boxLen = Math.min(86, ((sp - 6) / 58) * 126);
    const types = shuffle([...CAR_IDS]);
    this.boxSlots = [];
    for (let i = 0; i < count; i++) {
      const col = i % 2, row = Math.floor(i / 2);
      const x = BOX.x + (col === 0 ? BOX.w * 0.28 : BOX.w * 0.72);
      const y = top + row * sp + sp / 2;
      const car = this._newCar(types[i % types.length], false);
      car.setLength(this.boxLen);
      car.angle = 90;
      car.position.set(x, y);
      this.layers.box.addChild(car);
      // 통에서 하나씩 튀어나오며 등장
      car.alpha = 0;
      this.tw(car, { alpha: 1 }, { duration: 200, delay: 500 + i * 30 });
      this.boxSlots.push({ x, y, car });
    }
  }

  _newCar(type, lights) {
    return new CarView(type, { lights });
  }

  _inBox(p) { return p.x >= BOX.x && p.x <= BOX.x + BOX.w && p.y >= BOX.y && p.y <= BOX.y + BOX.h; }

  // ═══════════════════════ UI ═══════════════════════
  _makeUI() {
    const ui = this.layers.ui;
    const back = new Button(this.world.tweens, {
      w: 150, h: 60, text: '◀ 메뉴', size: 26, colors: BTN.dark, border: 'rgba(255,255,255,0.4)',
      onTap: () => {
        if (this.wordMode) state.tab = '자음';
        this.world.goto(MenuScene);
      },
    });
    back.position.set(24 + 75, 48);
    ui.addChild(back);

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
          this.world.goto(GameScene, { ch: word[i], wordMode: true });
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
    if (this.won || this.world.busy) return;
    const p = this.local(e);
    if (this.held) {
      // 탭-탭 방식: 두 번째 탭에 내려놓기
      if (!this.held.fresh) this._drop(p);
      return;
    }
    // 바닥에 놓인 차
    for (let i = this.ground.length - 1; i >= 0; i--) {
      const gc = this.ground[i];
      if (dist(p.x, p.y, gc.x, gc.y) < Math.max(46, gc.len * 0.45)) {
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
        const d = dist(p.x, p.y, bs.x, bs.y);
        if (d < bd) { bd = d; best = bs; }
      }
      if (!best) return;
      const car = best.car; best.car = null;
      this._hold(car, p, best);
      return;
    }
    // 이미 주차된 차 다시 빼기
    for (const s of this.slots) {
      if (!s.car) continue;
      const r = s.cs / 2 + 6;
      if (Math.abs(p.x - s.x) < r && Math.abs(p.y - s.y) < r) {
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
    const len0 = car.len;
    const o = { k: 0 };
    this.tw(o, { k: 1 }, {
      duration: 200, ease: Ease.outBack,
      onUpdate: () => { if (!car.destroyed) { car.setLength(len0 + (112 - len0) * o.k); car.setLift(o.k); } },
    });
    sfx.pick();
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
    this.target.visible = false;
    this.targetGlow.visible = false;
    const car = h.car;
    if (this._inBox(p)) { this._returnToBox(car, h.origin); return; }
    const s = this._findTarget(p.x, p.y);
    if (s) { this._park(car, s); return; }
    // 바닥에 내려놓기
    this.layers.cars.addChild(car);
    const len0 = car.len, o = { k: 1 };
    this.tw(o, { k: 0 }, {
      duration: 220, ease: Ease.outBounce,
      onUpdate: () => { car.setLength(84 + (len0 - 84) * o.k); car.setLift(o.k); },
    });
    this.ground.push(car);
    sfx.drop();
  }

  _returnToBox(car, origin) {
    let slot = origin && !origin.car ? origin : this.boxSlots.find(b => !b.car);
    if (!slot) { slot = this.boxSlots[0]; }
    slot.car = car;
    this.layers.box.addChild(car);
    const len0 = car.len, o = { k: 0 };
    const a0 = car.angle, a1 = a0 + angDiff(a0, 90);
    this.tw(car, { x: slot.x, y: slot.y }, { duration: 260, ease: Ease.outBack });
    this.tw(o, { k: 1 }, {
      duration: 260, onUpdate: () => {
        car.setLength(len0 + (this.boxLen - len0) * o.k); car.setLift(1 - o.k); car.angle = a0 + (a1 - a0) * o.k;
      },
    });
    sfx.drop();
  }

  _park(car, s) {
    s.car = car;
    this.layers.cars.addChild(car);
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
    this.particles.burst(s.x, s.y, { n: 12, speed: 220 + s.cs, size: 0.45 + s.cs / 300 });
    sfx.park(this.filled);
    this.filled++;
    this._updateProg();
    this._moveNextGlow();
    if (this.filled === this.total) { this.won = true; this.wait(380).then(() => !this.dead && this._win()); }
  }

  // ═══════════════════════ 매 프레임 ═══════════════════════
  _update(dt) {
    this.time += dt;
    // 다음 칸 안내 빛 깜빡임
    if (this.nextGlow && !this.won) {
      this.nextGlow.alpha = 0.32 + 0.22 * Math.sin(this.time * 4);
      this.nextGlow.scale.set((this.cs / 60) * (1 + 0.08 * Math.sin(this.time * 4)));
    }
    // 밤에는 경찰차/구급차 경광등
    if (this.night) for (const s of this.slots) if (s.car) s.car.tickSiren(this.time * 1000);

    const h = this.held;
    if (!h || h.car.destroyed) return;
    const car = h.car;
    // 손가락을 부드럽게 따라가기
    const k = 1 - Math.exp(-dt * 22);
    car.x += (h.px - car.x) * k;
    car.y += (h.py - car.y) * k;
    const t = this._findTarget(h.px, h.py);
    const goal = t ? t.angle : car.angle;
    car.angle += angDiff(car.angle, goal) * Math.min(1, dt * 14);
    if (t !== h.target) {
      h.target = t;
      if (t) {
        const sw = t.diag ? t.cs * 0.56 : t.cs * 0.92, sh = t.diag ? t.cs * 0.86 : t.cs * 1.0;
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
    this.tw(this.nextGlow, { alpha: 0 }, { duration: 200 });
    sfx.win();
    // 주차된 차들이 획 순서대로 통통
    this.slots.forEach((s, i) => {
      const car = s.car;
      if (!car) return;
      const base = car.scale.x;
      this.tw(car.scale, { x: base * 1.22, y: base * 1.22 }, { duration: 160, delay: i * 55, yoyo: true, ease: Ease.outCubic });
      this.world.tweens.call(i * 55, () => { if (!this.dead) this.particles.burst(s.x, s.y, { n: 6, speed: 160, size: 0.4 }); }, this);
    });
    // 큰 글자 반짝
    this.tw(this.ghost || this.labelText, { alpha: this.ghost ? 0.35 : 1 }, { duration: 300, yoyo: true, repeat: 1 });
    this.tw(this.labelText.scale, { x: 1.3, y: 1.3 }, { duration: 260, yoyo: true, repeat: 1, ease: Ease.outCubic });
    await this.wait(Math.min(1200, this.slots.length * 55 + 350));
    if (this.dead) return;
    this.particles.confetti(DW, { n: 140 });
    this._winPanel();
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
      speak(w);
      btn('🔊 단어 읽기', BTN.teal, -210, 150, () => speak(w), 190);
      btn('🔄 다시 하기', BTN.green, 0, 150, () => { state.wordIdx = 0; go(GameScene, { ch: word[0], wordMode: true }); }, 190);
      btn('메뉴로 ▶', BTN.blue, 210, 150, () => { state.tab = '자음'; go(MenuScene); }, 190);
    } else if (isWord) {
      addText(`${state.wordIdx + 1} / ${word.length} 완성!`, 36, 0x5a3a00, -ph / 2 + 70);
      bigLetter(this.ch, 150);
      const next = word[state.wordIdx + 1];
      addText(`다음 글자: ${next}`, 30, 0x1f63d6, 68);
      speak(this.ch);
      let advanced = false;
      btn('🔊 다시 읽기', BTN.teal, -120, 150, () => speak(this.ch));
      btn('다음 글자 ▶', BTN.blue, 120, 150, () => {
        if (advanced) return; advanced = true;
        state.wordIdx++;
        go(GameScene, { ch: next, wordMode: true });
      });
    } else {
      addText('완성! 잘했어요!', 42, 0x5a3a00, -ph / 2 + 70);
      bigLetter(this.ch, 150);
      addText('브라보! 정말 잘했어요!', 28, 0x1f63d6, 68);
      speak(this.ch);
      btn('🔊 다시 읽기', BTN.teal, -210, 150, () => speak(this.ch), 190);
      btn('🔄 다시 하기', BTN.green, 0, 150, () => go(GameScene, { ch: this.ch }), 190);
      btn('다음 글자 ▶', BTN.blue, 210, 150, () => {
        const list = CHAR_GROUPS[state.tab] || CHAR_GROUPS['자음'];
        const i = list.indexOf(this.ch);
        go(GameScene, { ch: list[(i + 1) % list.length] });
      }, 190);
    }
  }
}
