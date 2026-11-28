// 파티클 · 자동차 뷰
import { Container, Sprite } from 'pixi.js';
import { TEX, CAR_TEX, CAR_TYPES } from './art.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(app, parent) {
    this.app = app;
    this.view = new Container();
    parent.addChild(this.view);
    this.list = [];
    this._fn = (t) => this.update(t.deltaMS / 1000);
    app.ticker.add(this._fn);
  }

  emit(tex, x, y, o = {}) {
    const s = new Sprite(tex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.tint = o.tint ?? 0xffffff;
    s.alpha = o.alpha ?? 1;
    if (o.blend) s.blendMode = o.blend;
    const sc = o.scale ?? 1;
    s.scale.set(sc);
    s.rotation = o.rot ?? rand(0, Math.PI * 2);
    this.view.addChild(s);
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
      if (k >= 1 || p.s.destroyed) { if (!p.s.destroyed) p.s.destroy(); continue; }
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
 * 탑뷰 자동차. 텍스처 원본은 58×126(앞=아래쪽 노란 헤드라이트).
 * setLength(px)로 길이를 맞춘다.
 */
export class CarView extends Container {
  constructor(type, { lights = false } = {}) {
    super();
    this.type = type;
    this.shadow = new Sprite(TEX.glow);
    this.shadow.anchor.set(0.5);
    this.shadow.tint = 0x000000;
    this.shadow.alpha = 0.35;
    this.shadow.scale.set(0.62, 1.15);
    this.shadow.position.set(3, 5);
    this.addChild(this.shadow);

    this.body = new Sprite(CAR_TEX[type]);
    this.body.anchor.set(0.5);
    this.addChild(this.body);

    this.lightsC = null;
    if (lights) this.setLights(true);
    this.lift = 0;
    this.setLength(100);
  }

  setLength(len) {
    this.len = len;
    this.scale.set(len / 126);
    return this;
  }

  setLift(v) {
    // v: 0(바닥) ~ 1(들어 올림) — 그림자가 멀어지고 커짐
    this.lift = v;
    this.shadow.position.set(3 + v * 10, 5 + v * 16);
    this.shadow.alpha = 0.35 - v * 0.12;
    this.shadow.scale.set(0.62 + v * 0.1, 1.15 + v * 0.12);
  }

  setLights(on) {
    if (on && !this.lightsC) {
      const c = new Container();
      // 헤드라이트 불빛 (앞=+y)
      const beam = new Sprite(TEX.glow);
      beam.anchor.set(0.5, 0.15); beam.position.set(0, 58);
      beam.scale.set(0.95, 1.1); beam.tint = 0xfff1b0; beam.alpha = 0.55; beam.blendMode = 'add';
      c.addChild(beam);
      [-16, 16].forEach(x => {
        const h = new Sprite(TEX.glow);
        h.anchor.set(0.5); h.position.set(x, 110 - 63); h.scale.set(0.28); h.tint = 0xfff6c8; h.blendMode = 'add';
        c.addChild(h);
        const t = new Sprite(TEX.glow);
        t.anchor.set(0.5); t.position.set(x, 15 - 63); t.scale.set(0.22); t.tint = 0xff3030; t.alpha = 0.8; t.blendMode = 'add';
        c.addChild(t);
      });
      const def = CAR_TYPES.find(t => t.id === this.type);
      if (def && def.siren) {
        const r = new Sprite(TEX.glow); r.anchor.set(0.5); r.position.set(-7, -20); r.scale.set(0.35); r.tint = 0xff2a2a; r.blendMode = 'add';
        const b = new Sprite(TEX.glow); b.anchor.set(0.5); b.position.set(7, -20); b.scale.set(0.35); b.tint = 0x2a6bff; b.blendMode = 'add';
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
