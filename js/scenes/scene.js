import { Container } from 'pixi.js';

/** 장면 공통: 트윈/이벤트/티커를 장면 수명에 묶어서 나갈 때 한 번에 정리 */
export class Scene {
  constructor(world, params = {}) {
    this.world = world;
    this.app = world.app;
    this.params = params;
    this.view = new Container();
    this._listeners = [];
    this._tickers = [];
    this.dead = false;
  }

  tw(target, props, opts = {}) { return this.world.tweens.to(target, props, { ...opts, group: this }); }
  wait(ms) { return this.world.tweens.wait(ms, this); }

  listen(evt, fn) { this.app.stage.on(evt, fn); this._listeners.push([evt, fn]); }
  tick(fn) { this.app.ticker.add(fn); this._tickers.push(fn); }

  /** 화면 좌표 → 설계 좌표(1280×800) */
  local(e) { return this.view.toLocal(e.global); }

  enter() {}
  onLayout() {}
  onDestroy() {}

  destroy() {
    this.dead = true;
    for (const [evt, fn] of this._listeners) this.app.stage.off(evt, fn);
    for (const fn of this._tickers) this.app.ticker.remove(fn);
    this.world.tweens.killGroup(this);
    this.onDestroy();
    this.view.destroy({ children: true });
  }
}
