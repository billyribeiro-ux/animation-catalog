/**
 * Scrubbed hand-drawn SVG path.
 *
 * Uses GSAP DrawSVGPlugin on a single scrubbed timeline to trace a continuous organic contour
 * over a faint graphite under-drawing, followed by a terracotta botanical flourish. An ink-nib
 * marker rides the live stroke tip via getPointAtLength while studio notes and pixel length
 * readouts stay synchronized with scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the ink stroke lags behind scroll
const PRIMARY_SHARE = 0.78; // share of total scroll devoted to the main ink contour
const ACCENT_START = 0.66; // normalized scroll progress where the terracotta accent begins
// ---------------------------------------------------------------------------------------------

const primaryPath = document.querySelector('[data-draw-primary]');
const accentPath = document.querySelector('[data-draw-accent]');
const nib = document.querySelector('[data-nib]');
const lengthEl = document.querySelector('[data-length]');
const pctEl = document.querySelector('[data-pct]');
const notes = [...document.querySelectorAll('[data-note]')];

const primaryLen = primaryPath.getTotalLength();
const accentLen = accentPath.getTotalLength();
const totalLen = Math.round(primaryLen + accentLen);

// Set initial undrawn state outside the timeline so scroll 0 shows clean graphite + starting nib.
gsap.set([primaryPath, accentPath], { drawSVG: '0%' });

function placeNib(path, fraction) {
  const clamped = Math.max(0, Math.min(1, fraction));
  const pt = path.getPointAtLength(clamped * path.getTotalLength());
  nib.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
}

function updateMeta(progress) {
  const primaryFrac = Math.min(1, progress / PRIMARY_SHARE);
  const accentFrac = Math.max(0, Math.min(1, (progress - ACCENT_START) / (1 - ACCENT_START)));
  const drawnPx = Math.round(primaryFrac * primaryLen + accentFrac * accentLen);
  const pct = Math.round(progress * 100);

  lengthEl.textContent = `${drawnPx.toLocaleString()} / ${totalLen.toLocaleString()} PX`;
  pctEl.textContent = `${String(pct).padStart(3, '0')}% INKED`;

  // Keep nib riding the primary contour, then switch to the accent flourish once primary finishes.
  if (progress <= PRIMARY_SHARE) {
    placeNib(primaryPath, primaryFrac);
  } else {
    placeNib(accentPath, accentFrac);
  }

  notes[0].classList.toggle('is-drawn', true);
  notes[1].classList.toggle('is-drawn', progress >= 0.36);
  notes[2].classList.toggle('is-drawn', progress >= ACCENT_START);
}

updateMeta(0);

const tracker = { p: 0 };

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// Unified 0–1 scrubbed timeline driving both strokes and the live nib/readout tracker.
tl.to(
  primaryPath,
  { drawSVG: '100%', duration: PRIMARY_SHARE, ease: 'none' },
  0
);
tl.to(
  accentPath,
  { drawSVG: '100%', duration: 1 - ACCENT_START, ease: 'none' },
  ACCENT_START
);
tl.to(
  tracker,
  {
    p: 1,
    duration: 1,
    ease: 'none',
    onUpdate() {
      updateMeta(tracker.p);
    },
  },
  0
);
