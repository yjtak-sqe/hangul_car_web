// 획순 모드 (어려운 모드)
// 획 하나 = 긴 탈것 한 대. 정해진 획 순서대로만 세울 수 있다.
// 시선이 흩어지지 않도록 배경·효과를 줄인 차분한 공책 화면.
import { Container, Sprite, Graphics, Rectangle } from 'pixi.js';
import { Scene } from './scene.js';
import { DW, DH, state } from '../config.js';
import { TEX, bakePanel } from '../art.js';
import { vehicleInfo, vehicleWidth, VEH_LEN } from '../vehicles.js';
import { CHAR_GROUPS, LANGS } from '../data.js';
import { buildLayout, GLYPH_S, roadLength } from '../strokes.js';
import { Convoy, pickKind, pathAt, shortCarId, KINDS } from '../convoy.js';
import { care, callName, timeOver, timeLeft, checkWarn, showRest, restShown } from '../parent.js';
import { Ease } from '../tween.js';
import { Button, label, speakerIcon, checkIcon } from '../ui.js';
import { speak, preloadSpeech, sfx, unlockAudio, engine, sayAfter, afterSpeech, stopBgm } from '../audio.js';
import { MenuScene } from './menu.js';

const LOT = { x: 24, y: 96, w: 1000, h: 696 };
// 차고는 긴 탈것을 크게 보여 주려고 놀이 모드의 장난감 통보다 넓게
const BOX = { x: 900, y: 104, w: 358, h: 676 };

// 공책 색
const PAPER = 0xf5f0e3, GRID = 0xe8e0cc, SHEET_LINE = '#d9ccb0';
const LANE = 0xe3dccb, LANE_NOW = 0xffe39a, LANE_OK = 0xbfeec0, LANE_BAD = 0xffc9c2;
const INK = 0x33406e, ACCENT = 0xf0a020;
export const CALM = { slate: ['#6b7589', '#454e63'], navy: ['#5a6fb0', '#33406e'], sage: ['#7cc49a', '#3f8f63'], sand: ['#f6d58c', '#d99a2b'] };

const COUNT_KO = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const countWord = n => state.lang === 'en'
  ? ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'][n - 1] || String(n)
  : n <= 10 ? COUNT_KO[n - 1] : '열' + COUNT_KO[n - 11];

const strokesEn = n => (n === 1 ? '1 stroke' : `${n} strokes`);
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** 점과 꺾은선 사이 거리 */
function distToPath(pts, x, y) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2));
    best = Math.min(best, dist(x, y, ax + vx * t, ay + vy * t));
  }
  return best;
}

/** 획이 얼마나 꺾이는지 (도) */
function maxTurn(pts) {
  const L = roadLength(pts);
  const a0 = pathAt(pts, Math.min(4, L / 2));
  let m = 0;
  for (let s = 8; s < L; s += 8) {
    const p = pathAt(pts, s);
    const d = Math.abs(Math.atan2(a0.dx * p.dy - a0.dy * p.dx, a0.dx * p.dx + a0.dy * p.dy)) * 180 / Math.PI;
    m = Math.max(m, d);
  }
  return m;
}

export class HardScene extends Scene {
  enter() {
    this.ch = this.params.ch;
    this.wordMode = !!this.params.wordMode;
    this.cur = 0;           // 지금 써야 하는 획 번호
    this.held = null;
    this.won = false;
    this.busy = false;      // 차가 획을 따라 달리는 중
    stopBgm();

    this.layers = {
      paper: new Container(), sheet: new Container(), lanes: new Container(), ink: new Container(), marks: new Container(),
      cars: new Container(), box: new Container(), ui: new Container(), drag: new Container(), top: new Container(),
    };
    this.field = new Container();
    this.field.addChild(this.layers.sheet, this.layers.lanes, this.layers.ink, this.layers.cars, this.layers.marks);
    this.view.addChild(this.layers.paper, this.field, this.layers.box, this.layers.ui, this.layers.drag, this.layers.top);
    this.boxSide = state.boxSide === 'left' ? 'left' : 'right';
    this.field.x = this.boxSide === 'left' ? 292 : 0;
    this.layers.box.x = this.boxSide === 'left' ? 22 - BOX.x : 0;

    this._paper();
    this._makeSheet();
    this._makeVehicles();
    this._makeBox();
    this._makeUI();
    this._input();
    this.time = 0;
    this.tick(t => this._update(t.deltaMS / 1000));
    this.tick(() => {
      checkWarn();
      if (!timeOver() || restShown() || this.won) return;
      if ((this.cur === 0 && !this.held && !this.busy) || -timeLeft() > 180000) {
        engine.stop();
        showRest(() => this.world.goto(MenuScene));
      }
    });
    this._setCurrent(0, true);

    this.field.alpha = 0;
    this.tw(this.field, { alpha: 1 }, { duration: 400 });
    this.wait(500).then(() => {
      if (this.dead) return;
      speak([[this.ch, 'letter'], state.lang === 'en' ? strokesEn(this.strokes.length) : `${this.strokes.length}획이에요`]);
    });
  }

  onDestroy() { engine.stop(true); }

  // ═══════════════ 공책 화면 ═══════════════
  _paper() {
    const g = new Graphics().rect(-400, -400, DW + 800, DH + 800).fill(PAPER);
    for (let x = 0; x <= DW; x += 40) g.moveTo(x, -400).lineTo(x, DH + 400);
    for (let y = 0; y <= DH; y += 40) g.moveTo(-400, y).lineTo(DW + 400, y);
    g.stroke({ width: 1, color: GRID, alpha: 0.8 });
    this.layers.paper.addChild(g);
  }

  _makeSheet() {
    const S = GLYPH_S;
    const lay = buildLayout(this.ch, S);
    const cx = LOT.x + LOT.w / 2 + 40, cy = LOT.y + LOT.h / 2;
    const ox = cx - S / 2, oy = cy - S / 2;
    this.W = Math.round(Math.max(26, Math.min(40, lay.d * 0.48)));
    const pad = 30;
    // 깍두기 공책 한 칸
    const sh = new Sprite(bakePanel(S + pad * 2, S + pad * 2, { r: 22, top: '#ffffff', bottom: '#fdfaf2', border: SHEET_LINE, borderW: 3,
      shadow: 0.12, shadowY: 4, blur: 12, gloss: 0 }).tex);
    sh.anchor.set(0.5); sh.position.set(cx, cy);
    this.layers.sheet.addChild(sh);
    const guide = new Graphics();
    for (let k = 0; k < S + pad * 2 - 20; k += 16) {
      guide.moveTo(cx, cy - S / 2 - pad + 10 + k).lineTo(cx, cy - S / 2 - pad + 18 + k);
      guide.moveTo(cx - S / 2 - pad + 10 + k, cy).lineTo(cx - S / 2 - pad + 18 + k, cy);
    }
    guide.stroke({ width: 2, color: 0xeadfc8 });
    this.layers.sheet.addChild(guide);

    const W = this.W;
    this.strokes = lay.roads.map((r, i) => {
      const pts = r.pts.map(([x, y]) => [ox + x, oy + y]);
      const L = roadLength(pts);
      const cls = L < W * 3.3 ? 'short' : (r.closed || maxTurn(pts) > 25) ? 'bend' : 'straight';
      const lane = new Graphics();
      this._lineAlong(lane, pts, L).stroke({ width: W + 16, color: LANE, cap: 'round', join: 'round' });
      this.layers.lanes.addChild(lane);
      const ink = new Graphics();
      this.layers.ink.addChild(ink);
      return { i, pts, L, closed: r.closed, cls, lane, ink, done: false };
    });
    this.hl = new Graphics();
    this.layers.lanes.addChild(this.hl);
    this.chev = new Graphics();
    this.layers.marks.addChild(this.chev);
    this._badges();
    this._letterLabel(cx - S / 2 - pad - 86, cy);
  }

  _lineAlong(g, pts, upto = Infinity) {
    g.moveTo(pts[0][0], pts[0][1]);
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const seg = dist(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
      if (acc + seg >= upto) {
        const k = (upto - acc) / (seg || 1);
        g.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k);
        return g;
      }
      g.lineTo(pts[i][0], pts[i][1]);
      acc += seg;
    }
    return g;
  }

  /** 획 시작점 바로 앞에 번호 */
  _badges() {
    const placed = [];
    const r = Math.max(15, Math.min(19, this.W * 0.5));
    for (const st of this.strokes) {
      const p = pathAt(st.pts, 0);
      let d = this.W * 0.5 + r + 6, bx, by;
      for (let k = 0; k < 6; k++) {
        bx = p.x - p.dx * d; by = p.y - p.dy * d;
        if (!placed.some(q => dist(q.x, q.y, bx, by) < r * 2.1)) break;
        d += r * 1.1;
      }
      placed.push({ x: bx, y: by });
      const b = new Container();
      b.position.set(bx, by);
      b.g = new Graphics();
      b.t = label(String(st.i + 1), Math.round(r * 1.25), 0x8a8170, { shadow: false });
      b.t.y = -1;
      b.addChild(b.g, b.t);
      b.r = r;
      this.layers.marks.addChild(b);
      st.badge = b;
      this._drawBadge(st, 'wait');
    }
  }

  _drawBadge(st, mode) {
    const b = st.badge, r = b.r;
    b.g.clear();
    if (mode === 'now') {
      b.g.circle(0, 0, r + 3).fill({ color: ACCENT, alpha: 0.25 }).circle(0, 0, r).fill(ACCENT).circle(0, 0, r).stroke({ width: 3, color: 0xffffff });
      b.t.style.fill = 0xffffff;
    } else if (mode === 'done') {
      b.g.circle(0, 0, r).fill(INK).circle(0, 0, r).stroke({ width: 2.5, color: 0xffffff });
      b.t.style.fill = 0xffffff;
    } else {
      b.g.circle(0, 0, r).fill(0xffffff).circle(0, 0, r).stroke({ width: 2.5, color: 0xcfc4ad });
      b.t.style.fill = 0x9a907c;
    }
  }

  _letterLabel(x, y) {
    preloadSpeech(this.ch);
    const c = new Container();
    c.position.set(Math.max(LOT.x + 70, x), y);
    const t = label(this.ch, 84, INK, { shadow: false });
    t.y = -60;
    const n = label(state.lang === 'en' ? strokesEn(this.strokes.length) : `${this.strokes.length}획`, 30, 0x8a7a5a, { shadow: false });
    n.y = 6;
    const btn = new Button(this.world.tweens, {
      w: 66, h: 66, colors: CALM.sand, icon: speakerIcon(30), border: 'rgba(255,255,255,0.8)',
      onTap: () => { speak(this.ch, 'letter'); this.tw(t.scale, { x: 1.2, y: 1.2 }, { duration: 160, yoyo: true }); },
    });
    btn.y = 76;
    c.addChild(t, n, btn);
    this.field.addChild(c);
    this.labelText = t;
  }

  // ═══════════════ 탈것 ═══════════════
  _makeVehicles() {
    const W = this.W;
    let prev = null;
    this.vehs = this.strokes.map(st => {
      let spec, len;
      if (st.cls === 'short') {
        const id = shortCarId();
        spec = { kind: 'car', car: id, carName: vehicleInfo(id).name };
        // 차 폭이 길 폭을 넘지 않게
        len = Math.max(W * 1.3, Math.min(W * 1.2 * VEH_LEN / vehicleWidth(id), st.L * 0.95));
      } else {
        const kind = pickKind(st.cls, prev);
        prev = kind;
        const K = KINDS[kind];
        spec = { kind, color: K.colors[Math.floor(Math.random() * K.colors.length)] };
        len = st.closed ? st.L * 0.86 : st.L * 0.92;
      }
      const view = new Convoy(spec, len, W);
      return { stroke: st.i, cls: st.cls, len, view, state: 'box' };
    });
    this.vehs.forEach(v => this._center(v.view));
  }

  /** 곧게 편 모양을 가운데 기준으로 (손가락이 차 가운데를 잡도록) */
  _center(view) {
    view.poseStraight();
    view.parts.position.set(0, view.total / 2);
  }

  /** 이 차를 이 획에 세울 수 있나: 원래 그 획 차이거나, 모양 종류가 같고 길이가 비슷하면 */
  _fits(v, st) {
    if (v.stroke === st.i) return 'ok';
    const own = this.strokes[v.stroke];
    if (own.cls !== st.cls) return st.cls === 'bend' ? 'needTrain' : v.len > st.L ? 'long' : 'short';
    const ratio = own.L / st.L;
    if (st.cls === 'short' || (ratio > 0.8 && ratio < 1.25)) return 'swap';
    return ratio > 1 ? 'long' : 'short';
  }

  // ═══════════════ 차고 (장난감 통 자리) ═══════════════
  _makeBox() {
    const bg = new Sprite(bakePanel(BOX.w, BOX.h, { r: 22, top: '#fffdf7', bottom: '#f3ecdc', border: SHEET_LINE, borderW: 3,
      shadow: 0.14, shadowY: 4, blur: 12, gloss: 0 }).tex);
    bg.position.set(BOX.x - (bg.texture.width - BOX.w) / 2, BOX.y - (bg.texture.height - BOX.h) / 2);
    this.layers.box.addChild(bg);
    const title = label('차고', 26, 0x6b5a3a, { shadow: false });
    title.position.set(BOX.x + BOX.w / 2, BOX.y + 28);
    this.layers.box.addChild(title);
    this.boxCount = label('', 22, 0x8a7a5a, { shadow: false });
    this.boxCount.position.set(BOX.x + BOX.w / 2, BOX.y + BOX.h - 26);
    this.layers.box.addChild(this.boxCount);

    const order = shuffle(this.vehs.slice());
    const top = BOX.y + 56, bottom = BOX.y + BOX.h - 52;
    const rh = Math.min(72, (bottom - top) / order.length);
    const maxT = Math.max(...this.vehs.map(v => v.view.total));
    // 모든 차를 같은 비율로 줄여서 길이를 서로 비교할 수 있게
    this.boxK = Math.min(0.9, (BOX.w - 40) / maxT, (rh * 0.62) / this.W);
    this.rowHl = new Graphics();
    this.layers.box.addChild(this.rowHl);
    order.forEach((v, k) => {
      v.row = { x: BOX.x + BOX.w / 2, y: top + rh * (k + 0.5), h: rh };
      if (k > 0) {
        const ln = new Graphics().moveTo(BOX.x + 14, top + rh * k).lineTo(BOX.x + BOX.w - 14, top + rh * k).stroke({ width: 1, color: 0xe6dcc6 });
        this.layers.box.addChild(ln);
      }
      this._toRow(v, false);
    });
    this._updateCount();
  }

  _rowAngle() { return this.boxSide === 'left' ? -Math.PI / 2 : Math.PI / 2; }

  _toRow(v, animate = true) {
    const view = v.view;
    v.state = 'box';
    const gp = view.parent ? view.parent.toGlobal(view.position) : null;
    this.layers.box.addChild(view);
    if (gp) view.position.copyFrom(this.layers.box.toLocal(gp));
    const goal = { x: v.row.x, y: v.row.y };
    if (!animate) { view.position.set(goal.x, goal.y); view.rotation = this._rowAngle(); view.scale.set(this.boxK); return; }
    this.tw(view, { x: goal.x, y: goal.y, rotation: view.rotation + angDiffRad(view.rotation, this._rowAngle()) }, { duration: 300, ease: Ease.outCubic });
    this.tw(view.scale, { x: this.boxK, y: this.boxK }, { duration: 300, ease: Ease.outCubic });
    this._updateCount();
  }

  _updateCount() {
    const n = this.vehs.filter(v => v.state !== 'parked').length;
    this.boxCount.text = state.lang === 'en' ? `${n} left` : `남은 차 ${n}대`;
  }

  /** 이 획에 맞는 차를 차고에서 반짝여 알려 주기 */
  _hintRow(stIdx) {
    const v = this.vehs.find(x => x.stroke === stIdx && x.state === 'box');
    if (!v) return;
    const r = v.row;
    this.world.tweens.killOf(this.rowHl);
    this.rowHl.clear().roundRect(BOX.x + 8, r.y - r.h / 2 + 3, BOX.w - 16, r.h - 6, 12).fill({ color: 0xffe39a, alpha: 0.7 })
      .roundRect(BOX.x + 8, r.y - r.h / 2 + 3, BOX.w - 16, r.h - 6, 12).stroke({ width: 3, color: ACCENT });
    this.rowHl.alpha = 1;
    this.tw(this.rowHl, { alpha: 0.25 }, { duration: 420, yoyo: true, repeat: 5 }).done.then(() => { if (!this.dead) this.rowHl.alpha = 0; });
  }

  // ═══════════════ 위쪽 UI ═══════════════
  _makeUI() {
    const ui = this.layers.ui;
    const back = new Button(this.world.tweens, {
      w: 150, h: 60, text: '◀ 메뉴', size: 26, colors: CALM.slate, border: 'rgba(255,255,255,0.6)',
      onTap: () => { if (this.wordMode) state.tab = LANGS[state.lang].tabs[0]; this.world.goto(MenuScene); },
    });
    back.position.set(24 + 75, 48);
    ui.addChild(back);

    const mode = label('✏️ 획순 모드', 24, 0x8a7a5a, { shadow: false });
    mode.position.set(270, 48);
    ui.addChild(mode);

    const prog = new Container();
    prog.position.set(this.wordMode ? 520 : 640, 48);
    const pbg = new Sprite(bakePanel(250, 52, { r: 26, top: '#ffffff', bottom: '#f6f0e2', border: SHEET_LINE, borderW: 2.5,
      shadow: 0.12, shadowY: 3, blur: 8, gloss: 0 }).tex);
    pbg.anchor.set(0.5);
    prog.addChild(pbg);
    this.dots = new Graphics();
    prog.addChild(this.dots);
    this.progText = label('', 24, INK, { shadow: false });
    this.progText.x = -60;
    prog.addChild(this.progText);
    ui.addChild(prog);
    this._drawProg();

    if (this.wordMode && state.word) this._wordTiles();
  }

  _drawProg() {
    const n = this.strokes.length, done = this.strokes.filter(s => s.done).length;
    this.progText.text = `${done} / ${n}`;
    const g = this.dots.clear();
    const sp = Math.min(22, 130 / Math.max(1, n - 1)), x0 = 30 - sp * (n - 1) / 2 + 20;
    for (let i = 0; i < n; i++) {
      const s = this.strokes[i];
      g.circle(x0 + i * sp, 0, n > 7 ? 5.5 : 7).fill(s.done ? INK : i === this.cur ? ACCENT : 0xe0d8c6);
    }
  }

  _wordTiles() {
    const word = state.word, tw = 52, gap = 8, n = word.length;
    const sx = LOT.x + LOT.w - (n * tw + (n - 1) * gap);
    word.forEach((chr, i) => {
      const done = i < state.wordIdx, active = i === state.wordIdx;
      const t = new Button(this.world.tweens, {
        w: tw, h: tw, r: 14, text: chr, size: 28, colors: done ? CALM.sage : active ? CALM.navy : CALM.slate,
        border: active ? '#ffffff' : 'rgba(255,255,255,0.4)',
        onTap: () => {
          if (this.won || i === state.wordIdx) return;
          state.wordIdx = i;
          this.world.goto(HardScene, { ch: word[i], wordMode: true });
        },
      });
      t.position.set(sx + i * (tw + gap) + tw / 2, 48);
      if (!active) t.alpha = 0.75;
      if (done) { const ck = checkIcon(12); ck.position.set(tw / 2 - 8, -tw / 2 + 8); t.addChild(ck); }
      this.layers.ui.addChild(t);
    });
  }

  // ═══════════════ 지금 쓸 획 ═══════════════
  _setCurrent(i, first = false) {
    this.cur = i;
    this.strokes.forEach(st => this._drawBadge(st, st.done ? 'done' : st.i === i ? 'now' : 'wait'));
    this._drawHl(LANE_NOW);
    this._drawProg();
    if (!first && i < this.strokes.length) {
      const b = this.strokes[i].badge;
      b.scale.set(0.5);
      this.tw(b.scale, { x: 1, y: 1 }, { duration: 380, ease: Ease.outBackBig });
    }
  }

  _drawHl(color) {
    this.hl.clear();
    const st = this.strokes[this.cur];
    if (!st) return;
    this._lineAlong(this.hl, st.pts).stroke({ width: this.W + 22, color, cap: 'round', join: 'round' });
    this.hlColor = color;
  }

  _flashLane(st) {
    const g = new Graphics();
    this._lineAlong(g, st.pts).stroke({ width: this.W + 22, color: LANE_BAD, cap: 'round', join: 'round' });
    this.layers.lanes.addChild(g);
    this.tw(g, { alpha: 0 }, { duration: 700, delay: 200 }).done.then(() => !g.destroyed && g.destroy());
  }

  // ═══════════════ 입력 ═══════════════
  _input() {
    this.listen('pointerdown', e => this._down(e));
    this.listen('pointermove', e => { if (this.held) { const p = this.local(e); this.held.px = p.x; this.held.py = p.y; if (dist(p.x, p.y, this.held.sx, this.held.sy) > 14) this.held.moved = true; } });
    this.listen('pointerup', e => this._up(e));
    this.listen('pointerupoutside', e => this._up(e));
  }

  _toField(p) { return { x: p.x - this.field.x, y: p.y }; }
  _toBox(p) { return { x: p.x - this.layers.box.x, y: p.y }; }
  _inBox(p) { const b = this._toBox(p); return b.x >= BOX.x - 8 && b.x <= BOX.x + BOX.w + 8 && b.y >= BOX.y && b.y <= BOX.y + BOX.h; }

  _down(e) {
    unlockAudio();
    if (this.won || this.world.busy) return;
    const p = this.local(e);
    if (this.busy && !this.held) return;     // 앞 차가 획을 쓰는 동안은 기다리기
    if (this.held) { if (!this.held.fresh) this._drop(p); return; }
    if (!this._inBox(p)) return;
    const b = this._toBox(p);
    const v = this.vehs.find(x => x.state === 'box' && Math.abs(b.y - x.row.y) < x.row.h / 2);
    if (v) this._hold(v, p);
  }

  _up(e) {
    if (!this.held || !this.held.fresh) return;
    this.held.fresh = false;
    if (this.held.moved) this._drop(this.local(e));
  }

  _hold(v, p) {
    const view = v.view;
    this.world.tweens.killOf(view); this.world.tweens.killOf(view.scale);
    const gp = view.parent.toGlobal(view.position);
    this.layers.drag.addChild(view);
    view.position.copyFrom(this.layers.drag.toLocal(gp));
    v.state = 'held';
    const k = Math.min(1, 340 / view.total);
    this.tw(view.scale, { x: k, y: k }, { duration: 200, ease: Ease.outBack });
    this.held = { v, px: p.x, py: p.y, sx: p.x, sy: p.y, moved: false, fresh: true, heading: view.rotation, lx: view.x, ly: view.y };
    speak(view.name, 'carName');
    engine.start('big');
    sfx.pick();
    this._updateCount();
  }

  /** 놓은 곳의 획. 지금 쓸 획 근처면 그 획을 먼저 (획이 만나는 곳에서 헷갈리지 않게) */
  _nearest(fp) {
    let best = null, bd = Infinity;
    const tol = Math.max(48, this.W * 1.4);
    const cur = this.strokes[this.cur];
    if (cur && !cur.done && distToPath(cur.pts, fp.x, fp.y) < tol) return cur;
    for (const st of this.strokes) {
      if (st.done) continue;
      const d = distToPath(st.pts, fp.x, fp.y);
      if (d < tol && d < bd) { bd = d; best = st; }
    }
    return best;
  }

  _drop(p) {
    const h = this.held;
    if (!h) return;
    this.held = null;
    engine.stop();
    this._drawHl(LANE_NOW);
    const v = h.v;
    if (this._inBox(p)) { this._toRow(v); sfx.drop(); return; }
    const st = this._nearest(this._toField(p));
    if (!st) { this._toRow(v); sfx.drop(); return; }
    const cur = this.strokes[this.cur];
    if (st !== cur) {
      // 순서가 다름
      this._flashLane(st);
      this._pulseCurrent();
      speak(state.lang === 'en' ? `Stroke ${this.cur + 1} first!` : `${this.cur + 1}번 획부터 해요!`);
      this._toRow(v);
      sfx.back();
      return;
    }
    const fit = this._fits(v, cur);
    if (fit === 'ok' || fit === 'swap') {
      if (fit === 'swap') {
        const other = this.vehs.find(x => x.stroke === cur.i);
        other.stroke = v.stroke; v.stroke = cur.i;
        const tmp = other.len; other.len = v.len; v.len = tmp;
        // 길이를 서로 바꿔 다시 맞춤
        other.view.build(other.len); this._center(other.view);
        v.view.build(v.len); this._center(v.view);
      }
      this._drive(v, cur);
      return;
    }
    const msg = {
      needTrain: state.lang === 'en' ? 'A train goes on a curvy road!' : '구불구불한 길에는 기차가 가요!',
      long: state.lang === 'en' ? 'Too long!' : '이 차는 너무 길어요!',
      short: state.lang === 'en' ? 'Too short!' : '이 차는 너무 짧아요!',
    }[fit];
    speak(msg);
    this._flashLane(cur);
    this._hintRow(cur.i);
    this._toRow(v);
    sfx.back();
  }

  _pulseCurrent() {
    const b = this.strokes[this.cur].badge;
    this.world.tweens.killOf(b.scale);
    b.scale.set(1);
    this.tw(b.scale, { x: 1.5, y: 1.5 }, { duration: 220, yoyo: true, repeat: 3, ease: Ease.inOutSine });
  }

  /** 획 시작점으로 가서, 쓰는 방향대로 달리며 획을 쓴다 */
  async _drive(v, st) {
    this.busy = true;
    v.state = 'parked';
    this._updateCount();
    const view = v.view;
    const s0 = pathAt(st.pts, 0);
    // 1) 곧은 모양 그대로 시작점 뒤에 줄 서기 (앞머리 = 시작점)
    const rot = Math.atan2(s0.dx, -s0.dy) + Math.PI;
    const fx = s0.x + this.field.x - s0.dx * view.total / 2, fy = s0.y - s0.dy * view.total / 2;
    this.world.tweens.killOf(view); this.world.tweens.killOf(view.scale);
    this.tw(view.scale, { x: 1, y: 1 }, { duration: 320, ease: Ease.outCubic });
    await this.tw(view, { x: fx, y: fy, rotation: view.rotation + angDiffRad(view.rotation, rot) }, { duration: 320, ease: Ease.outCubic }).done;
    if (this.dead) return;
    // 2) 획 위를 달리기
    view.parts.position.set(0, 0);
    this.layers.cars.addChild(view);
    view.poseOnPath(st.pts, 0);
    sfx.park(st.i);
    engine.start('big'); engine.setSpeed(0.5);
    const T = view.total, L = st.L;
    const sEnd = st.closed ? T + (L - T) * 0.5 : (L + T) / 2;
    const dur = Math.max(0.9, Math.min(2.2, 0.5 + L / 420));
    await new Promise(res => {
      let t = 0;
      const fn = tk => {
        if (this.dead) { this.app.ticker.remove(fn); res(); return; }
        t += tk.deltaMS / 1000;
        const k = Math.min(1, t / dur), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const s = sEnd * e;
        view.poseOnPath(st.pts, s);
        engine.setSpeed(0.35 + 0.5 * Math.sin(k * Math.PI));
        st.ink.clear();
        this._lineAlong(st.ink, st.pts, L * e).stroke({ width: this.W + 10, color: INK, cap: 'round', join: 'round' });
        if (k >= 1) { this.app.ticker.remove(fn); res(); }
      };
      this.tick(fn);
    });
    if (this.dead) return;
    engine.stop();
    st.done = true;
    this.busy = false;
    const n = st.i + 1;
    speak(countWord(n), 'guide');
    const b = st.badge;
    this.tw(b.scale, { x: 1.35, y: 1.35 }, { duration: 160, yoyo: true });
    const next = this.strokes.findIndex(s => !s.done);
    if (next < 0) {
      this.cur = this.strokes.length;
      this.strokes.forEach(s => this._drawBadge(s, 'done'));
      this._drawHl(LANE_NOW);
      this._drawProg();
      this.won = true;
      this.wait(700).then(() => !this.dead && this._win());
    } else this._setCurrent(next);
  }

  // ═══════════════ 매 프레임 ═══════════════
  _update(dt) {
    this.time += dt;
    // 지금 쓸 획: 쓰는 방향으로 흐르는 화살표
    const g = this.chev.clear();
    const st = this.strokes[this.cur];
    if (st && !this.busy && !this.won) {
      const step = 46, a = this.W * 0.22, off = (this.time * 60) % step;
      for (let s = off + 12; s < st.L - 8; s += step) {
        const p = pathAt(st.pts, s);
        const nx = -p.dy, ny = p.dx;
        g.moveTo(p.x - p.dx * a - nx * a, p.y - p.dy * a - ny * a).lineTo(p.x, p.y).lineTo(p.x - p.dx * a + nx * a, p.y - p.dy * a + ny * a);
      }
      g.stroke({ width: 4, color: ACCENT, alpha: 0.85, cap: 'round', join: 'round' });
      st.badge.alpha = 0.8 + 0.2 * Math.sin(this.time * 5);
    }

    const h = this.held;
    if (!h) return;
    const view = h.v.view;
    const k = 1 - Math.exp(-dt * 22);
    view.x += (h.px - view.x) * k;
    view.y += (h.py - view.y) * k;
    const vx = view.x - h.lx, vy = view.y - h.ly;
    const sp = Math.hypot(vx, vy) / Math.max(dt, 0.001);
    if (sp > 90) h.heading = Math.atan2(vx, -vy) + Math.PI;
    h.lx = view.x; h.ly = view.y;
    engine.setSpeed(sp / 1400);
    view.rotation += angDiffRad(view.rotation, h.heading) * Math.min(1, dt * 9);
    // 지금 쓸 획 위에 오면 초록색으로
    const near = this._nearest(this._toField({ x: h.px, y: h.py }));
    const want = near && near.i === this.cur ? LANE_OK : LANE_NOW;
    if (want !== this.hlColor) this._drawHl(want);
  }

  // ═══════════════ 완성 ═══════════════
  _win() {
    sfx.win();
    const top = this.layers.top;
    const dim = new Graphics().rect(-400, -400, DW + 800, DH + 800).fill({ color: 0x2a2416, alpha: 0.35 });
    dim.eventMode = 'static';
    dim.on('pointerdown', e => e.stopPropagation());
    dim.alpha = 0;
    top.addChild(dim);
    this.tw(dim, { alpha: 1 }, { duration: 300 });

    const pw = 640, ph = 420;
    const panel = new Container();
    panel.position.set(DW / 2, DH / 2 + 10);
    const bg = new Sprite(bakePanel(pw, ph, { r: 30, top: '#fffdf7', bottom: '#f6efdf', border: SHEET_LINE, borderW: 4,
      shadow: 0.3, shadowY: 10, blur: 24, gloss: 0 }).tex);
    bg.anchor.set(0.5);
    panel.addChild(bg);
    top.addChild(panel);
    panel.alpha = 0; panel.scale.set(0.9);
    this.tw(panel, { alpha: 1 }, { duration: 250 });
    this.tw(panel.scale, { x: 1, y: 1 }, { duration: 400, ease: Ease.outBack });

    const n = this.strokes.length;
    const add = (str, size, color, y) => { const t = label(str, size, color, { shadow: false }); t.y = y; panel.addChild(t); return t; };
    [-1, 0, 1].forEach((k, i) => {
      const s = new Sprite(TEX.star); s.anchor.set(0.5); s.tint = 0xf0b429;
      s.position.set(k * 60, -ph / 2 + 44 - (k === 0 ? 8 : 0));
      s.scale.set(0);
      panel.addChild(s);
      this.tw(s.scale, { x: k === 0 ? 0.9 : 0.7, y: k === 0 ? 0.9 : 0.7 }, { duration: 400, delay: 200 + i * 140, ease: Ease.outBackBig });
    });
    const word = state.word, isWord = this.wordMode && word, lastChar = isWord && state.wordIdx >= word.length - 1;
    const btn = (text, colors, x, fn, w = 186) => {
      const b = new Button(this.world.tweens, { w, h: 60, text, size: 25, colors, onTap: fn });
      b.position.set(x, 140);
      panel.addChild(b);
    };
    const go = (scene, params) => this.world.goto(scene, params);
    const strokesTxt = state.lang === 'en' ? `${strokesEn(n)} in order!` : `${n}획을 순서대로 썼어요!`;

    if (isWord && lastChar) {
      const w = word.join('');
      add('단어 완성!', 36, 0x6b5a3a, -ph / 2 + 100);
      add(w, w.length <= 3 ? 110 : 84, INK, -20);
      add('모든 글자를 획순대로 썼어요!', 26, 0x8a7a5a, 70);
      if (care.name) { sayAfter(w, 'letter'); sayAfter(`${callName()}, 획순까지 완벽해! 최고야!`); }
      else speak([[w, 'letter'], '완성! 잘했어요!']);
      btn('🔊 단어 읽기', CALM.sand, -200, () => speak(w, 'letter'));
      btn('🔄 다시 하기', CALM.sage, 0, () => { state.wordIdx = 0; go(HardScene, { ch: word[0], wordMode: true }); });
      btn('메뉴로 ▶', CALM.navy, 200, () => { state.tab = LANGS[state.lang].tabs[0]; go(MenuScene); });
    } else if (isWord) {
      const next = word[state.wordIdx + 1];
      add(`${state.wordIdx + 1} / ${word.length} 완성!`, 34, 0x6b5a3a, -ph / 2 + 100);
      add(this.ch, 130, INK, -20);
      add(`${strokesTxt}  다음 글자: ${next}`, 24, 0x8a7a5a, 70);
      speak([[this.ch, 'letter'], '잘했어요']);
      let adv = false;
      btn('🔊 다시 읽기', CALM.sand, -110, () => speak(this.ch, 'letter'));
      btn('다음 글자 ▶', CALM.navy, 110, () => { if (adv) return; adv = true; state.wordIdx++; go(HardScene, { ch: next, wordMode: true }); });
    } else {
      add('획순 완성!', 38, 0x6b5a3a, -ph / 2 + 100);
      add(this.ch, 130, INK, -20);
      add(strokesTxt, 26, 0x8a7a5a, 70);
      if (care.name) { sayAfter(this.ch, 'letter'); sayAfter(`${callName()}, 획순대로 잘 썼어!`); }
      else speak([[this.ch, 'letter'], '완성! 잘했어요!']);
      btn('🔊 다시 읽기', CALM.sand, -200, () => speak(this.ch, 'letter'));
      btn('🔄 다시 하기', CALM.sage, 0, () => go(HardScene, { ch: this.ch }));
      btn('다음 글자 ▶', CALM.navy, 200, () => {
        const list = CHAR_GROUPS[state.tab] || CHAR_GROUPS[LANGS[state.lang].tabs[0]];
        go(HardScene, { ch: list[(list.indexOf(this.ch) + 1) % list.length] });
      });
    }
    this.wait(1500).then(() => {
      if (this.dead || !timeOver() || restShown()) return;
      afterSpeech().then(() => !this.dead && !restShown() && showRest(() => this.world.goto(MenuScene)));
    });
  }
}

function angDiffRad(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}
void Rectangle;
