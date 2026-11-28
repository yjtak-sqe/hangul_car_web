// 배경음악 · 음성(TTS) · 효과음
import { JAMO_SAY } from './data.js';

// ── 배경음악 ────────────────────────────────────────────────
const BGM = {
  'ㄱ': ['music/기역송_1.mp3', 'music/기역송_2.mp3'],
  'ㄴ': ['music/니은송.mp3'],
  'ㄷ': ['music/디귿송.mp3'],
  'ㄹ': ['music/리을송.mp3'],
  'ㅁ': ['music/미음송.mp3'],
};
let bgmAudio = null;

export function playBgm(ch) {
  stopBgm();
  const tracks = BGM[ch];
  if (!tracks) return;
  const src = tracks[Math.floor(Math.random() * tracks.length)];
  bgmAudio = new Audio(src);
  bgmAudio.loop = true;
  bgmAudio.volume = 0.35;
  bgmAudio.play().catch(() => {});
}

export function stopBgm() {
  if (bgmAudio) { bgmAudio.pause(); bgmAudio = null; }
}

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
const VOICE_PREF = [/Google\s*한국/i, /SunHi|InJoon|Hyunsu|Online \(Natural\)/i, /Yuna/i, /Heami/i];
let koVoice = null;
function pickVoice() {
  if (!window.speechSynthesis) return null;
  const vs = window.speechSynthesis.getVoices().filter(v => /^ko/i.test(v.lang));
  for (const re of VOICE_PREF) { const v = vs.find(x => re.test(x.name)); if (v) return v; }
  return vs[0] || null;
}
if (window.speechSynthesis) {
  koVoice = pickVoice();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => { koVoice = pickVoice(); });
}

function browserSpeak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if (!koVoice) koVoice = pickVoice();
  if (koVoice) u.voice = koVoice;
  u.lang = 'ko-KR'; u.rate = 0.85; u.pitch = 1.15;
  window.speechSynthesis.speak(u);
}

export async function speak(rawText) {
  const text = JAMO_SAY[rawText] || rawText;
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
