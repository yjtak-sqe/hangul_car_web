import { Application, Container, Graphics } from 'pixi.js';
import { DW, DH, state } from './config.js';
import { RES, makeCommonTextures } from './art.js';
import { Tweens, Ease } from './tween.js';
import { Background } from './background.js';
import { MenuScene } from './scenes/menu.js';

const FONT_SAMPLE = '자동차주차한글배울글자를골라보세요자음모음단어메뉴완성잘했어요다시하기읽기다음브라보정말모두했장난감통' +
  'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ0123456789/!:▶◀';

async function ensureFont(text) {
  if (!document.fonts || !document.fonts.load) return;
  try {
    await Promise.race([
      document.fonts.load('40px "Jua"', text),
      new Promise(r => setTimeout(r, 2500)),
    ]);
  } catch { /* 글꼴을 못 받아도 기본 글꼴로 진행 */ }
}

async function boot() {
  const app = new Application();
  await app.init({
    resizeTo: window, antialias: true, autoDensity: true, resolution: RES,
    background: '#0a0a20', preference: 'webgl', powerPreference: 'high-performance',
  });
  document.getElementById('stage').appendChild(app.canvas);

  const tweens = new Tweens(app.ticker);
  makeCommonTextures();
  await ensureFont(FONT_SAMPLE);   // 자동차 그림에도 Jua 글꼴을 쓰므로 먼저 받기

  const bg = new Background(app, tweens);
  app.stage.addChild(bg.view);
  const root = new Container();
  app.stage.addChild(root);
  const curtain = new Graphics();
  curtain.alpha = 0;
  curtain.eventMode = 'none';      // 전환 커튼이 클릭을 가로채지 않도록
  bg.view.eventMode = 'none';
  app.stage.addChild(curtain);
  app.stage.eventMode = 'static';
  app.stage.hitArea = app.screen;

  const world = {
    app, tweens, bg, root, state, busy: false, scene: null, scale: 1,
    ensureFont,
    setTheme(i) { bg.build(i, app.screen.width, app.screen.height, true); },
    /** HTML 요소를 설계 좌표 (x,y) 위치에 맞춰 배치 */
    placeOverlay(el, x, y) {
      el.style.left = `${root.x + x * root.scale.x}px`;
      el.style.top = `${root.y + y * root.scale.y}px`;
      el.style.setProperty('--s', root.scale.x.toFixed(4));
    },
    async goto(SceneClass, params = {}, { fade = true } = {}) {
      if (world.busy) return;
      world.busy = true;
      try {
        if (fade && world.scene) {
          tweens.killOf(curtain);
          await tweens.to(curtain, { alpha: 1 }, { duration: 220, ease: Ease.inQuad }).done;
        }
        if (world.scene) world.scene.destroy();
        const scene = new SceneClass(world, params);
        world.scene = scene;
        root.addChild(scene.view);
        scene.enter();
        if (fade) {
          scene.view.scale.set(1.025);
          scene.view.pivot.set(DW / 2, DH / 2);
          scene.view.position.set(DW / 2, DH / 2);
          tweens.to(scene.view.scale, { x: 1, y: 1 }, { duration: 420, ease: Ease.outCubic });
          await tweens.to(curtain, { alpha: 0 }, { duration: 300, ease: Ease.outQuad }).done;
        }
      } finally {
        world.busy = false;
      }
    },
  };

  function layout() {
    const w = app.screen.width, h = app.screen.height;
    const s = Math.min(w / DW, h / DH);
    world.scale = s;
    root.scale.set(s);
    root.position.set((w - DW * s) / 2, (h - DH * s) / 2);
    curtain.clear().rect(0, 0, w, h).fill(0x0a0a20);
    bg.build(state.theme, w, h, false);
    world.scene && world.scene.onLayout();
    document.getElementById('rotateHint').hidden = !(h > w * 1.15);
  }
  let rt = null;
  app.renderer.on('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 80); });
  layout();

  window.__world = world;   // 디버깅용
  const ver = document.querySelector('meta[name="app-version"]');
  document.getElementById('ver').textContent = ver ? 'v' + ver.content : '';
  await world.goto(MenuScene, {}, { fade: false });
  const loading = document.getElementById('loading');
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 600);
}

boot().catch(err => {
  console.error(err);
  const el = document.getElementById('loading');
  if (el) el.querySelector('p').textContent = '게임을 불러오지 못했어요. 새로고침해 주세요. (' + (err && err.message) + ')';
});
