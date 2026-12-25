import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  crankFps: 16,
  totalFrames: 48,
  weaveAmpX: 4.5,
  weaveAmpY: 3.2,
  weaveAmpRot: 0.42,
  irisMaxR: 540,
  irisMinR: 98,
  bloomEndR: 288,
};

const cardA = document.getElementById('card-a');
const cardB = document.getElementById('card-b');
const bloomHalo = document.getElementById('bloom-halo');
const flickerVeil = document.getElementById('flicker-veil');
const canvas = document.getElementById('film-canvas');
const ctx = canvas.getContext('2d');

const irisHole = document.getElementById('iris-mask-hole');
const irisRingOuter = document.getElementById('iris-ring-outer');
const irisRingInner = document.getElementById('iris-ring-inner');
const irisBlades = document.getElementById('iris-blades');

const hudPhase = document.getElementById('hud-phase');
const hudFrame = document.getElementById('hud-frame');
const hudGate = document.getElementById('hud-gate');
const hudProgress = document.getElementById('hud-progress');
const sprockets = document.querySelectorAll('.sprocket');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Deterministic pseudo-random helper for repeatable hand-crank artifacts
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

let cw = 0;
let ch = 0;
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = Math.max(1, Math.round(rect.width * dpr));
  ch = Math.max(1, Math.round(rect.height * dpr));
  canvas.width = cw;
  canvas.height = ch;
}
resizeCanvas();
window.addEventListener('resize', () => {
  resizeCanvas();
  render(proxy.p);
});

function drawFilmArtifacts(frameIdx, flickerAmt, cardMode) {
  if (!cw || !ch) return;
  ctx.clearRect(0, 0, cw, ch);

  const dpr = cw / Math.max(1, canvas.getBoundingClientRect().width);
  const scratchCount = cardMode === 'pinhole' ? 4 : 7;

  // Vertical cellulose scratches
  for (let i = 0; i < scratchCount; i++) {
    const seed = frameIdx * 17.3 + i * 31.7;
    if (hash(seed) < 0.22) continue;
    const x = hash(seed + 1.1) * cw;
    const yStart = hash(seed + 2.3) * ch * 0.22;
    const len = ch * (0.45 + hash(seed + 3.7) * 0.55);
    const alpha = (0.09 + hash(seed + 4.9) * 0.24) * (0.7 + flickerAmt * 0.5);
    ctx.strokeStyle = cardMode === 'bloom'
      ? `rgba(255, 232, 180, ${alpha.toFixed(3)})`
      : `rgba(248, 240, 224, ${alpha.toFixed(3)})`;
    ctx.lineWidth = Math.max(0.75, (0.7 + hash(seed + 5.5) * 1.1) * dpr);
    ctx.beginPath();
    ctx.moveTo(x, yStart);
    ctx.lineTo(x + (hash(seed + 6.2) - 0.5) * 4 * dpr, yStart + len);
    ctx.stroke();
  }

  // Fine dust motes & splice flecks
  const moteCount = cardMode === 'pinhole' ? 14 : 26;
  for (let i = 0; i < moteCount; i++) {
    const seed = frameIdx * 43.1 + i * 19.7;
    const x = hash(seed + 7.1) * cw;
    const y = hash(seed + 8.3) * ch;
    const r = (0.6 + hash(seed + 9.2) * 1.9) * dpr;
    const bright = hash(seed + 10.4) > 0.4;
    ctx.fillStyle = bright
      ? `rgba(250, 236, 204, ${(0.12 + hash(seed + 11.1) * 0.26).toFixed(3)})`
      : `rgba(18, 14, 10, ${(0.22 + hash(seed + 11.9) * 0.28).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Horizontal projector hair near top-right gate edge on select frames
  const hairAlpha = 0.2 + 0.14 * Math.sin(frameIdx * 0.9);
  ctx.strokeStyle = `rgba(244, 232, 206, ${hairAlpha.toFixed(3)})`;
  ctx.lineWidth = 1 * dpr;
  ctx.beginPath();
  ctx.moveTo(cw * 0.12, ch * (0.19 + (hash(frameIdx + 55) - 0.5) * 0.015));
  ctx.quadraticCurveTo(cw * 0.145, ch * 0.215, cw * 0.16, ch * 0.195);
  ctx.stroke();
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

const proxy = { p: 0 };

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));

  // Hand-crank stepped frame cadence
  const frameFloat = p * CONFIG.totalFrames;
  const frameIdx = Math.floor(frameFloat);
  const frameNumber = 412 + frameIdx;

  // Gate weave stepped per frame (unmistakable at p = 0 and throughout)
  const wx = reduced ? 0 : (hash(frameIdx + 11) - 0.5) * 2 * CONFIG.weaveAmpX;
  const wy = reduced ? 0 : (hash(frameIdx + 29) - 0.5) * 2 * CONFIG.weaveAmpY;
  const wr = reduced ? 0 : (hash(frameIdx + 47) - 0.5) * 2 * CONFIG.weaveAmpRot;

  // Flicker exposure envelope strongest on Card A opener
  const rawFlicker = reduced ? 0.18 : 0.25 + 0.75 * Math.abs(Math.sin(frameIdx * 1.45 + 0.9));
  const flickerOpacity = p < 0.45 ? 0.16 + rawFlicker * 0.34 : 0.06 + rawFlicker * 0.14;
  flickerVeil.style.opacity = flickerOpacity.toFixed(3);

  // Sprocket strip scroll synced to film advance
  const sprocketY = Math.round(p * 324);
  sprockets.forEach((el) => {
    el.style.backgroundPosition = `center ${sprocketY}px`;
  });

  // 3-act choreography:
  // 0.00 -> 0.14 : Card A plays full gate with flicker & weave
  // 0.14 -> 0.50 : Iris closes cleanly down to glowing pinhole on Card A
  // 0.50 -> 0.53 : Quick shutter swap behind tight pinhole center
  // 0.53 -> 1.00 : Iris blooms open onto Card B with warm golden halo
  let irisR = CONFIG.irisMaxR;
  let cardMode = 'flicker';
  let phaseLabel = 'CARD 01 · FLICKER & WEAVE';
  let showCardA = true;
  let bladeRot = 0;

  if (p <= 0.14) {
    irisR = CONFIG.irisMaxR;
    cardMode = 'flicker';
    phaseLabel = 'CARD 01 · FLICKER & WEAVE';
    showCardA = true;
    bladeRot = 0;
  } else if (p <= 0.50) {
    const t = easeInOutCubic((p - 0.14) / 0.36);
    irisR = CONFIG.irisMaxR + (CONFIG.irisMinR - CONFIG.irisMaxR) * t;
    cardMode = t > 0.65 ? 'pinhole' : 'flicker';
    phaseLabel = t > 0.72 ? 'IRIS · PINHOLING' : 'IRIS · CLOSING';
    showCardA = true;
    bladeRot = t * 28;
  } else if (p < 0.53) {
    irisR = CONFIG.irisMinR;
    cardMode = 'pinhole';
    phaseLabel = 'SHUTTER · REEL CUT';
    showCardA = p < 0.515;
    bladeRot = 28;
  } else {
    const t = easeOutCubic((p - 0.53) / 0.47);
    irisR = CONFIG.irisMinR + (CONFIG.bloomEndR - CONFIG.irisMinR) * t;
    cardMode = 'bloom';
    phaseLabel = t > 0.72 ? 'CARD 02 · BLOOMING' : 'IRIS · REOPENING';
    showCardA = false;
    bladeRot = 28 * (1 - t);
  }

  // Layer visibility & gate-weave transform
  if (showCardA) {
    cardA.style.opacity = '1';
    cardA.style.zIndex = '2';
    cardB.style.opacity = '0';
    cardB.style.zIndex = '1';
    const bScale = 1 + (p <= 0.5 ? (1 - irisR / CONFIG.irisMaxR) * 0.04 : 0);
    cardA.style.transform = `translate3d(${wx.toFixed(2)}px, ${wy.toFixed(2)}px, 0) rotate(${wr.toFixed(2)}deg) scale(${bScale.toFixed(4)})`;
    cardA.style.filter = `brightness(${(0.92 + rawFlicker * 0.2).toFixed(3)}) contrast(${(1.04 + (p < 0.14 ? 0.05 : 0)).toFixed(3)})`;
    bloomHalo.style.opacity = '0';
  } else {
    cardA.style.opacity = '0';
    cardA.style.zIndex = '1';
    cardB.style.opacity = '1';
    cardB.style.zIndex = '2';
    const tOpen = Math.max(0, Math.min(1, (p - 0.53) / 0.47));
    const scaleB = 0.94 + easeOutCubic(tOpen) * 0.06;
    cardB.style.transform = `translate3d(${(wx * 0.65).toFixed(2)}px, ${(wy * 0.65).toFixed(2)}px, 0) rotate(${(wr * 0.6).toFixed(2)}deg) scale(${scaleB.toFixed(4)})`;
    cardB.style.filter = `brightness(${(0.98 + tOpen * 0.16).toFixed(3)})`;
    bloomHalo.style.opacity = (0.18 + tOpen * 0.72).toFixed(3);
  }

  // Apply circular iris SVG geometry
  const rStr = irisR.toFixed(1);
  irisHole.setAttribute('r', rStr);
  irisRingOuter.setAttribute('r', rStr);
  irisRingInner.setAttribute('r', Math.max(0, irisR - 8).toFixed(1));
  irisBlades.setAttribute('transform', `rotate(${bladeRot.toFixed(2)} 400 250)`);

  // Keep inner dashed guide crisp when iris is visible inside viewport
  const ringOpacity = irisR < 490 ? 0.95 : 0.0;
  irisRingOuter.style.opacity = ringOpacity.toFixed(2);
  irisRingInner.style.opacity = (ringOpacity * 0.72).toFixed(2);

  // Draw hand-cranked cellulose artifacts
  drawFilmArtifacts(frameIdx, rawFlicker, cardMode);

  // HUD readouts
  const irisPct = Math.round(Math.min(100, (irisR / 360) * 100));
  hudPhase.textContent = phaseLabel;
  hudFrame.innerHTML = `FRAME <strong>${String(frameNumber).padStart(5, '0')}</strong> &nbsp;·&nbsp; ${CONFIG.crankFps} FPS`;
  hudGate.innerHTML = `IRIS <strong>${irisPct}%</strong> &nbsp;·&nbsp; GATE <strong>${wx >= 0 ? '+' : ''}${wx.toFixed(1)}px</strong>`;
  hudProgress.style.transform = `scaleX(${p.toFixed(4)})`;
}

// Initial paint
render(0);

if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  // Respect reduced motion: still let programmatic scroll step cleanly without smoothing lag
  ScrollTrigger.create({
    trigger: '.scroll-track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(self.progress);
    },
  });
}
