import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const CALLSIGN = 'WBRK-TV // 04';
const BAR_STARTS = [0.06, 0.16, 0.26, 0.36, 0.56, 0.66, 0.76];
const BAR_SPAN = 0.065;

const bars = [...document.querySelectorAll('.bar')];
const barsByBand = Array.from({ length: 7 }, (_, i) =>
  bars.filter((el) => Number(el.dataset.band) === i)
);

const warmupBeam = document.getElementById('warmup-beam');
const warmupCore = document.getElementById('warmup-core');
const gratOuter = document.getElementById('grat-outer');
const gratInner = document.getElementById('grat-inner');
const gratTicks = document.getElementById('grat-ticks');
const cornerMarks = document.getElementById('corner-marks');
const axisH = document.getElementById('axis-h');
const axisH2 = document.getElementById('axis-h2');
const axisV = document.getElementById('axis-v');
const axisV2 = document.getElementById('axis-v2');

const slateCard = document.getElementById('slate-card');
const callsignText = document.getElementById('callsign-text');
const caret = document.getElementById('caret');
const signalState = document.getElementById('signal-state');
const signalLed = document.getElementById('signal-led');
const timecode = document.getElementById('timecode');
const bandsReadout = document.getElementById('bands-readout');
const ledSync = document.getElementById('led-sync');
const ledLock = document.getElementById('led-lock');

// Build 24 radial ticks around the main calibration circle
const tickEls = [];
for (let i = 0; i < 24; i++) {
  const angle = (i / 24) * Math.PI * 2 - Math.PI / 2;
  const isMajor = i % 3 === 0;
  const r1 = isMajor ? 210 : 219;
  const r2 = 228;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', (560 + Math.cos(angle) * r1).toFixed(1));
  line.setAttribute('y1', (280 + Math.sin(angle) * r1).toFixed(1));
  line.setAttribute('x2', (560 + Math.cos(angle) * r2).toFixed(1));
  line.setAttribute('y2', (280 + Math.sin(angle) * r2).toFixed(1));
  line.setAttribute('stroke', '#f4f1ea');
  line.setAttribute('stroke-width', isMajor ? '2.4' : '1.4');
  line.setAttribute('opacity', '0');
  gratTicks.appendChild(line);
  tickEls.push(line);
}

const outerLen = 2 * Math.PI * 228;
gratOuter.style.strokeDasharray = `${outerLen}`;
gratOuter.style.strokeDashoffset = `${outerLen}`;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function formatTC(p) {
  const totalFrames = Math.round(p * 25 * 28);
  const secs = Math.floor(totalFrames / 25);
  const frames = totalFrames % 25;
  return `TC 00:00:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

function render(rawP) {
  const p = clamp01(rawP);

  // 1. Warm-up cathode filament beam fades out as bars ignite
  const beamFade = 1 - clamp01((p - 0.04) / 0.16);
  const beamWidth = 34 + (1 - beamFade) * 66;
  warmupBeam.style.opacity = `${beamFade.toFixed(3)}`;
  warmupBeam.style.width = `${beamWidth.toFixed(1)}%`;
  warmupCore.style.opacity = `${beamFade.toFixed(3)}`;

  // 2. SMPTE bands snap on cleanly band by band (left 4 lit by p=0.5, right 3 dark)
  let litBands = 0;
  barsByBand.forEach((els, idx) => {
    const start = BAR_STARTS[idx];
    const t = clamp01((p - start) / BAR_SPAN);
    // Crisp stepped snap feel with phosphor strike
    const snap = t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(t, 0.55);
    if (snap > 0.5) litBands += 1;
    els.forEach((el) => {
      el.style.opacity = snap.toFixed(3);
    });
  });

  // 3. Graticule circle traces & axes expand
  const gratP = clamp01((p - 0.16) / 0.68);
  gratOuter.style.strokeDashoffset = `${(outerLen * (1 - gratP)).toFixed(2)}`;
  gratInner.style.opacity = clamp01((p - 0.3) / 0.45).toFixed(3);

  const hx = 490 * gratP;
  const vy = 258 * gratP;
  axisH.setAttribute('x2', (560 + hx).toFixed(1));
  axisH2.setAttribute('x2', (560 - hx).toFixed(1));
  axisV.setAttribute('y2', (280 + vy).toFixed(1));
  axisV2.setAttribute('y2', (280 - vy).toFixed(1));

  tickEls.forEach((tick, i) => {
    const frac = i / tickEls.length;
    tick.setAttribute('opacity', gratP > frac + 0.005 ? '1' : '0');
  });

  cornerMarks.setAttribute('opacity', clamp01((p - 0.66) / 0.2).toFixed(3));

  // 4. Standby slate card emerges and callsign types cleanly
  const cardP = clamp01((p - 0.22) / 0.16);
  slateCard.style.opacity = cardP.toFixed(3);
  slateCard.style.transform = `translate(-50%, -50%) scale(${(0.95 + 0.05 * cardP).toFixed(4)})`;

  const typeP = clamp01((p - 0.33) / 0.52);
  const charCount = Math.round(typeP * CALLSIGN.length);
  callsignText.textContent = CALLSIGN.slice(0, charCount);
  // Keep caret solid bright during typing, dim cleanly once holding steady
  caret.style.opacity = p >= 0.94 ? '0' : cardP > 0.4 ? '1' : '0';

  // 5. Signal chips & bezel LEDs
  timecode.textContent = formatTC(p);
  bandsReadout.textContent = `BANDS ${litBands} / 7`;

  if (p < 0.12) {
    signalState.textContent = 'STANDBY · WARMING';
    signalLed.style.background = '#ff9a3c';
    signalLed.style.boxShadow = '0 0 8px rgba(255, 154, 60, 0.7)';
    ledSync.style.background = '#3a404a';
    ledSync.style.boxShadow = 'none';
    ledLock.style.background = '#3a404a';
    ledLock.style.boxShadow = 'none';
  } else if (p < 0.88) {
    signalState.textContent = 'SYNCING · TEST BARS';
    signalLed.style.background = '#ffcf40';
    signalLed.style.boxShadow = '0 0 8px rgba(255, 207, 64, 0.7)';
    ledSync.style.background = '#ffcf40';
    ledSync.style.boxShadow = '0 0 7px rgba(255, 207, 64, 0.65)';
    ledLock.style.background = '#3a404a';
    ledLock.style.boxShadow = 'none';
  } else {
    signalState.textContent = 'SIGNAL LOCKED · ON AIR';
    signalLed.style.background = '#38e89e';
    signalLed.style.boxShadow = '0 0 9px rgba(56, 232, 158, 0.85)';
    ledSync.style.background = '#38e89e';
    ledSync.style.boxShadow = '0 0 7px rgba(56, 232, 158, 0.7)';
    ledLock.style.background = '#38e89e';
    ledLock.style.boxShadow = '0 0 7px rgba(56, 232, 158, 0.7)';
  }
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(1);
} else {
  render(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
