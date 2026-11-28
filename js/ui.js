// UI 부품: 글자, 버튼
import { Container, Sprite, Text, Graphics } from 'pixi.js';
import { FONT, bakePanel, TEX } from './art.js';
import { Ease } from './tween.js';
import { sfx, unlockAudio } from './audio.js';

export function label(str, size, color = 0xffffff, o = {}) {
  const style = {
    fontFamily: FONT, fontSize: size, fill: color,
    align: 'center', fontWeight: o.weight ?? 'normal',
    letterSpacing: o.spacing ?? 0, padding: 12,
  };
  if (o.stroke) style.stroke = { color: o.stroke, width: o.strokeW ?? Math.max(3, size * 0.12), join: 'round' };
  if (o.shadow !== false && o.shadow !== undefined) {
    style.dropShadow = { color: o.shadow === true ? 0x000000 : o.shadow, alpha: o.shadowA ?? 0.35,
      blur: o.shadowBlur ?? 4, distance: o.shadowD ?? Math.max(2, size * 0.06), angle: Math.PI / 2 };
  }
  const t = new Text({ text: str, style });
  t.anchor.set(o.ax ?? 0.5, o.ay ?? 0.5);
  return t;
}

// 버튼 색 프리셋 (위/아래 그라데이션)
export const BTN = {
  blue: ['#5aa9ff', '#1f63d6'],
  green: ['#7be07b', '#2e9e46'],
  teal: ['#5fe0d6', '#14918c'],
  orange: ['#ffc15a', '#f07a1a'],
  pink: ['#ff8fc0', '#e0457f'],
  purple: ['#b99bff', '#6c45d8'],
  glass: ['rgba(255,255,255,0.28)', 'rgba(255,255,255,0.12)'],
  dark: ['rgba(10,20,50,0.72)', 'rgba(10,20,50,0.55)'],
};

/** 광택 둥근 버튼. tweens: Tweens, onTap: () => void */
export class Button extends Container {
  constructor(tweens, { w = 220, h = 64, text = '', size = 28, colors = BTN.blue, r = null, textColor = 0xffffff,
    onTap = null, icon = null, border = 'rgba(255,255,255,0.55)', sound = true } = {}) {
    super();
    this.tweens = tweens;
    this.w = w; this.h = h;
    const p = bakePanel(w, h, { r: r ?? h / 2, top: colors[0], bottom: colors[1], border, borderW: 2.5,
      shadow: 0.35, shadowY: 6, blur: 10, gloss: 0.4 });
    this.bg = new Sprite(p.tex);
    this.bg.anchor.set(0.5);
    this.addChild(this.bg);
    this.content = new Container();
    this.addChild(this.content);
    let tx = 0;
    if (icon) {
      this.content.addChild(icon);
      if (text) { icon.x = -size * 0.55 - 6; tx = size * 0.55; }
    }
    if (text) {
      this.txt = label(text, size, textColor, { stroke: 0x000000, strokeW: 0, shadow: true, shadowA: 0.3, shadowD: 2 });
      this.txt.x = icon ? tx - 4 : 0;
      this.txt.y = -1;
      this.content.addChild(this.txt);
      if (icon) this.content.x = -(tx - 4) / 2 + 4;
    }
    this.eventMode = 'static';
    this.cursor = 'pointer';
    this.onTap = onTap;
    this._base = 1;
    this.on('pointerover', () => this._to(1.06));
    this.on('pointerout', () => this._to(1));
    this.on('pointerdown', (e) => { e.stopPropagation(); unlockAudio(); this._to(0.92, 90); });
    this.on('pointerupoutside', () => this._to(1));
    this.on('pointertap', (e) => {
      e.stopPropagation();
      if (this.disabled) return;
      if (sound) sfx.click();
      this.tweens.killOf(this.scale);
      this.tweens.to(this.scale, { x: 1, y: 1 }, { duration: 260, ease: Ease.outBackBig });
      this.onTap && this.onTap();
    });
  }

  _to(s, d = 160) {
    this.tweens.killOf(this.scale);
    this.tweens.to(this.scale, { x: s, y: s }, { duration: d, ease: Ease.outCubic });
  }
}

// ── 아이콘 (Graphics) ────────────────────────────────────────
export function speakerIcon(size = 30, color = 0xffffff) {
  const g = new Graphics();
  const s = size / 30;
  g.poly([-11 * s, -5 * s, -5 * s, -5 * s, 3 * s, -12 * s, 3 * s, 12 * s, -5 * s, 5 * s, -11 * s, 5 * s]).fill(color);
  g.arc(4 * s, 0, 7 * s, -Math.PI / 3.2, Math.PI / 3.2).stroke({ width: 3 * s, color, cap: 'round' });
  g.arc(4 * s, 0, 13 * s, -Math.PI / 3.2, Math.PI / 3.2).stroke({ width: 3 * s, color, cap: 'round' });
  return g;
}

export function sunIcon(size = 30) {
  const g = new Graphics();
  const s = size / 30;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    g.moveTo(Math.cos(a) * 10 * s, Math.sin(a) * 10 * s).lineTo(Math.cos(a) * 15 * s, Math.sin(a) * 15 * s);
  }
  g.stroke({ width: 3 * s, color: 0xffd23f, cap: 'round' });
  g.circle(0, 0, 7.5 * s).fill(0xffd23f);
  return g;
}

export function sunsetIcon(size = 30) {
  const g = new Graphics();
  const s = size / 30;
  g.arc(0, 4 * s, 10 * s, Math.PI, 0).fill(0xff8a3d);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI + (i + 0.5) * Math.PI / 5;
    g.moveTo(Math.cos(a) * 13 * s, 4 * s + Math.sin(a) * 13 * s).lineTo(Math.cos(a) * 17 * s, 4 * s + Math.sin(a) * 17 * s);
  }
  g.stroke({ width: 3 * s, color: 0xff8a3d, cap: 'round' });
  g.moveTo(-15 * s, 7 * s).lineTo(15 * s, 7 * s).stroke({ width: 3 * s, color: 0xffd9b0, cap: 'round' });
  return g;
}

export function moonIcon(size = 30) {
  const g = new Graphics();
  const s = size / 30;
  g.circle(0, 0, 11 * s).fill(0xffe9a8);
  g.circle(6 * s, -4 * s, 9.5 * s).cut();
  g.star(9 * s, 7 * s, 4, 3.5 * s, 1.4 * s).fill(0xffffff);
  return g;
}

export function fullscreenIcon(size = 30, color = 0xffffff) {
  const g = new Graphics();
  const s = size / 30, a = 11 * s, b = 5 * s;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dx, dy]) => {
    g.moveTo(dx * a, dy * (a - b)).lineTo(dx * a, dy * a).lineTo(dx * (a - b), dy * a);
  });
  g.stroke({ width: 3 * s, color, cap: 'round', join: 'round' });
  return g;
}

export function checkIcon(size = 20, color = 0xffffff) {
  const g = new Graphics();
  const s = size / 20;
  g.moveTo(-7 * s, 0).lineTo(-2 * s, 5 * s).lineTo(8 * s, -6 * s).stroke({ width: 3.5 * s, color, cap: 'round', join: 'round' });
  return g;
}

/** 은은한 빛 (가산 혼합) */
export function glowSprite(color, scale = 1, alpha = 1) {
  const s = new Sprite(TEX.glow);
  s.anchor.set(0.5);
  s.tint = color;
  s.alpha = alpha;
  s.scale.set(scale);
  s.blendMode = 'add';
  return s;
}

export function musicIcon(size = 30, on = true, color = 0xffffff) {
  const g = new Graphics();
  const s = size / 30;
  g.circle(-6 * s, 8 * s, 4.5 * s).fill(color);
  g.circle(7 * s, 5 * s, 4.5 * s).fill(color);
  g.rect(-2.5 * s, -11 * s, 2.6 * s, 19 * s).fill(color);
  g.rect(10.4 * s, -14 * s, 2.6 * s, 19 * s).fill(color);
  g.poly([-2.5 * s, -11 * s, 13 * s, -14 * s, 13 * s, -9 * s, -2.5 * s, -6 * s]).fill(color);
  if (!on) g.moveTo(-14 * s, -14 * s).lineTo(14 * s, 14 * s).stroke({ width: 3.5 * s, color: 0xff5c5c, cap: 'round' });
  return g;
}
