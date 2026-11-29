// 화면 전체를 채우는 살아 있는 배경 (하늘·해/달·별·구름·도시·잔디·도로·지나가는 차)
import { Container, Sprite, TilingSprite, Graphics } from 'pixi.js';
import { TEX, THEMES } from './art.js';
import { randomVehicle } from './vehicles.js';
import { CarView } from './fx.js';
import { DW, DH, state } from './config.js';
import { placeOf, placeSkyline, placeGround } from './places.js';

const rand = (a, b) => a + Math.random() * (b - a);

class Layer {
  constructor(theme, w, h) {
    if (placeOf(state.place).night) theme = 2;      // 우주 기지는 늘 밤하늘
    this.theme = theme;
    this.t = THEMES[theme];
    this.place = placeOf(state.place);
    this.w = w; this.h = h;
    this.s = Math.min(w / DW, h / DH);
    this.view = new Container();
    this.time = 0;
    this.build();
  }

  build() {
    const { w, h, s, t, theme } = this;
    const horizon = Math.round(h * 0.6);
    this.horizon = horizon;

    const sky = new Sprite(TEX.sky[theme]);
    sky.width = w; sky.height = horizon + 4;
    this.view.addChild(sky);

    // 지평선 안개빛
    const haze = new Sprite(TEX.glow);
    haze.anchor.set(0.5);
    haze.tint = t.haze; haze.alpha = t.hazeAlpha; haze.blendMode = 'add';
    haze.width = w * 1.6; haze.height = 260 * s;
    haze.position.set(w / 2, horizon);
    this.view.addChild(haze);

    // 별
    this.stars = [];
    if (t.id === 'night') {
      for (let i = 0; i < 140; i++) {
        const st = new Sprite(i % 9 === 0 ? TEX.sparkle : TEX.dot);
        st.anchor.set(0.5);
        st.position.set(Math.random() * w, Math.random() * horizon * 0.92);
        const big = i % 9 === 0;
        st.scale.set((big ? rand(0.25, 0.45) : rand(0.12, 0.3)) * Math.max(0.7, s));
        st.tint = [0xffffff, 0xcfe0ff, 0xfff2c4][i % 3];
        st.blendMode = 'add';
        st._ph = rand(0, 6.28); st._sp = rand(0.8, 2.6); st._base = rand(0.45, 1);
        this.view.addChild(st);
        this.stars.push(st);
      }
      // 유성
      this.shooting = null;
      this.nextShoot = rand(3, 7);
    }

    // 해 / 달
    this.rays = null;
    if (t.id === 'day') {
      const cx = 170 * s, cy = 180 * s;
      const glow = new Sprite(TEX.glow); glow.anchor.set(0.5); glow.tint = 0xfff1b0; glow.alpha = 0.7;
      glow.blendMode = 'add'; glow.scale.set(3.6 * s); glow.position.set(cx, cy);
      const rays = new Graphics();
      for (let i = 0; i < 14; i++) {
        const a0 = i * Math.PI * 2 / 14, a1 = a0 + 0.12;
        rays.poly([0, 0, Math.cos(a0) * 330, Math.sin(a0) * 330, Math.cos(a1) * 330, Math.sin(a1) * 330]);
      }
      rays.fill({ color: 0xfff6c8, alpha: 0.1 });
      rays.position.set(cx, cy); rays.scale.set(s); rays.blendMode = 'add';
      const sun = new Sprite(TEX.sun); sun.anchor.set(0.5); sun.position.set(cx, cy); sun.scale.set(1.05 * s);
      this.view.addChild(rays, glow, sun);
      this.rays = rays; this.sun = sun;
    } else if (t.id === 'evening') {
      const cx = w * 0.8, cy = horizon - 150 * s;
      const glow = new Sprite(TEX.glow); glow.anchor.set(0.5); glow.tint = 0xff7a3a; glow.alpha = 0.9;
      glow.blendMode = 'add'; glow.scale.set(6 * s); glow.position.set(cx, cy);
      const sun = new Sprite(TEX.sunset); sun.anchor.set(0.5); sun.position.set(cx, cy); sun.scale.set(1.15 * s);
      this.view.addChild(glow, sun);
      this.sun = sun;
    } else {
      const cx = 170 * s, cy = 180 * s;
      const glow = new Sprite(TEX.glow); glow.anchor.set(0.5); glow.tint = 0x9fb8ff; glow.alpha = 0.6;
      glow.blendMode = 'add'; glow.scale.set(3.4 * s); glow.position.set(cx, cy);
      const moon = new Sprite(TEX.moon); moon.anchor.set(0.5); moon.position.set(cx, cy); moon.scale.set(0.95 * s);
      this.view.addChild(glow, moon);
    }

    // 구름
    this.clouds = [];
    if (t.cloud !== null) {
      for (let i = 0; i < 6; i++) {
        const c = new Sprite(TEX.cloud[i % 3]);
        c.anchor.set(0.5);
        const sc = rand(0.55, 1.1) * s;
        c.scale.set(sc);
        c.tint = t.cloud;
        c.alpha = t.id === 'evening' ? 0.75 : 0.95;
        c.position.set((i / 6) * w + rand(-60, 60) * s, rand(50, horizon * 0.5));
        c._v = rand(6, 16) * s * (sc / s);
        this.view.addChild(c);
        this.clouds.push(c);
      }
    }

    // 도시 실루엣 (두 겹, 패럴랙스)
    this.city = [0, 1].map(layer => {
      const tex = this.place.id === 'city' ? TEX.skyline[theme][layer] : placeSkyline(this.place.id, theme, layer);
      const ts = new TilingSprite({ texture: tex, width: w, height: 220 });
      const k = (layer === 0 ? 0.95 : 0.7) * Math.max(0.6, s);
      ts.tileScale.set(k);
      ts.height = 220 * k;
      ts.y = horizon - ts.height + 2;
      ts.tilePosition.x = layer * 300;
      this.view.addChild(ts);
      return ts;
    });

    // 잔디
    const ground = new Sprite(this.place.id === 'city' ? TEX.ground[theme] : placeGround(this.place.id, theme));
    ground.position.set(0, horizon);
    ground.width = w; ground.height = h - horizon + 2;
    this.view.addChild(ground);

    // 도로
    const roadH = Math.max(26, 40 * s);
    const road = new Graphics();
    road.rect(0, horizon, w, roadH).fill(t.road);
    road.rect(0, horizon, w, 3 * s).fill({ color: 0xffffff, alpha: this.place.id === 'snow' ? 0.85 : 0.25 });
    road.rect(0, horizon + roadH - 3 * s, w, 3 * s).fill({ color: 0x000000, alpha: 0.35 });
    this.view.addChild(road);
    const dash = new Graphics();
    for (let x = 0; x < w + 80 * s; x += 46 * s) dash.rect(x, horizon + roadH / 2 - 2 * s, 24 * s, 4 * s);
    dash.fill({ color: 0xffe066, alpha: 0.85 });
    this.view.addChild(dash);
    this.dash = dash;
    this.road = { y: horizon, h: roadH };

    // 지나가는 자동차
    this.traffic = new Container();
    this.view.addChild(this.traffic);
    this.cars = [];
    this.nextCar = rand(0.3, 1.5);

    // 눈 마을: 펑펑 내리는 눈
    this.flakes = [];
    if (this.place.id === 'snow') {
      for (let i = 0; i < 90; i++) {
        const f = new Sprite(TEX.dot);
        f.anchor.set(0.5);
        const near = i % 4 === 0;
        f.scale.set((near ? rand(0.45, 0.7) : rand(0.18, 0.38)) * Math.max(0.7, s));
        f.alpha = near ? 0.95 : rand(0.55, 0.85);
        f.position.set(Math.random() * w, Math.random() * h);
        f._vy = (near ? rand(60, 90) : rand(25, 50)) * s; f._ph = rand(0, 6.28); f._sw = rand(10, 26) * s;
        this.view.addChild(f);
        this.flakes.push(f);
      }
    }
  }

  spawnCar() {
    const { w, s, road } = this;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const grp = this.place.bundle && Math.random() < 0.75 ? this.place.bundle : (Math.random() < 0.7 ? 'city' : 'work');
    const car = new CarView(randomVehicle(grp), { lights: this.t.id === 'night' });
    car.setLength(Math.max(34, 52 * s));
    car.angle = dir === 1 ? -90 : 90;    // 앞(헤드라이트)이 진행 방향으로
    car.y = road.y + (dir === 1 ? road.h * 0.72 : road.h * 0.3);
    car.x = dir === 1 ? -60 * s : w + 60 * s;
    car._v = dir * rand(90, 170) * s;
    car._bob = rand(0, 6);
    this.traffic.addChild(car);
    this.cars.push(car);
  }

  update(dt) {
    this.time += dt;
    const { w, s } = this;
    if (this.rays) this.rays.rotation += dt * 0.05;
    for (const c of this.clouds) {
      c.x += c._v * dt;
      if (c.x - c.width / 2 > w) c.x = -c.width / 2;
    }
    for (const st of this.stars) {
      st.alpha = st._base * (0.55 + 0.45 * Math.sin(this.time * st._sp + st._ph));
    }
    if (this.stars.length) {
      this.nextShoot -= dt;
      if (this.nextShoot <= 0 && !this.shooting) {
        const sh = new Sprite(TEX.sparkle);
        sh.anchor.set(0.5); sh.blendMode = 'add'; sh.scale.set(0.5 * s);
        sh.position.set(rand(w * 0.1, w * 0.7), rand(20, this.horizon * 0.35));
        sh._vx = 520 * s; sh._vy = 220 * s; sh._life = 0.9;
        this.view.addChildAt(sh, 2);
        this.shooting = sh;
      }
      if (this.shooting) {
        const sh = this.shooting;
        sh.x += sh._vx * dt; sh.y += sh._vy * dt; sh._life -= dt;
        sh.alpha = Math.max(0, sh._life / 0.9);
        sh.scale.x = 0.5 * s * (1 + (0.9 - sh._life) * 2);
        sh.rotation = Math.atan2(sh._vy, sh._vx);
        if (sh._life <= 0) { sh.destroy(); this.shooting = null; this.nextShoot = rand(4, 9); }
      }
    }
    for (const f of this.flakes) {
      f.y += f._vy * dt;
      f.x += Math.sin(this.time * 1.3 + f._ph) * f._sw * dt;
      if (f.y > this.h + 10) { f.y = -10; f.x = Math.random() * w; }
    }
    this.city[0].tilePosition.x -= dt * 3;
    this.city[1].tilePosition.x -= dt * 7;

    this.nextCar -= dt;
    if (this.nextCar <= 0) { this.spawnCar(); this.nextCar = rand(1.6, 4.2); }
    this.cars = this.cars.filter(car => {
      car.x += car._v * dt;
      car.tickSiren(this.time * 1000);
      if (car.x < -120 * s || car.x > w + 120 * s) { car.destroy({ children: true }); return false; }
      return true;
    });
  }

  destroy() { this.view.destroy({ children: true }); }
}

export class Background {
  constructor(app, tweens) {
    this.app = app;
    this.tweens = tweens;
    this.view = new Container();
    this.layer = null;
    this.theme = 0;
    app.ticker.add(t => this.layer && this.layer.update(Math.min(0.1, t.deltaMS / 1000)));
  }

  build(theme, w, h, fade = false) {
    const old = this.layer;
    this.theme = theme;
    this.layer = new Layer(theme, w, h);
    this.view.addChild(this.layer.view);
    if (fade && old) {
      this.layer.view.alpha = 0;
      this.tweens.to(this.layer.view, { alpha: 1 }, { duration: 600 }).done.then(() => old.destroy());
    } else if (old) {
      old.destroy();
    }
  }
}
