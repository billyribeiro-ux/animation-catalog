import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CH_START = 24;
const CH_END = 37;
const NOISE_W = 320;
const NOISE_H = 180;
const SCRUB = 0.55;

const chOut = document.getElementById('chOut');
const chIn = document.getElementById('chIn');
const tearLayer = document.getElementById('tearLayer');
const canvas = document.getElementById('staticCanvas');
const ctx = canvas.getContext('2d', { alpha: true });
const syncBar = document.getElementById('syncBar');
const osdMid = document.getElementById('osdMid');
const osdCh = document.getElementById('osdCh');
const osdSub = document.getElementById('osdSub');

const dialTicks = document.getElementById('dialTicks');
const dialKnob = document.getElementById('dialKnob');
const chReadout = document.getElementById('chReadout');
const freqReadout = document.getElementById('freqReadout');
const sigVal = document.getElementById('sigVal');
const segBar = document.getElementById('segBar');
const afcVal = document.getElementById('afcVal');
const afcNeedle = document.getElementById('afcNeedle');
const lampRf = document.getElementById('lampRf');
const lampNoise = document.getElementById('lampNoise');
const lampSync = document.getElementById('lampSync');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// Offscreen static snow buffer (zero allocations per frame)
canvas.width = NOISE_W;
canvas.height = NOISE_H;
const imgData = ctx.createImageData(NOISE_W, NOISE_H);
const pixels = imgData.data;

// Deterministic 32-bit integer hash (uses Math.imul to avoid float precision overflow)
function hash(n) {
  let x = (n | 0) ^ 0x27d4eb2d;
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Build graduated ticks around rotary dial
const totalSteps = CH_END - CH_START;
const startAngle = -115;
const endAngle = 115;
const tickNodes = [];

for (let i = 0; i <= totalSteps; i++) {
  const aDeg = startAngle + (i / totalSteps) * (endAngle - startAngle);
  const aRad = ((aDeg - 90) * Math.PI) / 180;
  const isMajor = i % 3 === 0 || i === 0 || i === totalSteps;
  const r0 = 44;
  const r1 = isMajor ? 53 : 49;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', (60 + Math.cos(aRad) * r0).toFixed(1));
  line.setAttribute('y1', (60 + Math.sin(aRad) * r0).toFixed(1));
  line.setAttribute('x2', (60 + Math.cos(aRad) * r1).toFixed(1));
  line.setAttribute('y2', (60 + Math.sin(aRad) * r1).toFixed(1));
  line.setAttribute('stroke', isMajor ? 'rgba(244,241,234,0.85)' : 'rgba(244,241,234,0.35)');
  line.setAttribute('stroke-width', isMajor ? '2' : '1');
  line.setAttribute('stroke-linecap', 'round');
  dialTicks.appendChild(line);
  tickNodes.push(line);
}

// Build segmented signal-strength meter bars
const segNodes = [];
for (let i = 0; i < 16; i++) {
  const seg = document.createElement('div');
  seg.className = 'seg';
  segBar.appendChild(seg);
  segNodes.push(seg);
}

// Build horizontal tear bands of the incoming channel image
const tearBands = [];
const BAND_SPECS = [
  { top: 10, height: 11, shift: -38 },
  { top: 26, height: 7, shift: 44 },
  { top: 38, height: 14, shift: -26 },
  { top: 57, height: 8, shift: 52 },
  { top: 71, height: 12, shift: -42 },
  { top: 87, height: 8, shift: 34 },
];
for (const spec of BAND_SPECS) {
  const b = document.createElement('div');
  b.className = 'tear-band';
  b.style.top = `${spec.top}%`;
  b.style.height = `${spec.height}%`;
  b.style.backgroundPosition = `50% ${spec.top + spec.height * 0.5}%`;
  tearLayer.appendChild(b);
  tearBands.push({ el: b, ...spec });
}

// Draw crawling snow storm with horizontal tearing & subtle phosphor tint
function drawStatic(t, intensity) {
  if (intensity <= 0.01) {
    canvas.style.opacity = '0';
    return;
  }

  const seedBase = Math.floor(t * 240) * 1973;
  // Build distinct horizontal interference bands inside the snow
  for (let y = 0; y < NOISE_H; y++) {
    const bandHash = hash(seedBase + y * 13);
    const bandTear = bandHash > 0.88 ? 0.55 : bandHash < 0.14 ? -0.35 : 0;
    const rowAlphaBase = intensity * (0.64 + bandHash * 0.34);
    const rowOffset = y * NOISE_W * 4;

    for (let x = 0; x < NOISE_W; x++) {
      const idx = rowOffset + x * 4;
      const n = hash(seedBase + x * 7 + y * 313 + (bandTear !== 0 ? Math.floor(x / 18) : 0));
      let lum = n * 255;
      if (bandTear > 0) lum = Math.min(255, lum * 1.45 + 60);
      else if (bandTear < 0) lum *= 0.42;

      // Subtle cool-cyan CRT phosphor cast with punchy snow flecks
      pixels[idx] = lum * 0.94;
      pixels[idx + 1] = lum * 0.99;
      pixels[idx + 2] = Math.min(255, lum * 1.08 + (n > 0.88 ? 48 : 0));
      const alpha = n > 0.72 || bandTear > 0 ? 245 : n > 0.4 ? 175 : 95;
      pixels[idx + 3] = Math.round(alpha * Math.min(1, rowAlphaBase * 1.15));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  canvas.style.opacity = Math.min(0.92, intensity * 0.95).toFixed(3);
}

// Compute crisp rotary detent progression: steps pause briefly on each channel mark
function detentProgress(t) {
  const scaled = t * totalSteps;
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  // Hold steady around integer detents, click crisply between them
  const snapped = smoothstep(0.28, 0.72, frac);
  return Math.min(totalSteps, idx + snapped);
}

function render(rawT) {
  const t = clamp01(rawT);

  if (reducedMotion) {
    const showIn = t >= 0.5;
    chOut.style.opacity = showIn ? '0' : '1';
    chIn.style.opacity = showIn ? '1' : '0';
    canvas.style.opacity = '0';
    tearLayer.style.opacity = '0';
    syncBar.style.opacity = '0';
    osdMid.style.opacity = '0';
    const ch = showIn ? CH_END : CH_START;
    dialKnob.setAttribute('transform', `rotate(${showIn ? endAngle : startAngle} 60 60)`);
    chReadout.textContent = `CH ${ch}`;
    freqReadout.textContent = `${(387.25 + ch * 6).toFixed(2)} MHz`;
    return;
  }

  // Bell-shaped static storm intensity peaking cleanly in the middle (t = 0.2..0.8)
  const stormRise = smoothstep(0.06, 0.28, t);
  const stormCollapse = 1 - smoothstep(0.68, 0.92, t);
  const storm = stormRise * stormCollapse;

  // Channel detent position (rotates click-by-click from CH 24 -> CH 37)
  const det = detentProgress(t);
  const dialAngle = startAngle + (det / totalSteps) * (endAngle - startAngle);
  dialKnob.setAttribute('transform', `rotate(${dialAngle.toFixed(1)} 60 60)`);

  const curCh = Math.min(CH_END, CH_START + Math.round(det));
  const freq = (387.25 + (CH_START + det) * 6).toFixed(2);
  chReadout.textContent = `CH ${curCh}`;
  freqReadout.textContent = `${freq} MHz`;

  tickNodes.forEach((line, i) => {
    if (i <= Math.round(det)) {
      line.setAttribute('stroke', i === Math.round(det) ? '#f59e0b' : 'rgba(245,158,11,0.58)');
    } else {
      const isMajor = i % 3 === 0 || i === 0 || i === totalSteps;
      line.setAttribute('stroke', isMajor ? 'rgba(244,241,234,0.85)' : 'rgba(244,241,234,0.35)');
    }
  });

  // Underlying channel cross-resolve with vertical roll offset during storm peak
  const rollAmp = storm * 26;
  const rollY = Math.sin(t * Math.PI * 10) * rollAmp;
  const hJitter = Math.sin(t * 95) * storm * 18;
  const inMix = smoothstep(0.54, 0.78, t);

  chOut.style.opacity = (1 - smoothstep(0.32, 0.48, t)).toFixed(3);
  chOut.style.transform = `translate3d(${(-hJitter * 0.65).toFixed(1)}px, ${(rollY * 0.85).toFixed(1)}px, 0)`;

  chIn.style.opacity = inMix.toFixed(3);
  chIn.style.transform = `translate3d(${(hJitter * (1 - smoothstep(0.65, 0.9, t))).toFixed(1)}px, ${(-rollY * (1 - smoothstep(0.65, 0.9, t))).toFixed(1)}px, 0)`;

  // Chromatic tearing slices of incoming artwork cut sharply through mid static
  tearLayer.style.opacity = (storm * 0.92).toFixed(3);
  tearBands.forEach((b, idx) => {
    const wave = Math.sin(t * 36 + idx * 1.9);
    const dx = (b.shift * storm * (0.6 + 0.6 * wave));
    b.el.style.transform = `translateX(${dx.toFixed(1)}px)`;
    b.el.style.opacity = (0.35 + 0.65 * Math.abs(wave) * storm).toFixed(3);
  });

  // Rolling horizontal blanking / hum bar sweeping across the screen
  syncBar.style.opacity = (storm * 0.9).toFixed(3);
  const barTopPct = ((t * 280) % 120) - 10;
  syncBar.style.top = `${barTopPct.toFixed(1)}%`;

  // Static snow canvas
  drawStatic(t, storm);

  // Mid-frame OSD readout showing active detent hunt
  const osdAlpha = smoothstep(0.18, 0.34, t) * (1 - smoothstep(0.7, 0.84, t));
  osdMid.style.opacity = osdAlpha.toFixed(3);
  osdCh.textContent = `UHF ${curCh}`;
  osdSub.textContent = t < 0.56 ? 'NO SYNC · SEARCHING BAND' : 'AFC ACQUIRING · RESOLVING';

  // Signal strength meter dips deep into red/amber during static storm
  const sigPct = Math.round(94 - storm * 72 + (t > 0.85 ? 4 : 0));
  sigVal.textContent = `${sigPct}%`;
  const activeSegs = Math.max(2, Math.round((sigPct / 100) * 16));
  segNodes.forEach((seg, i) => {
    if (i < activeSegs) {
      if (sigPct < 45) seg.style.backgroundColor = i < 6 ? '#ef4444' : '#f59e0b';
      else seg.style.backgroundColor = i < 11 ? '#22c55e' : '#f59e0b';
    } else {
      seg.style.backgroundColor = '#23262e';
    }
  });

  // AFC fine-tune needle kicks off center in static, locks dead-center at both ends
  const afcOffset = Math.sin(t * 42) * storm * 42;
  afcNeedle.style.left = `${(50 + afcOffset).toFixed(1)}%`;
  afcNeedle.style.background = storm > 0.25 ? '#ef4444' : '#22c55e';
  const afcKhz = (afcOffset * 1.8).toFixed(1);
  afcVal.textContent = `${Number(afcKhz) > 0 ? '+' : ''}${afcKhz} kHz`;

  // Indicator lamps
  lampRf.className = storm > 0.25 ? 'lamp' : 'lamp is-amber';
  lampNoise.className = storm > 0.16 ? 'lamp is-red' : 'lamp';
  lampSync.className = storm > 0.22 ? 'lamp' : 'lamp is-green';
}

render(0);

const proxy = { t: 0 };
gsap.to(proxy, {
  t: 1,
  ease: 'none',
  onUpdate: () => render(proxy.t),
  scrollTrigger: {
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : SCRUB,
    invalidateOnRefresh: true,
  },
});
