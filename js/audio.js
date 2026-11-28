// 배경음악 · 음성(TTS) · 효과음
import { JAMO_SAY } from './data.js';
import { Tune } from './music.js';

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
let musicOn = (() => { try { return localStorage.getItem('hangulCar.music') !== '0'; } catch { return true; } })();
let lastCh = null;

export function isMusicOn() { return musicOn; }
export function setMusic(on) {
  musicOn = on;
  try { localStorage.setItem('hangulCar.music', on ? '1' : '0'); } catch { /* 무시 */ }
  if (on) { if (lastCh) playBgm(lastCh); } else stopBgm(true);
}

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
  if (!musicOn) return;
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
  else { if (bgmAudio && musicOn) bgmAudio.play().catch(() => {}); if (ctx && ctx.state === 'suspended') ctx.resume(); }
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
  window.speechSynthesis.cancel();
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
let voiceIndex = null;
// 음성 파일을 다시 만들면 이름이 같아도 새로 받도록 앱 버전을 붙인다
const VQ = '?v=' + (document.querySelector('meta[name=app-version]')?.content || '0');
const voiceReady = fetch('voice/index.json' + VQ).then(r => r.ok ? r.json() : null).then(j => { voiceIndex = j; }).catch(() => {});
let voiceToken = 0;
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
async function speakFile(text, lang) {
  await voiceReady;
  const paths = pathsFor(text, lang);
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
    return true;
  }
  if (!voiceGain) { voiceGain = ctx.createGain(); voiceGain.gain.value = 1; voiceGain.connect(ctx.destination); }
  let t = ctx.currentTime + 0.02;
  for (const b of bufs) {
    const src = ctx.createBufferSource();
    src.buffer = b; src.connect(voiceGain); src.start(t);
    voiceNodes.push(src);
    t += b.duration + (bufs.length > 1 ? 0.04 : 0);
  }
  return true;
}
let voiceGain = null;

export async function speak(rawText) {
  const raw = String(rawText).trim();
  // 'SUV' 처럼 영어 글자로 된 한국어 이름은 한국어 음성 파일을 먼저 쓴다
  await voiceReady;
  if (voiceIndex?.ko?.[raw] && raw.length > 1 && await speakFile(raw, 'ko')) return;
  if (/^[A-Za-z]+$/.test(raw)) {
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
    if (ttsAudio) ttsAudio.pause();
    ttsAudio = new Audio(url);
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
