/**
 * SMPTE colour bars program cut transition.
 *
 * Authentic 75% SMPTE EG 1-1990 colour bars snap over the viewport with a live 1 kHz
 * reference tone waveform waving inside a broadcast slate, then the bars split down the
 * centre seam and slide apart like a curtain to reveal the incoming program feed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BARS_IN_DURATION = 0.24; // seconds for SMPTE bars to slam across the raster
const BARS_HOLD = 0.96; // seconds bars hold with waving tone before parting
const CURTAIN_PART_DURATION = 0.68; // seconds for left/right bar curtains to slide apart
const TONE_FREQ = 5.5; // visible cycles of the 1 kHz reference wave across the scope
const TONE_SPEED = 7.0; // radians per second phase travel of the waving tone bar
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const programA = document.querySelector('[data-program="a"]');
const programB = document.querySelector('[data-program="b"]');
const smpteOverlay = document.querySelector('[data-smpte]');
const curtainLeft = document.querySelector('[data-curtain-left]');
const curtainRight = document.querySelector('[data-curtain-right]');
const slate = document.querySelector('[data-slate]');
const toneCanvas = document.querySelector('[data-tone-canvas]');
const toneCtx = toneCanvas.getContext('2d');
const triggerBtn = document.querySelector('[data-trigger]');
const returnBtn = document.querySelector('[data-return]');

// Authentic SMPTE EG 1-1990 75% colour bar rows
const MAIN_BARS = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
const MID_BARS = ['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'];
const PLUGE_BARS = ['#00214c', '#ffffff', '#32006a', '#131313', '#090909', '#131313', '#1d1d1d', '#131313'];

function populateBars(container) {
  const mkRow = (cls, colors) => {
    const row = document.createElement('div');
    row.className = cls;
    colors.forEach((hex) => {
      const cell = document.createElement('div');
      cell.style.background = hex;
      row.appendChild(cell);
    });
    return row;
  };
  container.replaceChildren(
    mkRow('smpte-main', MAIN_BARS),
    mkRow('smpte-mid', MID_BARS),
    mkRow('smpte-pluge', PLUGE_BARS)
  );
}

populateBars(document.querySelector('[data-bars-template]'));
populateBars(document.querySelector('[data-bars-clone]'));

let activeProgram = 'a';
let busy = false;
let activeTl = null;
let rafId = 0;
let toneRunning = false;
let toneW = 0;
let toneH = 0;

function sizeToneCanvas() {
  const rect = toneCanvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  toneW = Math.max(240, Math.round(rect.width || 440));
  toneH = Math.max(60, Math.round(rect.height || 86));
  toneCanvas.width = Math.round(toneW * dpr);
  toneCanvas.height = Math.round(toneH * dpr);
  toneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawTone(nowMs) {
  if (!toneW || !toneH) sizeToneCanvas();
  const t = nowMs / 1000;
  const w = toneW;
  const h = toneH;
  const midY = h * 0.5;

  toneCtx.fillStyle = '#06080b';
  toneCtx.fillRect(0, 0, w, h);

  // Graticule grid
  toneCtx.strokeStyle = 'rgba(130, 150, 175, 0.16)';
  toneCtx.lineWidth = 1;
  toneCtx.beginPath();
  for (let i = 1; i < 8; i++) {
    const x = (w * i) / 8;
    toneCtx.moveTo(x, 0);
    toneCtx.lineTo(x, h);
  }
  toneCtx.moveTo(0, midY);
  toneCtx.lineTo(w, midY);
  toneCtx.stroke();

  // Pulsing VU tone bar along the bottom
  const pulse = 0.68 + 0.24 * Math.sin(t * 5.2);
  const meterW = (w - 24) * pulse;
  const grad = toneCtx.createLinearGradient(12, 0, w - 12, 0);
  grad.addColorStop(0, '#00c864');
  grad.addColorStop(0.7, '#e6c200');
  grad.addColorStop(1, '#ff3b30');
  toneCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  toneCtx.fillRect(12, h - 12, w - 24, 5);
  toneCtx.fillStyle = grad;
  toneCtx.fillRect(12, h - 12, meterW, 5);

  // Waving 1 kHz sine tone trace
  const amp = (h * 0.28) * (0.82 + 0.18 * Math.sin(t * 4.1));
  toneCtx.strokeStyle = '#38f5a6';
  toneCtx.lineWidth = 2.5;
  toneCtx.beginPath();
  for (let x = 0; x <= w; x += 2) {
    const u = x / w;
    const envelope = Math.sin(u * Math.PI);
    const y = midY - 4 + Math.sin(u * Math.PI * 2 * TONE_FREQ - t * TONE_SPEED) * amp * (0.35 + 0.65 * envelope);
    if (x === 0) toneCtx.moveTo(x, y);
    else toneCtx.lineTo(x, y);
  }
  toneCtx.stroke();

  if (toneRunning) {
    rafId = requestAnimationFrame(drawTone);
  }
}

function startTone() {
  if (toneRunning) return;
  toneRunning = true;
  sizeToneCanvas();
  rafId = requestAnimationFrame(drawTone);
}

function stopTone() {
  toneRunning = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

function showProgram(which) {
  activeProgram = which;
  const isB = which === 'b';
  gsap.set(programA, {
    autoAlpha: isB ? 0 : 1,
    zIndex: isB ? 1 : 2,
    pointerEvents: isB ? 'none' : 'auto',
  });
  gsap.set(programB, {
    autoAlpha: isB ? 1 : 0,
    zIndex: isB ? 2 : 1,
    pointerEvents: isB ? 'auto' : 'none',
  });
  programA.setAttribute('aria-hidden', String(isB));
  programB.setAttribute('aria-hidden', String(!isB));
}

function runCut(target) {
  if (busy || activeProgram === target) return;
  if (activeTl) activeTl.kill();

  if (reduced) {
    showProgram(target);
    gsap.set(smpteOverlay, { autoAlpha: 0 });
    return;
  }

  busy = true;
  const partStart = BARS_IN_DURATION + BARS_HOLD; // 1.20s -> finishes at 1.88s

  gsap.set(smpteOverlay, { autoAlpha: 1 });
  gsap.set(curtainLeft, { xPercent: -102 });
  gsap.set(curtainRight, { xPercent: 102 });
  gsap.set(slate, { autoAlpha: 0, scale: 0.94 });

  startTone();

  activeTl = gsap.timeline({
    onComplete() {
      stopTone();
      gsap.set(smpteOverlay, { autoAlpha: 0 });
      busy = false;
    },
  });

  // 1. SMPTE bars snap shut over the outgoing feed (0 -> 0.24s)
  activeTl.to(curtainLeft, { xPercent: 0, duration: BARS_IN_DURATION, ease: 'power3.out' }, 0);
  activeTl.to(curtainRight, { xPercent: 0, duration: BARS_IN_DURATION, ease: 'power3.out' }, 0);
  activeTl.to(slate, { autoAlpha: 1, scale: 1, duration: 0.18, ease: 'power2.out' }, 0.12);

  // Swap incoming program underneath while bars fully cover the viewport
  activeTl.call(() => showProgram(target), null, BARS_IN_DURATION + 0.08);

  // 2. Tone slate clears and SMPTE curtains slide apart (1.20s -> 1.88s)
  activeTl.to(slate, { autoAlpha: 0, scale: 0.96, duration: 0.18, ease: 'power2.in' }, partStart - 0.04);
  activeTl.to(
    curtainLeft,
    { xPercent: -104, duration: CURTAIN_PART_DURATION, ease: 'power3.inOut' },
    partStart
  );
  activeTl.to(
    curtainRight,
    { xPercent: 104, duration: CURTAIN_PART_DURATION, ease: 'power3.inOut' },
    partStart
  );
}

triggerBtn.addEventListener('click', () => runCut('b'));
returnBtn.addEventListener('click', () => runCut('a'));
window.addEventListener('resize', sizeToneCanvas);

showProgram('a');
sizeToneCanvas();
drawTone(performance.now());
