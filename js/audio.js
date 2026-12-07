// 배경음악 · 음성(TTS) · 효과음
import { JAMO_SAY } from './data.js';
import { Tune } from './music.js';
import { soundOn, getSetting, setSetting, onSetting } from './settings.js';

// ── 배경음악 ────────────────────────────────────────────────
// 1) music/ 폴더에 그 글자 노래 파일이 있으면 그 노래를 재생
//    한글: music/<이름>송.mp3 (예: 비읍송.mp3, 아송.mp3)   알파벳: music/abc_<소문자>.mp3 (예: abc_a.mp3)
// 2) 없으면 게임 안 작곡기(music.js)가 글자마다 다른 멜로디로 연주
const BGM_FILES = {
  'ㄱ': ['music/기역송_1.mp3', 'music/기역송_2.mp3'],
};
function songFiles(ch) {
  if (BGM_FILES[ch]) return BGM_FILES[ch];
  if (JAMO_SAY[ch]) return [`music/${JAMO_SAY[ch]}송.mp3`];
  if (/^[A-Za-z]$/.test(ch)) return [`music/abc_${ch.toLowerCase()}.mp3`];
  return [];
}

let bgmAudio = null;
let tune = null, tuneGain = null;
let lastCh = null;

// 소리 설정(settings.js)을 따른다
export function isMusicOn() { return soundOn('sound.bgm'); }
export function setMusic(on) {
  setSetting('sound.bgm', on);
  if (on && getSetting('sound.all') === false) setSetting('sound.all', true);
}
onSetting((key) => {
  if (!key.startsWith('sound.')) return;
  if (key === 'sound.bgm' || key === 'sound.all') { if (isMusicOn()) { if (lastCh && !bgmAudio && !tune) playBgm(lastCh); } else stopBgm(true); }
  if (!soundOn('sound.engine')) engine.stop(true);
  if (getSetting('sound.all') === false) stopVoice();
});
const voiceOn = k => k === 'force' || soundOn('sound.' + k);

function startTune(ch) {
  unlockAudio();
  if (!ctx) return;
  tuneGain = ctx.createGain();
  tuneGain.gain.value = 0.0001;
  tuneGain.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 0.8);
  tuneGain.connect(master);
  tune = new Tune(ctx, tuneGain, ch);
  tune.start();
}

export function playBgm(ch) {
  stopBgm(true);
  lastCh = ch;
  if (!isMusicOn()) return;
  const files = songFiles(ch);
  if (!files.length) { startTune(ch); return; }
  const a = new Audio(files[Math.floor(Math.random() * files.length)]);
  a.loop = true;
  a.volume = 0.35;
  bgmAudio = a;
  // 노래 파일이 없으면(404) 작곡기로
  a.addEventListener('error', () => { if (bgmAudio === a) { bgmAudio = null; startTune(ch); } });
  a.play().catch(() => {});
}

export function stopBgm(keepCh = false) {
  if (!keepCh) lastCh = null;
  if (bgmAudio) { bgmAudio.pause(); bgmAudio = null; }
  if (tune) { tune.stop(); tune = null; }
  if (tuneGain && ctx) {
    const g = tuneGain;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    setTimeout(() => g.disconnect(), 400);
    tuneGain = null;
  }
}

// 화면을 벗어나면 음악 멈춤 (휴대폰에서 다른 앱으로 갔을 때)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (bgmAudio) bgmAudio.pause(); if (ctx && ctx.state === 'running') ctx.suspend(); }
  else { if (bgmAudio && isMusicOn()) bgmAudio.play().catch(() => {}); if (ctx && ctx.state === 'suspended') ctx.resume(); }
});

// ── 음성 (MeloTTS 서버 → 실패하면 브라우저 내장 음성) ─────────
// 집 서버(docker tts-server, 포트 8093)에서 열었을 때만 MeloTTS 사용.
// ?tts=https://주소/tts 로 서버 주소를 직접 지정할 수도 있음.
const params = new URLSearchParams(location.search);
const TTS_URL = params.get('tts') || `${location.protocol}//${location.hostname}:8093/tts`;
const ttsCache = {};
let ttsAudio = null;
// GitHub Pages 등에서는 서버가 없으므로 처음부터 브라우저 음성 사용
let ttsServerOk = !location.hostname.endsWith('github.io') || params.has('tts');

// 기기마다 기본 음성이 달라서, 품질 좋은 한국어 음성을 이름으로 골라 고정한다.
// (데스크톱 크롬: Google 한국의 / 엣지: SunHi·InJoon 온라인 / 애플: Yuna / 윈도우: Heami)
const VOICE_PREF = {
  ko: [/Google\s*한국/i, /SunHi|InJoon|Hyunsu|Online \(Natural\)/i, /Yuna/i, /Heami/i],
  en: [/Google US English/i, /Aria|Jenny|Ana|Guy.*Online/i, /Samantha/i, /Zira/i, /Google UK English Female/i],
};
const voices = { ko: null, en: null };
function pickVoice(lang) {
  if (!window.speechSynthesis) return null;
  const all = window.speechSynthesis.getVoices();
  const vs = all.filter(v => (lang === 'ko' ? /^ko/i : /^en[-_]US/i).test(v.lang));
  const pool = vs.length ? vs : all.filter(v => new RegExp('^' + lang, 'i').test(v.lang));
  for (const re of VOICE_PREF[lang]) { const v = pool.find(x => re.test(x.name)); if (v) return v; }
  return pool[0] || null;
}
if (window.speechSynthesis) {
  const refresh = () => { voices.ko = pickVoice('ko'); voices.en = pickVoice('en'); };
  refresh();
  window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

function browserSpeak(text, lang = 'ko') {
  if (!window.speechSynthesis) return;
  stopVoice();                      // 미리 만든 음성이 나오는 중이면 멈추고 말함 (겹치지 않게)
  speechEndsAt = performance.now() + 400 + String(text).length * 230;   // 대략 끝나는 시각
  const u = new SpeechSynthesisUtterance(text);
  if (!voices[lang]) voices[lang] = pickVoice(lang);
  if (voices[lang]) u.voice = voices[lang];
  u.lang = lang === 'ko' ? 'ko-KR' : 'en-US';
  u.rate = lang === 'ko' ? 0.85 : 0.8;
  u.pitch = 1.15;
  window.speechSynthesis.speak(u);
}

// 알파벳 한 글자는 글자 이름으로 읽기 (A → "ay")
const LETTER_SAY = {
  a: 'ay', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'ef', g: 'jee', h: 'aitch', i: 'eye', j: 'jay',
  k: 'kay', l: 'el', m: 'em', n: 'en', o: 'oh', p: 'pee', q: 'cue', r: 'ar', s: 'ess', t: 'tee',
  u: 'you', v: 'vee', w: 'double you', x: 'ex', y: 'why', z: 'zee',
};

// ── 미리 만든 음성 파일 (voice/index.json) ────────────────────
// Google Cloud Text-to-Speech(Chirp 3 HD)로 미리 만들어 둔 mp3. 어느 기기에서나 같은 목소리.
// 1) 말할 내용 전체가 파일로 있으면 그 파일
// 2) 짧은 한글 단어는 글자(음절) 파일을 이어서
// 3) 그래도 없으면 브라우저 음성
let voiceToken = 0;
let voiceIndex = null;
let speechEndsAt = 0;
// 음성 파일을 다시 만들면 이름이 같아도 새로 받도록 앱 버전을 붙인다
const VQ = '?v=' + (document.querySelector('meta[name=app-version]')?.content || '0');
const voiceReady = fetch('voice/index.json' + VQ).then(r => r.ok ? r.json() : null).then(j => { voiceIndex = j; }).catch(() => {});
let voiceNodes = [];
const bufCache = {};      // path → Promise<AudioBuffer>

// 소리 파일을 미리 받아 풀어 둔다 (누르자마자 나오도록). Web Audio 가 없으면 null
function loadBuf(path) {
  if (!bufCache[path]) {
    bufCache[path] = fetch('voice/' + path + VQ)
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => {
        const dc = ctx || (loadBuf.dc ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 24000));
        return new Promise((res, rej) => dc.decodeAudioData(ab, res, rej));
      })
      .catch(() => { delete bufCache[path]; return null; });
  }
  return bufCache[path];
}

function pathsFor(text, lang) {
  if (!voiceIndex) return null;
  const table = voiceIndex[lang] || {};
  const key = lang === 'en' ? (text.length === 1 ? text.toUpperCase() : text.toLowerCase()) : text;
  if (table[key]) return [table[key]];
  if (lang === 'ko' && !/\s/.test(key) && key.length <= 4 && [...key].every(c => table[c])) return [...key].map(c => table[c]);
  // '빨간 세단' 처럼 띄어 쓴 말: 낱말마다 파일이 있으면 이어서
  const words = key.split(/\s+/);
  if (words.length > 1 && words.every(w => table[w])) return words.map(w => table[w]);
  return null;
}

/** 다음에 말할 내용을 미리 받아 두기 (화면이 열릴 때 부르면 첫 재생도 바로 나옴) */
export async function preloadSpeech(rawText) {
  await voiceReady;
  const raw = String(rawText).trim();
  const en = /^[A-Za-z]+$/.test(raw);
  const ps = pathsFor(en ? raw : (JAMO_SAY[raw] || raw), en ? 'en' : 'ko');
  if (ps) ps.forEach(loadBuf);
}

function stopVoice() {
  voiceToken++;
  for (const n of voiceNodes) { try { n.stop(); } catch {} }
  voiceNodes = [];
  if (ttsAudio) ttsAudio.pause();
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

/** 미리 만든 음성으로 말하기. 성공하면 true */
async function speakFile(text, lang, pre = null) {
  await voiceReady;
  const paths = pre || pathsFor(text, lang);
  if (!paths) return false;
  stopVoice();
  const token = voiceToken;
  unlockAudio();
  const bufs = await Promise.all(paths.map(loadBuf));
  if (token !== voiceToken) return true;          // 그사이 다른 말을 눌렀음
  if (!ctx || bufs.some(b => !b)) {
    // Web Audio 를 못 쓰면 <audio> 로 차례대로
    for (const p of paths) {
      if (token !== voiceToken) return true;
      const a = new Audio('voice/' + p + VQ);
      const ok = await new Promise(res => { a.onended = () => res(true); a.onerror = () => res(false); a.play().catch(() => res(false)); });
      if (!ok) return false;
    }
    speechEndsAt = performance.now();
    return true;
  }
  if (!voiceGain) { voiceGain = ctx.createGain(); voiceGain.gain.value = 1; voiceGain.connect(ctx.destination); }
  let t = ctx.currentTime + 0.02;
  for (const b of bufs) {
    const src = ctx.createBufferSource();
    src.buffer = b; src.connect(voiceGain); src.start(t);
    voiceNodes.push(src);
    t += b.duration + (bufs.length > 1 ? 0.03 : 0);
  }
  speechEndsAt = performance.now() + (t - ctx.currentTime) * 1000;
  return true;
}
let voiceGain = null;

/** 여러 말을 이어서: speak(['ㄱ', '완성! 잘했어요!']) */
async function speakList(list) {
  await voiceReady;
  const parts = list.map(t => {
    const raw = String(t).trim();
    if (/[A-Za-z]/.test(raw) && /^[A-Za-z0-9 ,.!?'-]+$/.test(raw) && !voiceIndex?.ko?.[raw]) return pathsFor(raw, 'en');
    return pathsFor(JAMO_SAY[raw] || raw, 'ko');
  });
  if (parts.every(Boolean) && await speakFile('', 'ko', parts.flat())) return;
  browserSpeak(list.map(t => JAMO_SAY[t] || t).join(' '));
}

/**
 * 말하기. kind: 'letter'(글자) · 'guide'(칭찬·안내) · 'carName'(자동차 이름) — 설정에서 끈 종류는 말하지 않음.
 * 여러 말: speak([[글자, 'letter'], '완성! 잘했어요!'])  (그냥 문자열이면 kind를 따름)
 */
export async function speak(rawText, kind = 'guide') {
  if (Array.isArray(rawText)) {
    const list = rawText.map(x => (Array.isArray(x) ? x : [x, kind])).filter(([, k]) => voiceOn(k)).map(([t]) => t);
    if (!list.length) return;
    return list.length === 1 ? speak(list[0], 'force') : speakList(list);
  }
  if (!voiceOn(kind)) return;
  const raw = String(rawText).trim();
  // 'SUV' 처럼 영어 글자로 된 한국어 이름은 한국어 음성 파일을 먼저 쓴다
  await voiceReady;
  if (voiceIndex?.ko?.[raw] && raw.length > 1 && await speakFile(raw, 'ko')) return;
  // 영어 낱말·문장 ('Too long!', '3 strokes' 등)은 영어 음성으로
  if (/[A-Za-z]/.test(raw) && /^[A-Za-z0-9 ,.!?'-]+$/.test(raw)) {
    if (await speakFile(raw, 'en')) return;
    browserSpeak(raw.length === 1 ? LETTER_SAY[raw.toLowerCase()] : raw.toLowerCase(), 'en');
    return;
  }
  const text = JAMO_SAY[raw] || raw;
  if (await speakFile(text, 'ko')) return;
  if (!ttsServerOk) { browserSpeak(text); return; }
  try {
    let url = ttsCache[text];
    if (!url) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const res = await fetch(TTS_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }), signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('tts ' + res.status);
      url = URL.createObjectURL(await res.blob());
      ttsCache[text] = url;
    }
    stopVoice();
    ttsAudio = new Audio(url);
    speechEndsAt = performance.now() + 400 + text.length * 230;
    await ttsAudio.play();
  } catch (e) {
    ttsServerOk = false;      // 한 번 실패하면 이번 접속 동안은 브라우저 음성만 사용
    browserSpeak(text);
  }
}

// ── 효과음 (Web Audio로 직접 합성, 파일 없음) ─────────────────
let ctx = null;
let master = null;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(freq, { at = 0, dur = 0.18, type = 'sine', vol = 1, slide = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

// 도레미솔라 (펜타토닉) — 주차할수록 음이 올라감
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0];

export const sfx = {
  pick()  { tone(420, { dur: 0.12, type: 'triangle', slide: 1.8, vol: 0.6 }); },
  drop()  { tone(300, { dur: 0.14, type: 'triangle', slide: 0.6, vol: 0.5 }); },
  back()  { tone(500, { dur: 0.16, type: 'triangle', slide: 0.5, vol: 0.45 }); },
  click() { tone(880, { dur: 0.07, type: 'square', vol: 0.18 }); },
  pop()   { tone(600 + Math.random() * 300, { dur: 0.09, type: 'sine', slide: 1.9, vol: 0.35 }); },
  rare()  { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, { at: i * 0.07, dur: 0.3, type: 'triangle', vol: 0.5 })); },
  park(i) {
    const f = SCALE[i % SCALE.length] * (1 + Math.floor(i / SCALE.length) * 0.5);
    tone(f, { dur: 0.25, type: 'sine', vol: 0.8 });
    tone(f * 2, { at: 0.02, dur: 0.18, type: 'triangle', vol: 0.25 });
  },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      tone(f, { at: i * 0.11, dur: 0.35, type: 'triangle', vol: 0.7 }));
    tone(1568, { at: 0.6, dur: 0.6, type: 'sine', vol: 0.5 });
  },
};
// 효과음 설정을 끄면 모든 효과음이 조용해짐
for (const k of Object.keys(sfx)) { const f = sfx[k]; sfx[k] = (...a) => { if (soundOn('sound.sfx')) f.apply(sfx, a); }; }

// ── 자동차 엔진 소리 (집어서 옮기는 동안) ─────────────────────
// 톱니파 두 개 + 털털거리는 떨림 + 낮은 통과 필터. 빨리 움직일수록 회전수가 올라간다.
// kind: car · sport · big · moto · ev(전기 윙 소리) · jet · heli
const ENGINE = {
  car:   { f: 52, wave: 'sawtooth', cut: 520, putt: 0.45, vol: 0.7 },
  sport: { f: 78, wave: 'sawtooth', cut: 900, putt: 0.35, vol: 0.6 },
  big:   { f: 34, wave: 'sawtooth', cut: 380, putt: 0.6, vol: 0.85 },
  moto:  { f: 92, wave: 'square', cut: 1100, putt: 0.55, vol: 0.45 },
  ev:    { f: 340, wave: 'sine', cut: 2400, putt: 0, vol: 0.3 },
  jet:   { f: 0, noise: true, cut: 900, putt: 0, vol: 0.8 },
  heli:  { f: 40, wave: 'sawtooth', cut: 300, putt: 0.9, chop: 11, vol: 0.85 },
};
let eng = null;
function noiseBuf() {
  if (noiseBuf.b) return noiseBuf.b;
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (noiseBuf.b = b);
}
export const engine = {
  start(kind = 'car') {
    if (!ctx || !soundOn('sound.engine')) return;
    this.stop(true);
    const P = ENGINE[kind] || ENGINE.car, t = ctx.currentTime;
    const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(P.vol, t + 0.12);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P.cut; lp.Q.value = 2;
    const am = ctx.createGain(); am.gain.value = 1;
    am.connect(lp); lp.connect(out); out.connect(master);
    const nodes = [];
    if (P.noise) {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf(); n.loop = true; n.connect(am); n.start(); nodes.push(n);
    } else {
      for (const [mul, g] of [[1, 1], [2.01, 0.45], [0.5, 0.6]]) {
        const o = ctx.createOscillator(); o.type = P.wave; o.frequency.value = P.f * mul;
        const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg); gg.connect(am); o.start(); nodes.push(o);
      }
    }
    let lfo = null;
    if (P.putt) {   // 부릉부릉 떨림: 음량을 빠르게 흔든다
      lfo = ctx.createOscillator(); lfo.type = P.chop ? 'square' : 'sine'; lfo.frequency.value = P.chop || P.f / 3;
      const depth = ctx.createGain(); depth.gain.value = P.putt * 0.5; lfo.connect(depth); depth.connect(am.gain); lfo.start(); nodes.push(lfo);
      am.gain.value = 1 - P.putt * 0.5;
    }
    eng = { P, out, lp, nodes, lfo, rpm: 0 };
  },
  /** v: 0(멈춤) ~ 1(아주 빠름) */
  setSpeed(v) {
    if (!eng || !ctx) return;
    v = Math.max(0, Math.min(1, v));
    eng.rpm += (v - eng.rpm) * 0.15;
    const now = performance.now();
    if (now - (eng.last || 0) < 66) return;
    eng.last = now;
    const r = eng.rpm, t = ctx.currentTime, P = eng.P;
    const k = 1 + r * 1.3;
    if (!P.noise) eng.nodes.slice(0, 3).forEach((o, i) => o.frequency.setTargetAtTime(P.f * [1, 2.01, 0.5][i] * k, t, 0.05));
    if (eng.lfo && !P.chop) eng.lfo.frequency.setTargetAtTime(P.f / 3 * k, t, 0.05);
    eng.lp.frequency.setTargetAtTime(P.cut * (1 + r * 1.6), t, 0.05);
    eng.out.gain.setTargetAtTime(P.vol * (0.55 + r * 0.6), t, 0.06);
  },
  stop(now = false) {
    if (!eng || !ctx) return;
    const e = eng; eng = null;
    const t = ctx.currentTime, d = now ? 0.03 : 0.35;
    e.out.gain.cancelScheduledValues(t); e.out.gain.setValueAtTime(Math.max(0.0001, e.out.gain.value), t);
    e.out.gain.exponentialRampToValueAtTime(0.0001, t + d);
    e.nodes.forEach(n => { try { n.stop(t + d + 0.02); } catch {} });
  },
};

// ── 경적·사이렌 ───────────────────────────────────────────────
/** kind: car(빵빵) · big(뿌우-) · small(삑삑) · siren(삐뽀) */
export function horn(kind = 'car') {
  if (!ctx || !soundOn('sound.horn')) return;
  const t0 = ctx.currentTime;
  if (kind === 'siren') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    for (let i = 0; i < 4; i++) o.frequency.setValueAtTime(i % 2 ? 660 : 880, t0 + i * 0.28);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.03);
    g.gain.setValueAtTime(0.5, t0 + 1.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.15);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 1.2);
    return;
  }
  const P = { car: [[392, 494], 0.16, 2], big: [[196, 247], 0.5, 1], small: [[620, 740], 0.09, 2] }[kind] || [[392, 494], 0.16, 2];
  const [fs, dur, times] = P;
  for (let k = 0; k < times; k++) {
    const t = t0 + k * (dur + 0.07);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, t + 0.015);
    g.gain.setValueAtTime(0.55, t + dur - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(master);
    for (const f of fs) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + dur + 0.02); }
  }
}

// ── 차례대로 말하기 ────────────────────────────────────────
// speak()는 하던 말을 끊고 바로 말한다. sayAfter()는 하던 말이 끝날 때까지 기다렸다가 말한다.
// 그래서 어떤 경우에도 두 목소리가 겹치지 않는다.
function speaking() {
  return performance.now() < speechEndsAt || !!(window.speechSynthesis && window.speechSynthesis.speaking) || (ttsAudio && !ttsAudio.paused && !ttsAudio.ended);
}
function waitIdle() {
  return new Promise(res => {
    const f = () => (speaking() ? setTimeout(f, 120) : res());
    setTimeout(f, 80);
  });
}
let sayChain = Promise.resolve();
/** 지금 하는 말이 끝난 뒤에 이어서 말하기 (여러 번 불러도 순서대로) */
export function sayAfter(text, kind = 'guide') {
  if (!voiceOn(kind)) return sayChain;
  sayChain = sayChain.then(waitIdle).then(() => speak(text, kind)).then(waitIdle).catch(() => {});
  return sayChain;
}

/** 지금 하는 말(과 차례 기다리는 말)이 모두 끝나면 */
export function afterSpeech() { return sayChain.then(waitIdle); }

/** 말을 다 한 뒤에 fn 실행 (그사이 다른 말을 시작하면 실행하지 않음) */
export async function speakThen(text, fn, kind = 'guide') {
  await speak(text, kind);
  const tok = voiceToken;
  await new Promise(r => setTimeout(r, Math.max(0, speechEndsAt - performance.now()) + 60));
  if (tok === voiceToken) fn();
}
