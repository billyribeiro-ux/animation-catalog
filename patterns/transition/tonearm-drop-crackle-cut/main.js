import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const ARM_REST_DEG = -4;
const ARM_DROP_DEG = 20;
const ARM_LOCK_DEG = 30;
const DUST_COUNT = 74;
const SCRUB = 0.6;

const bgIn = document.getElementById('bgIn');
const copyOut = document.getElementById('copyOut');
const copyIn = document.getElementById('copyIn');
const topWordmark = document.getElementById('topWordmark');
const statusPill = document.getElementById('statusPill');
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const timeReadout = document.getElementById('timeReadout');
const rpmChip = document.getElementById('rpmChip');
const noiseMeter = document.getElementById('noiseMeter');

const platterSpin = document.getElementById('platterSpin');
const strobeDots = document.getElementById('strobeDots');
const grooveRings = document.getElementById('grooveRings');
const labelA = document.getElementById('labelA');
const labelB = document.getElementById('labelB');
const tonearm = document.getElementById('tonearm');
const armShadow = document.getElementById('armShadow');
const cueLed = document.getElementById('cueLed');
const touchRipple = document.getElementById('touchRipple');
const flareHalo = document.getElementById('flareHalo');
const ripple1 = document.getElementById('ripple1');
const ripple2 = document.getElementById('ripple2');

const crackleHaze = document.getElementById('crackleHaze');
const canvas = document.getElementById('crackleCanvas');
const ctx = canvas.getContext('2d');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (x) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

// Populate machined strobe dots along platter edge
for (let i = 0; i < 64; i++) {
  const a = (i / 64) * Math.PI * 2;
  const x = 275 + Math.cos(a) * 252;
  const y = 325 + Math.sin(a) * 252;
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('cx', x.toFixed(1));
  dot.setAttribute('cy', y.toFixed(1));
  dot.setAttribute('r', i % 4 === 0 ? '2.1' : '1.4');
  dot.setAttribute('fill', i % 4 === 0 ? '#f0ede6' : '#3d3a35');
  strobeDots.appendChild(dot);
}

// Populate fine vinyl microgrooves (spaced bands evoke pressed track divisions)
for (let r = 98; r <= 236; r += 6) {
  const isTrackGap = r === 134 || r === 176 || r === 212;
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  ring.setAttribute('cx', '275');
  ring.setAttribute('cy', '325');
  ring.setAttribute('r', String(r));
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', isTrackGap ? 'rgba(255,244,228,0.16)' : 'rgba(255,255,255,0.055)');
  ring.setAttribute('stroke-width', isTrackGap ? '1.3' : '0.8');
  grooveRings.appendChild(ring);
}

// Surface noise VU bars
const vuBars = [];
for (let i = 0; i < 12; i++) {
  const b = document.createElement('span');
  b.className = 'vu-bar';
  noiseMeter.appendChild(b);
  vuBars.push(b);
}

// Seed deterministic dust motes and crackle arcs so frames render cleanly under software WebGL
function seededRand(i) {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

const motes = [];
for (let i = 0; i < DUST_COUNT; i++) {
  motes.push({
    x: seededRand(i * 3 + 1),
    y: seededRand(i * 3 + 2),
    r: 0.9 + seededRand(i * 5 + 3) * 2.5,
    speedX: (seededRand(i * 7 + 4) - 0.5) * 0.14,
    speedY: -0.04 - seededRand(i * 7 + 5) * 0.12,
    alpha: 0.28 + seededRand(i * 9 + 6) * 0.58,
    warm: seededRand(i * 11 + 7) > 0.45,
  });
}

const scratches = [];
for (let i = 0; i < 22; i++) {
  scratches.push({
    x: seededRand(i * 13 + 9) * 0.96,
    y: seededRand(i * 13 + 10) * 0.96,
    len: 18 + seededRand(i * 13 + 11) * 90,
    angle: (seededRand(i * 13 + 12) - 0.5) * 0.32,
    alpha: 0.22 + seededRand(i * 13 + 13) * 0.48,
  });
}

let cw = 1280;
let ch = 720;
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();

// Compute rotated stylus coordinates for flare & ripples
function getStylusTip(deg) {
  const rad = (deg * Math.PI) / 180;
  // Tip in local tonearm coords relative to pivot (562, 138)
  const lx = -16;
  const ly = 332;
  const rx = lx * Math.cos(rad) - ly * Math.sin(rad);
  const ry = lx * Math.sin(rad) + ly * Math.cos(rad);
  return { x: 562 + rx, y: 138 + ry };
}

function drawCrackleAndDust(t, crackleAmt) {
  ctx.clearRect(0, 0, cw, ch);

  // Subtle ambient dust motes present gently at start, bright & abundant during drop haze
  const moteVis = 0.22 + crackleAmt * 0.78;
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const px = ((m.x + t * m.speedX + 1) % 1) * cw;
    const py = ((m.y + t * m.speedY + 1) % 1) * ch;
    ctx.beginPath();
    ctx.arc(px, py, m.r * (0.9 + crackleAmt * 0.6), 0, Math.PI * 2);
    ctx.fillStyle = m.warm
      ? `rgba(255, 214, 158, ${(m.alpha * moteVis).toFixed(3)})`
      : `rgba(244, 240, 232, ${(m.alpha * moteVis * 0.75).toFixed(3)})`;
    ctx.fill();
  }

  if (crackleAmt <= 0.02) return;

  // Fine horizontal surface-noise scratches & needle-drop ticks
  ctx.save();
  for (let i = 0; i < scratches.length; i++) {
    const s = scratches[i];
    const shift = Math.sin(t * 28 + i * 2.3) * 26;
    const sx = ((s.x * cw + shift + cw) % cw);
    const sy = ((s.y * ch + Math.cos(t * 20 + i) * 14 + ch) % ch);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(s.angle);
    ctx.strokeStyle = i % 3 === 0
      ? `rgba(217, 107, 52, ${(s.alpha * crackleAmt * 0.75).toFixed(3)})`
      : `rgba(248, 239, 224, ${(s.alpha * crackleAmt * 0.72).toFixed(3)})`;
    ctx.lineWidth = i % 5 === 0 ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(s.len * (0.7 + crackleAmt * 0.5), 0);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp dust-pop starburst ticks radiating around the right-side vinyl surface
  const burstCx = cw * 0.73;
  const burstCy = ch * 0.52;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + t * 5.2;
    const r0 = 70 + (i % 4) * 44;
    const r1 = r0 + 18 + (i % 3) * 14;
    ctx.strokeStyle = `rgba(255, 226, 178, ${(0.55 * crackleAmt).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(burstCx + Math.cos(a) * r0, burstCy + Math.sin(a) * r0);
    ctx.lineTo(burstCx + Math.cos(a) * r1, burstCy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

function mixColor(a, b, t) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}

let lastT = 0;

function render(rawT) {
  const t = clamp01(rawT);
  lastT = t;

  if (reducedMotion) {
    const showIn = t >= 0.5;
    bgIn.style.opacity = showIn ? '1' : '0';
    copyOut.style.opacity = showIn ? '0' : '1';
    copyIn.style.opacity = showIn ? '1' : '0';
    labelB.setAttribute('opacity', showIn ? '1' : '0');
    const deg = showIn ? ARM_LOCK_DEG : ARM_REST_DEG;
    tonearm.setAttribute('transform', `translate(562 138) rotate(${deg})`);
    armShadow.setAttribute('transform', `translate(566 144) rotate(${deg})`);
    crackleHaze.style.opacity = '0';
    touchRipple.setAttribute('opacity', '0');
    ctx.clearRect(0, 0, cw, ch);
    return;
  }

  // Tonearm motion: swings from rest (4°) -> lead-in drop (19°) at t=0.5 -> inner groove lock (29°) at t=1
  let armDeg;
  if (t <= 0.5) {
    armDeg = ARM_REST_DEG + (ARM_DROP_DEG - ARM_REST_DEG) * easeInOutCubic(t / 0.5);
  } else {
    armDeg = ARM_DROP_DEG + (ARM_LOCK_DEG - ARM_DROP_DEG) * easeInOutCubic((t - 0.5) / 0.5);
  }

  // Height shadow closes tightly as needle drops onto wax around t = 0.48..0.68
  const dropDepth = smoothstep(0.28, 0.62, t);
  const shX = 16 - dropDepth * 12;
  const shY = 20 - dropDepth * 15;
  const shAlpha = 0.28 + dropDepth * 0.28;

  tonearm.setAttribute('transform', `translate(562 138) rotate(${armDeg.toFixed(2)})`);
  armShadow.setAttribute('transform', `translate(${(562 + shX).toFixed(1)} ${(138 + shY).toFixed(1)}) rotate(${armDeg.toFixed(2)})`);
  armShadow.setAttribute('opacity', shAlpha.toFixed(2));

  // Platter accelerates smoothly as arm approaches lead-in groove, rotating 260° across full scroll
  const spinDeg = Math.pow(t, 1.15) * 260;
  platterSpin.setAttribute('transform', `rotate(${spinDeg.toFixed(1)} 275 325)`);

  // Cross-fade paper label artwork beneath spindle during crackle window
  const labelMix = smoothstep(0.42, 0.72, t);
  labelB.setAttribute('opacity', labelMix.toFixed(3));
  labelA.setAttribute('opacity', (1 - labelMix).toFixed(3));

  // Peak crackle & surface-noise haze cleanly centered around t = 0.5 (touchdown)
  const crackleRise = smoothstep(0.16, 0.44, t);
  const crackleClear = 1 - smoothstep(0.58, 0.86, t);
  const crackle = crackleRise * crackleClear;

  crackleHaze.style.opacity = (crackle * 0.96).toFixed(3);
  drawCrackleAndDust(t, crackle);

  // Stylus flare & concentric groove ripples bloom right at touchdown
  const tip = getStylusTip(armDeg);
  touchRipple.setAttribute('opacity', (crackle * 0.95).toFixed(3));
  flareHalo.setAttribute('cx', tip.x.toFixed(1));
  flareHalo.setAttribute('cy', tip.y.toFixed(1));
  ripple1.setAttribute('cx', tip.x.toFixed(1));
  ripple1.setAttribute('cy', tip.y.toFixed(1));
  ripple2.setAttribute('cx', tip.x.toFixed(1));
  ripple2.setAttribute('cy', tip.y.toFixed(1));
  ripple1.setAttribute('r', (12 + crackle * 26).toFixed(1));
  ripple2.setAttribute('r', (22 + crackle * 52).toFixed(1));

  // Cueing LED color: dim parked -> glowing amber during drop -> calm green when groove locked
  if (t > 0.78) cueLed.setAttribute('fill', '#2c7a52');
  else if (t > 0.14) cueLed.setAttribute('fill', '#d96b34');
  else cueLed.setAttribute('fill', '#5e4b3c');

  // Background paper transition & copy swap
  const paperMix = smoothstep(0.36, 0.76, t);
  bgIn.style.opacity = paperMix.toFixed(3);

  // Strictly separate outgoing fade and incoming reveal so mid-drop never shows overlapping ghost text
  const outAlpha = 1 - smoothstep(0.18, 0.38, t);
  const outY = -smoothstep(0.12, 0.40, t) * 28;
  copyOut.style.opacity = outAlpha.toFixed(3);
  copyOut.style.transform = `translateY(${outY.toFixed(1)}px)`;

  const inAlpha = smoothstep(0.60, 0.82, t);
  const inY = (1 - smoothstep(0.58, 0.84, t)) * 28;
  copyIn.style.opacity = inAlpha.toFixed(3);
  copyIn.style.transform = `translateY(${inY.toFixed(1)}px)`;

  // Adaptive chrome ink for dark -> cream linen ground
  const inkLight = [244, 238, 228];
  const inkDark = [23, 20, 17];
  const mainInk = mixColor(inkLight, inkDark, paperMix);
  const mutedInk = mixColor([194, 184, 172], [96, 86, 76], paperMix);

  topWordmark.style.color = mainInk;
  timeReadout.style.color = mutedInk;
  statusPill.style.background = paperMix > 0.5 ? 'rgba(241, 234, 223, 0.9)' : 'rgba(20, 18, 16, 0.84)';
  statusPill.style.color = mainInk;
  statusPill.style.borderColor = paperMix > 0.5 ? 'rgba(23,20,17,0.2)' : 'rgba(217,107,52,0.42)';
  statusDot.style.background = t > 0.78 ? '#2c7a52' : '#d96b34';

  const seconds = Math.round(t * 28);
  timeReadout.textContent = `00:${String(seconds).padStart(2, '0')}`;

  if (t < 0.14) {
    statusText.textContent = 'Arm Rest';
    rpmChip.textContent = '33⅓ RPM · SIDE A';
  } else if (t < 0.78) {
    statusText.textContent = 'Cue Drop · Crackle';
    rpmChip.textContent = 'DROP · SURFACE HAZE';
  } else {
    statusText.textContent = 'Groove Locked';
    rpmChip.textContent = '33⅓ RPM · SIDE B';
  }

  // VU surface noise bars peak brightly during stylus drop & settle calm
  vuBars.forEach((b, i) => {
    const wave = 0.45 + 0.55 * Math.abs(Math.sin(t * 22 + i * 0.9));
    const h = 4 + crackle * 16 * wave + (t > 0.78 ? 3 * Math.sin(i * 1.4 + t * 8) * 0.5 + 2 : 0);
    b.style.height = `${Math.max(3, Math.round(h))}px`;
    b.style.backgroundColor = crackle > 0.3 ? '#d96b34' : t > 0.78 ? '#2c7a52' : 'rgba(217,107,52,0.45)';
  });
}

render(0);

window.addEventListener('resize', () => {
  resizeCanvas();
  render(lastT);
});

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
