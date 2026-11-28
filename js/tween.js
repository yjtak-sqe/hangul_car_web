// 가벼운 트윈 엔진 (외부 라이브러리 없이)
export const Ease = {
  linear: t => t,
  outQuad: t => 1 - (1 - t) * (1 - t),
  inQuad: t => t * t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inCubic: t => t * t * t,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outBackBig: t => { const c1 = 2.6, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  outElastic: t => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3) + 1;
  },
  outBounce: t => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
};

function resolve(target, path) {
  const parts = path.split('.');
  let obj = target;
  for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
  return [obj, parts[parts.length - 1]];
}

export class Tweens {
  constructor(ticker) {
    this.list = [];
    ticker.add(t => this.update(t.deltaMS));
  }

  /**
   * tweens.to(sprite, { x: 100, 'scale.x': 2 }, { duration, ease, delay, yoyo, repeat, onUpdate, onComplete })
   * 반환값의 .done 은 끝날 때 resolve 되는 Promise
   */
  to(target, props, opts = {}) {
    const tw = {
      target, props,
      duration: opts.duration ?? 300,
      ease: opts.ease ?? Ease.outCubic,
      delay: opts.delay ?? 0,
      yoyo: !!opts.yoyo,
      repeat: opts.repeat ?? 0,
      onUpdate: opts.onUpdate,
      onComplete: opts.onComplete,
      group: opts.group,
      t: 0, started: false, from: null, dir: 1, dead: false,
    };
    tw.done = new Promise(res => { tw._resolve = res; });
    this.list.push(tw);
    return tw;
  }

  wait(ms, group) {
    return this.to({}, {}, { duration: ms, group }).done;
  }

  call(ms, fn, group) {
    return this.to({}, {}, { duration: ms, onComplete: fn, group });
  }

  killOf(target) {
    for (const tw of this.list) if (tw.target === target) tw.dead = true;
  }

  killGroup(group) {
    for (const tw of this.list) if (tw.group === group) tw.dead = true;
  }

  update(dt) {
    const list = this.list;
    for (let i = 0; i < list.length; i++) {
      const tw = list[i];
      if (tw.dead) continue;
      if (tw.target && tw.target.destroyed) { tw.dead = true; continue; }
      let d = dt;
      if (tw.delay > 0) { tw.delay -= d; if (tw.delay > 0) continue; d = -tw.delay; tw.delay = 0; }
      if (!tw.started) {
        tw.started = true;
        tw.from = {};
        for (const k in tw.props) { const [o, key] = resolve(tw.target, k); tw.from[k] = o[key]; }
      }
      tw.t += d / Math.max(1, tw.duration);
      let p = Math.min(1, tw.t);
      let e = tw.ease(tw.dir === 1 ? p : 1 - p);
      for (const k in tw.props) {
        const [o, key] = resolve(tw.target, k);
        o[key] = tw.from[k] + (tw.props[k] - tw.from[k]) * e;
      }
      tw.onUpdate && tw.onUpdate(e);
      if (p >= 1) {
        if (tw.yoyo && tw.dir === 1) { tw.dir = -1; tw.t = 0; continue; }
        if (tw.repeat !== 0) {
          if (tw.repeat > 0) tw.repeat--;
          tw.t = 0; tw.dir = 1; continue;
        }
        tw.dead = true;
        tw.onComplete && tw.onComplete();
        tw._resolve();
      }
    }
    // 끝난 트윈 정리 (중단된 것도 Promise는 풀어줌)
    if (list.some(tw => tw.dead)) {
      this.list = list.filter(tw => {
        if (tw.dead && tw._resolve) { tw._resolve(); tw._resolve = null; }
        return !tw.dead;
      });
    }
  }
}
