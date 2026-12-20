// 파티클 · 자동차 뷰
import { Container, Sprite } from 'pixi.js';
import { TEX } from './art.js';
import { vehicleTexture, vehicleLayers, vehicleType, vehicleWidth, vehicleInfo, vehicleSize, VEH_LEN, SIREN_Y } from './vehicles.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(app, parent) {
    this.app = app;
    this.view = new Container();
    parent.addChild(this.view);
    this.list = [];
    this.pool = [];          // 다 쓴 스프라이트를 버리지 않고 다시 씀 (끊김 줄이기)
    this.max = 420;          // 한꺼번에 너무 많아지지 않게
    this._fn = (t) => this.update(t.deltaMS / 1000);
    app.ticker.add(this._fn);
  }

  emit(tex, x, y, o = {}) {
    if (this.list.length >= this.max) return null;
    let s = this.pool.pop();
    if (s && !s.destroyed) { s.texture = tex; s.visible = true; s.blendMode = 'normal'; }
    else { s = new Sprite(tex); s.anchor.set(0.5); this.view.addChild(s); }
    s.position.set(x, y);
    s.tint = o.tint ?? 0xffffff;
    s.alpha = o.alpha ?? 1;
    if (o.blend) s.blendMode = o.blend;
    const sc = o.scale ?? 1;
    s.scale.set(sc);
    s.rotation = o.rot ?? rand(0, Math.PI * 2);
    this.list.push({
      s, vx: o.vx ?? 0, vy: o.vy ?? 0, ax: o.ax ?? 0, ay: o.ay ?? 0,
      drag: o.drag ?? 0, spin: o.spin ?? 0, life: o.life ?? 1, age: 0,
      sc0: sc, sc1: o.scaleTo ?? sc, a0: s.alpha, fade: o.fade ?? 0.6,
      wobble: o.wobble ?? 0, ph: rand(0, 6.28), flip: o.flip ?? false,
    });
    return s;
  }

  /** 반짝이 폭발 */
  burst(x, y, { n = 12, colors = [0xffffff, 0xffe066, 0x8ef0ff], speed = 260, size = 0.5 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
      const v = speed * rand(0.55, 1.1);
      this.emit(i % 3 === 0 ? TEX.star : TEX.sparkle, x, y, {
        vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3.2, spin: rand(-6, 6),
        life: rand(0.45, 0.8), scale: size * rand(0.7, 1.2), scaleTo: 0.05,
        tint: colors[i % colors.length], blend: 'add', fade: 0.3,
      });
    }
  }

  /** 배기가스 한 모금: 뒤로 퍼지며 커지고 옅어짐 */
  puff(x, y, vx, vy, { tint = 0x9aa0a8, size = 0.45, alpha = 0.6, life = 0.75 } = {}) {
    this.emit(TEX.glow, x, y, {
      vx: vx + rand(-14, 14), vy: vy + rand(-14, 14), drag: 2.4, ay: -18,
      life: life * rand(0.8, 1.2), scale: size * rand(0.7, 1.1), scaleTo: size * 2.2,
      tint, alpha, fade: 0.9, rot: 0,
    });
  }

  /** 꽃가루(색종이) 비 */
  confetti(w, { n = 120, fromY = -30 } = {}) {
    const colors = [0xff5c8a, 0xffd23f, 0x3ec7ff, 0x7cf07c, 0xb28cff, 0xff9f43, 0xffffff];
    for (let i = 0; i < n; i++) {
      this.emit(i % 9 === 0 ? TEX.star : (i % 13 === 0 ? TEX.heart : TEX.confetti),
        rand(0, w), fromY - rand(0, 400), {
          vx: rand(-60, 60), vy: rand(120, 260), ay: 60, spin: rand(-5, 5),
          life: rand(3.2, 5), scale: rand(0.7, 1.3), tint: colors[i % colors.length],
          fade: 0.15, wobble: rand(40, 110), flip: true,
        });
    }
  }

  update(dt) {
    if (dt > 0.1) dt = 0.1;
    const keep = [];
    for (const p of this.list) {
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1 || p.s.destroyed) { if (!p.s.destroyed) { p.s.visible = false; this.pool.push(p.s); } continue; }
      p.vx += p.ax * dt; p.vy += p.ay * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
      p.s.x += p.vx * dt + (p.wobble ? Math.sin(p.age * 3 + p.ph) * p.wobble * dt : 0);
      p.s.y += p.vy * dt;
      p.s.rotation += p.spin * dt;
      const sc = p.sc0 + (p.sc1 - p.sc0) * k;
      if (p.flip) p.s.scale.set(sc * Math.cos(p.age * 6 + p.ph), sc);
      else p.s.scale.set(sc);
      p.s.alpha = k > 1 - p.fade ? p.a0 * (1 - k) / p.fade : p.a0;
      keep.push(p);
    }
    this.list = keep;
  }

  destroy() {
    this.app.ticker.remove(this._fn);
    this.view.destroy({ children: true });
  }
}

/**
 * 탑뷰 자동차. vehicles.js 의 차량 id 를 받는다 (앞 = +y 쪽, 길이 140 기준).
 * setLength(px)로 길이를 맞춘다.
 */
/** 0~1 밝기 → 회색 tint */
function shadeHex(k) { const v = Math.max(0, Math.min(255, Math.round(255 * k))); return (v << 16) | (v << 8) | v; }

export class CarView extends Container {
  constructor(id, { lights = false } = {}) {
    super();
    this.type = id;
    this.vtype = vehicleType(id);
    this.vw = vehicleWidth(id);
    this.size = Math.max(0.78, Math.min(1.12, vehicleSize(id)));   // 차종별 크기 (경차 작게, 버스 크게)
    this.shadow = new Sprite(TEX.glow);
    this.shadow.anchor.set(0.5);
    this.shadow.tint = 0x000000;
    this.shadow.alpha = 0.35;
    this.shadow.width = this.vw * 1.35; this.shadow.height = VEH_LEN * 1.12;
    this._sh = { x: this.shadow.scale.x, y: this.shadow.scale.y };
    this.shadow.position.set(3, 5);
    this.addChild(this.shadow);

    // 입체: 옆면 그림을 화면 위쪽으로 조금씩 겹쳐 올려 높이를 만들고 맨 위에 윗면을 얹는다
    this.stack = new Container();
    this.addChild(this.stack);
    const L = vehicleLayers(id);
    this.slices = [];
    const add = (tex, z, tint) => {
      const sp = new Sprite(tex); sp.anchor.set(0.5); sp.tint = tint;
      this.stack.addChild(sp); this.slices.push({ sp, z });
      return sp;
    };
    const STEP = 1.6;               // 화면에서 1px 안팎 (이보다 촘촘하면 휴대폰이 무거워짐)
    for (let z = 0; z < L.hb; z += STEP) add(L.side, z, shadeHex(0.42 + 0.3 * z / Math.max(1, L.hb)));
    this.body = add(L.top, L.hb, 0xffffff);
    if (L.hc) {
      for (let z = L.hb; z < L.hb + L.hc; z += STEP) add(L.cabSide, z, shadeHex(0.3 + 0.25 * (z - L.hb) / L.hc));
      add(L.cabTop, L.hb + L.hc, 0xffffff);
    }
    this.zTop = L.hb + L.hc;
    this._up = null;
    this.onRender = () => this._place();
    this.rare = vehicleInfo(id).rare;

    this.lightsC = null;
    if (lights) this.setLights(true);
    this.lift = 0;
    this.setLength(100);
  }

  /** 층마다 '화면 위쪽'으로 올리기 (차가 어느 방향으로 돌아도 위로 쌓이게) */
  _place() {
    const m = this.worldTransform;
    const det = m.a * m.d - m.b * m.c;
    if (!det) return;
    const key = m.a.toFixed(4) + ',' + m.c.toFixed(4) + ',' + this.lift.toFixed(3);
    if (key === this._up) return;
    this._up = key;
    const s = Math.sqrt(Math.abs(det));
    const ux = m.c / det * s, uy = -m.a / det * s;     // 화면 위쪽(1px)을 차 안쪽 좌표로
    const lift = this.lift * 12;
    for (const { sp, z } of this.slices) sp.position.set(ux * (z + lift), uy * (z + lift));
    if (this.lightsC) { const zl = this.zTop * 0.4 + lift; this.lightsC.position.set(ux * zl, uy * zl); }
  }

  setLength(len) {
    this.len = len;
    this.scale.set(len * this.size / VEH_LEN);
    return this;
  }

  setLift(v) {
    // v: 0(바닥) ~ 1(들어 올림) — 그림자가 멀어지고 커짐
    this.lift = v;
    this._up = null;
    this.shadow.position.set(3 + v * 10, 5 + v * 16);
    this.shadow.alpha = 0.35 - v * 0.12;
    this.shadow.scale.set(this._sh.x * (1 + v * 0.12), this._sh.y * (1 + v * 0.1));
  }

  setLights(on) {
    if (on && !this.lightsC) {
      const c = new Container();
      const hx = Math.max(4, this.vw / 2 - 9.5);
      const beam = new Sprite(TEX.glow);
      beam.anchor.set(0.5, 0.15); beam.position.set(0, 64);
      beam.scale.set(this.vw / 60, 1.1); beam.tint = 0xfff1b0; beam.alpha = 0.5; beam.blendMode = 'add';
      c.addChild(beam);
      [-hx, hx].forEach(x => {
        const h = new Sprite(TEX.glow);
        h.anchor.set(0.5); h.position.set(x, 61); h.scale.set(0.26); h.tint = 0xfff6c8; h.blendMode = 'add';
        c.addChild(h);
        const t = new Sprite(TEX.glow);
        t.anchor.set(0.5); t.position.set(x, -64); t.scale.set(0.2); t.tint = 0xff3030; t.alpha = 0.8; t.blendMode = 'add';
        c.addChild(t);
      });
      if (this.vtype in SIREN_Y) {
        const y = SIREN_Y[this.vtype];
        const amber = this.vtype === 'garbage' || this.vtype === 'tow';
        const r = new Sprite(TEX.glow); r.anchor.set(0.5); r.position.set(-8, y); r.scale.set(0.38); r.tint = amber ? 0xffb300 : 0xff2a2a; r.blendMode = 'add';
        const b = new Sprite(TEX.glow); b.anchor.set(0.5); b.position.set(8, y); b.scale.set(0.38); b.tint = amber ? 0xffb300 : (this.vtype === 'police' ? 0x2a6bff : 0xff2a2a); b.blendMode = 'add';
        c.addChild(r, b);
        c.siren = [r, b];
      }
      this.addChild(c);
      this.lightsC = c;
    } else if (!on && this.lightsC) {
      this.lightsC.destroy({ children: true });
      this.lightsC = null;
    }
  }

  tickSiren(time) {
    if (this.lightsC && this.lightsC.siren) {
      const on = Math.floor(time / 260) % 2 === 0;
      this.lightsC.siren[0].alpha = on ? 1 : 0.15;
      this.lightsC.siren[1].alpha = on ? 0.15 : 1;
    }
  }
}
