// 게임 안에서 바로 만드는 배경음악 (파일 없음)
// 글자마다 씨앗(seed)이 달라서 조성·코드 진행·멜로디가 조금씩 다른 신나는 동요풍 루프가 나온다.

const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);       // MIDI 번호 → Hz

function seeded(str) {
  let h = 2166136261;
  for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

const PROGS = [
  [0, 7, 9, 5],     // I  V  vi IV
  [0, 5, 7, 5],     // I  IV V  IV
  [9, 5, 0, 7],     // vi IV I  V
  [0, 9, 5, 7],     // I  vi IV V
];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const PENTA = [0, 2, 4, 7, 9];

export class Tune {
  constructor(ctx, out, seedText) {
    this.ctx = ctx;
    this.out = out;
    const R = seeded(seedText || 'car');
    this.bpm = 108 + Math.floor(R() * 18);
    this.key = 60 + [0, 2, 5, 7, -3][Math.floor(R() * 5)];     // C D F G A
    this.prog = PROGS[Math.floor(R() * PROGS.length)];
    this.lead = ['square', 'triangle'][Math.floor(R() * 2)];
    this.melody = this._compose(R);
    this.step = 0;
    this.next = 0;
    this.timer = null;
    this.noise = this._noiseBuffer();
  }

  _chordTones(root) {
    // 코드 근음(장음계 위) 기준 3화음
    const deg = MAJOR.indexOf(root % 12);
    const tones = [0, 2, 4].map(k => {
      const d = deg + k;
      return MAJOR[d % 7] + 12 * Math.floor(d / 7);
    });
    return tones;
  }

  _compose(R) {
    // 8마디 × 8분음표 8칸. A A' B A'' 구조로 귀에 남게
    const bars = [];
    const motif = [];
    for (let i = 0; i < 8; i++) motif.push(R() < (i % 2 === 0 ? 0.85 : 0.45));
    const pick = (root, strong) => {
      if (strong) { const t = this._chordTones(root); return t[Math.floor(R() * t.length)]; }
      return PENTA[Math.floor(R() * PENTA.length)];
    };
    for (let b = 0; b < 8; b++) {
      const root = this.prog[b % 4];
      const notes = [];
      for (let i = 0; i < 8; i++) {
        let on = motif[i];
        if (b % 4 === 2) on = R() < (i % 2 === 0 ? 0.8 : 0.5);              // B 부분은 리듬 변화
        if (b % 4 === 3 && i >= 4) on = i === 4;                             // 마디 끝은 길게
        notes.push(on ? { n: pick(root, i % 4 === 0 || R() < 0.55), len: b % 4 === 3 && i === 4 ? 4 : 1 } : null);
      }
      if (b === 7) notes.forEach((x, i) => { if (i === 4) notes[i] = { n: 12, len: 4 }; });   // 으뜸음으로 마무리
      bars.push(notes);
    }
    return bars;
  }

  _noiseBuffer() {
    const len = this.ctx.sampleRate * 0.3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _tone(freq, t, dur, { type = 'triangle', vol = 0.3, attack = 0.01, cutoff = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = cutoff;
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(this.out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _drum(kind, t) {
    const c = this.ctx;
    if (kind === 'kick') {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.2);
      return;
    }
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    const g = c.createGain();
    if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); }
    else { f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); }
    s.connect(f); f.connect(g); g.connect(this.out);
    s.start(t); s.stop(t + 0.2);
  }

  _schedule(t) {
    const st = this.step % 64;
    const bar = Math.floor(st / 8), i = st % 8;
    const eighth = 60 / this.bpm / 2;
    const root = this.key + this.prog[bar % 4];
    const tones = this._chordTones(this.prog[bar % 4]).map(x => this.key + x);
    // 베이스: 1·3박 근음, 5번째 칸에 옥타브
    if (i === 0 || i === 4) this._tone(NOTE(root - 24 + (i === 4 && bar % 2 ? 12 : 0)), t, eighth * 1.8, { type: 'triangle', vol: 0.32 });
    // 반주: 코드 아르페지오 (통통 튀는 소리)
    const arp = tones[[0, 1, 2, 1][i % 4]];
    this._tone(NOTE(arp), t, eighth * 0.9, { type: 'triangle', vol: 0.07, attack: 0.005 });
    // 멜로디
    const m = this.melody[bar][i];
    if (m) this._tone(NOTE(this.key + 12 + m.n), t, eighth * (m.len * 0.95 + 0.3), { type: this.lead, vol: this.lead === 'square' ? 0.07 : 0.16, cutoff: 2600 });
    // 드럼
    if (i === 0 || i === 4) this._drum('kick', t);
    if (i === 2 || i === 6) this._drum('snare', t);
    this._drum('hat', t);
  }

  start() {
    this.next = this.ctx.currentTime + 0.1;
    const eighth = 60 / this.bpm / 2;
    this.timer = setInterval(() => {
      while (this.next < this.ctx.currentTime + 0.15) {
        this._schedule(this.next);
        this.next += eighth;
        this.step++;
      }
    }, 30);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
}
