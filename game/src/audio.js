// Synthesized WebAudio sound effects — no audio files, everything is oscillators.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo, delay) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol || 0.12, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq, delay) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 1200;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol || 0.1, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.08, 'triangle', 0.08, 880); },
  move() { noise(0.16, 0.05, 700); tone(220, 0.14, 'triangle', 0.05, 330); },
  cancel() { tone(440, 0.1, 'triangle', 0.07, 300); },
  sword() { noise(0.14, 0.16, 3200); tone(1400, 0.12, 'sawtooth', 0.05, 500); },
  bow() { noise(0.1, 0.1, 2400); tone(900, 0.16, 'sine', 0.07, 1400, 0.03); },
  magic() { tone(520, 0.3, 'sine', 0.1, 1560); tone(780, 0.3, 'triangle', 0.07, 2100, 0.05); noise(0.25, 0.05, 1800, 0.04); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.09, null, i * 0.09)); },
  hit() { noise(0.12, 0.18, 500); tone(160, 0.16, 'square', 0.08, 80); },
  miss() { noise(0.12, 0.06, 2600); },
  crit() { noise(0.2, 0.22, 900); tone(110, 0.3, 'sawtooth', 0.14, 55); tone(1560, 0.18, 'triangle', 0.1, 2340, 0.02); },
  death() { tone(320, 0.5, 'triangle', 0.12, 60); noise(0.4, 0.08, 400, 0.05); },
  levelUp() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, null, i * 0.1)); },
  turn() { tone(392, 0.18, 'triangle', 0.09); tone(587, 0.24, 'triangle', 0.09, null, 0.12); },
  enemyTurn() { tone(233, 0.22, 'triangle', 0.1); tone(175, 0.3, 'triangle', 0.1, null, 0.14); },
  victory() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.15)); },
  defeat() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.22)); },
};
