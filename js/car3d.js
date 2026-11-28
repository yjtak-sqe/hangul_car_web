// 진짜 3D 로 만든 자동차를 위에서 찍어 그림으로 굽는 렌더러 (시험판)
// three.js 로 차체·유리·바퀴를 입체로 만들고, 실내 조명 반사(RoomEnvironment)와 그림자를 넣어
// 다이캐스트 장난감 같은 광택을 낸다. 결과는 투명 배경 캔버스 → 게임(PixiJS)에서 그림으로 사용.
//
// 단위: 미터 비슷. 차 길이 4.4, 폭 1.85. 앞이 +z. 카메라는 위(+y)에서 아래를 본다.
import * as THREE from 'three';
import { RoomEnvironment } from '../lib/three-addons/RoomEnvironment.js';

let R = null;   // 공유 렌더러·환경
function setup() {
  if (R) return R;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  R = { renderer, env };
  return R;
}

// ── 모양 도우미 ──
function roundRect(w, l, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -l / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + l - r); s.quadraticCurveTo(x + w, y + l, x + w - r, y + l);
  s.lineTo(x + r, y + l); s.quadraticCurveTo(x, y + l, x, y + l - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
/** 위에서 본 차체 윤곽: 앞(+)이 살짝 좁고 둥근 코 */
function bodyPlan(W, L) {
  const s = new THREE.Shape();
  const hw = W / 2, hl = L / 2, nose = 0.16, tail = 0.08;
  s.moveTo(0, -hl);
  s.bezierCurveTo(hw - tail, -hl, hw, -hl + 0.15, hw, -hl + 0.45);
  s.lineTo(hw, hl - 0.9);
  s.bezierCurveTo(hw, hl - 0.35, hw - nose * 0.5, hl - 0.05, hw - nose * 2.2, hl);
  s.quadraticCurveTo(0, hl + 0.06, -hw + nose * 2.2, hl);
  s.bezierCurveTo(-hw + nose * 0.5, hl - 0.05, -hw, hl - 0.35, -hw, hl - 0.9);
  s.lineTo(-hw, -hl + 0.45);
  s.bezierCurveTo(-hw, -hl + 0.15, -hw + tail, -hl, 0, -hl);
  return s;
}
/** 위로 솟는 덩어리: 평면 모양을 높이 h 만큼 올리고 모서리를 둥글게 */
function slab(shape, h, bevel, seg = 8) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: h, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: seg, curveSegments: 32,
  });
  g.rotateX(-Math.PI / 2);   // 높이 → +y
  g.rotateY(Math.PI);        // 모양의 +y → 차의 앞(+z)
  g.computeVertexNormals();
  return g;
}

function paintMat(color, extra = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06, ...extra });
}

/**
 * 경찰 스포츠카 하나 (견본). 반환: Promise<HTMLCanvasElement> (투명 배경, 앞이 아래)
 * opt.px: 세로 픽셀 (차 길이 + 여백)
 */
export function renderPatrolCar3D(opt = {}) {
  const { renderer, env } = setup();
  const pxH = opt.px ?? 640;
  const W = 1.86, L = 4.5;
  const marginZ = 0.55, marginX = 0.45;
  const viewW = W + marginX * 2, viewL = L + marginZ * 2;
  const pxW = Math.round(pxH * viewW / viewL);
  renderer.setSize(pxW, pxH, false);

  const scene = new THREE.Scene();
  scene.environment = env;

  const black = paintMat(0x16181d);
  const white = paintMat(0xe8ebee, { envMapIntensity: 0.75 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a1426, roughness: 0.08, metalness: 0.3, clearcoat: 1, envMapIntensity: 0.32 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.85 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.25, metalness: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.12, metalness: 1 });
  const redLamp = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 0.6, roughness: 0.2 });
  const headLamp = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xfff1c8, emissiveIntensity: 0.9, roughness: 0.1 });
  const tailLamp = new THREE.MeshStandardMaterial({ color: 0xd01818, emissive: 0x900000, emissiveIntensity: 0.8, roughness: 0.15 });

  const car = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; car.add(m); return m; };

  // 바퀴 (차체 옆으로 살짝 보이게)
  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 32); tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 24); rimGeo.rotateZ(Math.PI / 2);
  for (const z of [1.42, -1.38]) for (const s of [-1, 1]) {
    add(tireGeo, rubber, s * (W / 2 - 0.02), 0.34, z);
    add(rimGeo, rim, s * (W / 2 - 0.01), 0.34, z);
  }

  // 아래 차체: 옆면·둥근 모서리는 검정, 윗면은 흰색 (일본 순찰차 투톤)
  const lower = slab(bodyPlan(W, L), 0.34, 0.2, 10);
  add(lower, [white, black], 0, 0.3, 0);
  // 바퀴 펜더 볼록
  for (const z of [1.42, -1.38]) for (const s of [-1, 1]) {
    const f = new THREE.SphereGeometry(0.42, 32, 16); f.scale(0.55, 0.42, 1.05);
    add(f, black, s * (W / 2 - 0.16), 0.66, z);
  }
  // 본넷 가운데 살짝 솟음

  // 유리 지붕(그린하우스): 옆에서 본 모양(뒤유리 → 지붕 → 앞유리)을 폭 방향으로 밀어 만든다
  const prof = new THREE.Shape();
  prof.moveTo(-1.5, 0);
  prof.bezierCurveTo(-1.2, 0.08, -0.95, 0.4, -0.7, 0.47);
  prof.lineTo(0.3, 0.5);
  prof.bezierCurveTo(0.6, 0.48, 0.95, 0.2, 1.25, 0);
  prof.lineTo(-1.5, 0);
  const cw = 1.34;
  const cabin = new THREE.ExtrudeGeometry(prof, { depth: cw, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 8, curveSegments: 32 });
  cabin.rotateY(-Math.PI / 2); cabin.translate(cw / 2, 0, 0); cabin.computeVertexNormals();
  add(cabin, glass, 0, 0.82, -0.05);
  // 지붕 (흰색): 유리 위 평평한 부분만 덮는다
  const roof = slab(roundRect(1.3, 0.92, 0.3), 0.02, 0.06, 8);
  add(roof, white, 0, 1.32, -0.25);
  // 문 기둥 (가운데 B필러)
  

  // 경광등
  const barBase = slab(roundRect(1.0, 0.24, 0.1), 0.02, 0.04, 4);
  add(barBase, chrome, 0, 1.4, -0.25);
  for (const s of [-1, 1]) {
    const lamp = slab(roundRect(0.44, 0.2, 0.08), 0.04, 0.05, 6);
    add(lamp, redLamp, s * 0.25, 1.45, -0.25);
  }
  // 앞·뒤 등
  for (const s of [-1, 1]) {
    const hl = new THREE.SphereGeometry(0.16, 24, 12); hl.scale(1.5, 0.35, 0.8);
    add(hl, headLamp, s * 0.6, 0.93, L / 2 - 0.24).rotation.y = s * 0.3;
    const tl = slab(roundRect(0.42, 0.1, 0.05), 0.02, 0.04, 4);
    add(tl, tailLamp, s * 0.55, 0.86, -L / 2 + 0.1);
  }
  // 앞 그릴, 사이드미러, 뒤 날개(스포일러)
  add(slab(roundRect(0.7, 0.08, 0.04), 0.02, 0.03, 4), chrome, 0, 0.55, L / 2 - 0.02);
  for (const s of [-1, 1]) {
    const mir = new THREE.SphereGeometry(0.12, 20, 10); mir.scale(1.1, 0.7, 0.7);
    add(mir, black, s * (W / 2 + 0.06), 0.98, 0.62);
  }
  add(slab(roundRect(1.6, 0.18, 0.08), 0.02, 0.04, 4), black, 0, 0.92, -L / 2 + 0.22);
  // 본넷 글씨 (얇은 판에 그림을 붙임)
  const tc = document.createElement('canvas'); tc.width = 512; tc.height = 128;
  const tg = tc.getContext('2d');
  tg.font = 'bold 92px Arial, sans-serif'; tg.textAlign = 'center'; tg.textBaseline = 'middle';
  tg.fillStyle = '#1a2a5a'; tg.fillText('POLICE', 256, 68);
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.26), new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: 0.3, clearcoat: 1 }));
  decal.rotation.x = -Math.PI / 2; decal.rotation.z = Math.PI;   // 앞(아래)에서 바로 읽히게
  decal.position.set(0, 0.875, 1.6);
  car.add(decal);
  scene.add(car);

  // 바닥 그림자 받이 + 빛
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3, 9, -4); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  sun.shadow.radius = 6; sun.shadow.bias = -0.0004;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x403830, 0.5));

  // 바로 위에서 내려다보는 카메라 (앞이 화면 아래)
  const cam = new THREE.OrthographicCamera(-viewW / 2, viewW / 2, viewL / 2, -viewL / 2, 0.1, 50);
  cam.position.set(0, 20, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);

  renderer.setClearColor(0x000000, 0);
  renderer.render(scene, cam);

  const out = document.createElement('canvas');
  out.width = pxW; out.height = pxH;
  out.getContext('2d').drawImage(renderer.domElement, 0, 0);

  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return out;
}
