/**
 * Scramble radio tuner. Clicking the dial sweeps the needle across the band while the
 * frequency readout cycles glyphs like a tuning display and the waveform dissolves into
 * static between carriers. Digits lock left to right with a hot flash, and the station name
 * settles crisp when the tuner locks. Enter does the same for keyboard users.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TUNE_TIME = 2.1; // seconds of needle sweep per tune
const SETTLE_START = 0.9; // seconds before the first digit locks
const SETTLE_STEP = 0.3; // seconds between successive digit locks
const GLYPHS = '0123456789░▒▓▚▞';
const STATIONS = [
  { f: 88.3, name: 'NIGHTWAVE', tag: 'late-night jazz from the harbour' },
  { f: 94.6, name: 'CURVE FM', tag: 'new wave · post-punk · no ads' },
  { f: 101.3, name: 'GOLDEN HOUR', tag: 'soul classics until sunrise' },
  { f: 106.8, name: 'MERIDIAN', tag: 'news · shipping · weather' },
];
// ---------------------------------------------------------------------------------------------

const tuner = document.querySelector('[data-tuner]');
const digitsEl = document.querySelector('[data-readout]');
const nameEl = document.querySelector('[data-name]');
const tagEl = document.querySelector('[data-tag]');
const stereoEl = document.querySelector('[data-stereo]');
const waveEl = document.querySelector('[data-wave]');
const bandEl = document.querySelector('[data-band]');
const needleEl = document.querySelector('[data-needle]');
const presetsEl = document.querySelector('[data-presets]');
const wctx = waveEl.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const freqLeft = (f) => ((f - 87.5) / 20.5) * 100;

for (let f = 88; f <= 108; f++) {
  const tick = document.createElement('i');
  tick.className = 'tick' + (f % 4 === 0 ? ' major' : '');
  tick.style.left = `${freqLeft(f)}%`;
  bandEl.appendChild(tick);
  if (f % 4 === 0) {
    const label = document.createElement('span');
    label.className = 'tick-label';
    label.textContent = f;
    label.style.left = `${freqLeft(f)}%`;
    bandEl.appendChild(label);
  }
}
for (const st of STATIONS) {
  const mark = document.createElement('i');
  mark.className = 'mark';
  mark.style.left = `${freqLeft(st.f)}%`;
  bandEl.appendChild(mark);
}

let active = 0;
let tuning = false;
let tuneStart = 0;
let signal = 1;
let now = 0;
let lastNow = 0;
const proxy = { f: STATIONS[0].f };
const cells = [];

STATIONS[0].f.toFixed(1).split('').forEach((ch) => {
  const el = document.createElement('span');
  el.className = 'cell' + (ch === '.' ? ' dot' : '');
  el.textContent = ch;
  digitsEl.appendChild(el);
  if (ch !== '.') cells.push({ el, ch });
});

const presets = STATIONS.map((st, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'preset';
  b.textContent = st.f.toFixed(1);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    startTune(i);
  });
  presetsEl.appendChild(b);
  return b;
});

function placeNeedle() {
  needleEl.style.left = `${freqLeft(proxy.f)}%`;
}

function lockIn() {
  tuning = false;
  const st = STATIONS[active];
  nameEl.textContent = st.name;
  gsap.fromTo(nameEl, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' });
  tagEl.textContent = st.tag;
  gsap.fromTo(tagEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, delay: 0.12 });
  gsap.to(stereoEl, { autoAlpha: 1, duration: 0.35 });
  gsap.fromTo(
    tuner,
    { boxShadow: '0 0 0 1px rgba(255, 177, 78, 0.55), 0 40px 90px -50px rgba(0, 0, 0, 0.9)' },
    {
      boxShadow: '0 0 0 1px rgba(255, 177, 78, 0), 0 40px 90px -50px rgba(0, 0, 0, 0.9)',
      duration: 0.9,
      clearProps: 'boxShadow',
    }
  );
}

function startTune(target) {
  if (tuning) return;
  const next = target === undefined ? (active + 1) % STATIONS.length : target;
  if (next === active) return;
  tuning = true;
  tuneStart = now;
  const prevF = STATIONS[active].f;
  active = next;
  const st = STATIONS[active];
  cells.forEach((c) => c.el.classList.remove('set'));
  gsap.to([nameEl, stereoEl], { autoAlpha: 0, duration: 0.18 });
  gsap.to(tagEl, {
    autoAlpha: 0,
    duration: 0.15,
    onComplete: () => {
      tagEl.textContent = 'sweeping the band — static between carriers';
      gsap.to(tagEl, { autoAlpha: 1, duration: 0.25 });
    },
  });
  presets.forEach((p, i) => p.classList.toggle('active', i === active));
  proxy.f = prevF;
  gsap.to(proxy, { f: st.f, duration: TUNE_TIME, ease: 'power2.inOut', onUpdate: placeNeedle });
}

let waveW = 0;
function layoutWave() {
  waveW = Math.max(1, waveEl.clientWidth);
  waveEl.width = Math.round(waveW * DPR);
  waveEl.height = Math.round(64 * DPR);
  wctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawWave(time) {
  const w = waveW;
  const h = 64;
  wctx.clearRect(0, 0, w, h);
  wctx.fillStyle = 'rgba(255, 214, 140, 0.08)';
  wctx.fillRect(0, h / 2 - 0.5, w, 1);
  if (signal < 0.985) {
    wctx.fillStyle = `rgba(190, 170, 130, ${0.55 * (1 - signal)})`;
    for (let x = 0; x < w; x += 4) wctx.fillRect(x, Math.random() * h, 2, 1.6);
  }
  if (signal > 0.02) {
    wctx.strokeStyle = `rgba(89, 201, 138, ${0.85 * signal})`;
    wctx.lineWidth = 1.6;
    wctx.beginPath();
    for (let x = 0; x <= w; x += 3) {
      const y =
        h / 2 +
        (Math.sin(x * 0.055 + time * 2.4 + active * 5.1) * 11 + Math.sin(x * 0.021 - time * 1.15 + active) * 6) *
          signal;
      if (x === 0) wctx.moveTo(x, y);
      else wctx.lineTo(x, y);
    }
    wctx.stroke();
  }
}

const LOCK_AT = SETTLE_START + (cells.length - 1) * SETTLE_STEP;

gsap.ticker.add((time) => {
  now = time;
  const dt = Math.min(0.05, Math.max(0.001, time - lastNow));
  lastNow = time;
  if (tuning) {
    const t = time - tuneStart;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (c.el.classList.contains('set')) continue;
      if (t >= SETTLE_START + i * SETTLE_STEP) {
        c.el.textContent = c.ch;
        c.el.classList.add('set');
        gsap.fromTo(c.el, { color: '#ffdca3' }, { color: '#f6e7c8', duration: 0.6, ease: 'power2.out', clearProps: 'color' });
      } else {
        const flip = Math.floor(time * 18);
        if (flip !== c.flip) {
          c.flip = flip;
          c.el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
    }
    if (t >= LOCK_AT + 0.06) lockIn();
    signal += (0 - signal) * Math.min(1, dt * 6);
  } else {
    signal += (1 - signal) * Math.min(1, dt * 2.4);
  }
  drawWave(time);
});

buildInit();
function buildInit() {
  cells.forEach((c) => {
    c.el.classList.add('set');
    c.el.textContent = c.ch;
  });
  nameEl.textContent = STATIONS[0].name;
  tagEl.textContent = STATIONS[0].tag;
  presets[0].classList.add('active');
  gsap.set(stereoEl, { autoAlpha: 1 });
  placeNeedle();
  new ResizeObserver(layoutWave).observe(waveEl);
  layoutWave();
}

tuner.addEventListener('click', () => startTune());
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') startTune();
});
