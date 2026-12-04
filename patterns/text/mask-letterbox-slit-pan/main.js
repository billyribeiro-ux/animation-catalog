/**
 * Letterbox slit pan, scrubbed by vertical scroll. A giant stacked headline sits on a fixed
 * stage, faintly visible as a ghost; a letterbox slit — a full-width band clipped with an
 * animated inset clip-path — travels down the stack, exposing one line at a time. Hairlines
 * ride the slit edges, matte shades darken everything outside it, and a timecode plus rail
 * read out the position.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the pan lags behind the scroll
const EDGE_PAD = 0.045; // fraction of the viewport kept above the first and below the last line
const REEL_SECONDS = 24; // imaginary reel length the timecode runs against
const SLITFactor = 1.16; // slit height as a multiple of one line
// ---------------------------------------------------------------------------------------------

const slit = document.querySelector('[data-slit]');
const stack = document.querySelector('[data-stack]');
const hairA = document.querySelector('[data-hair-a]');
const hairB = document.querySelector('[data-hair-b]');
const shadeA = document.querySelector('.shade.a');
const shadeB = document.querySelector('.shade.b');
const tc = document.querySelector('[data-tc]');
const lineLabel = document.querySelector('[data-line]');
const dot = document.querySelector('[data-dot]');
const lines = 5;

let vh = window.innerHeight;
let y0 = 0;
let y1 = 0;
let slitH = 0;

function measure() {
  vh = window.innerHeight;
  const rects = [...stack.querySelectorAll('.ln')].map((el) => el.getBoundingClientRect());
  slitH = rects[0].height * SLITFactor;
  y0 = rects[0].top - vh * EDGE_PAD;
  y1 = rects[rects.length - 1].bottom - slitH + vh * EDGE_PAD;
}

const pad2 = (v) => String(Math.floor(v)).padStart(2, '0');
const state = { t: 0 };

function apply() {
  const t = state.t;
  const y = y0 + (y1 - y0) * t;
  slit.style.clipPath = `inset(${y.toFixed(1)}px 0 ${(vh - y - slitH).toFixed(1)}px 0)`;
  hairA.style.top = `${y.toFixed(1)}px`;
  hairB.style.top = `${(y + slitH).toFixed(1)}px`;
  shadeA.style.height = `${Math.max(0, y).toFixed(1)}px`;
  shadeB.style.top = `${(y + slitH).toFixed(1)}px`;
  const sec = t * REEL_SECONDS;
  tc.textContent = `TC 00:${pad2(sec / 60)}.${pad2(sec % 60)}.${pad2((sec * 24) % 24)}`;
  lineLabel.textContent = `SLIT ${pad2(Math.min(lines, Math.floor(t * lines + 0.5) + 1))} / 0${lines}`;
  dot.style.top = `${(t * 142).toFixed(1)}px`;
}

// Wire the scrub immediately — do not wait on fonts — then re-measure once the real
// type metrics land, so a slow font never delays the scrub wiring.
measure();
apply();
gsap.to(state, {
  t: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate: apply,
  },
});
document.fonts.ready.then(() => {
  measure();
  apply();
});

window.addEventListener('resize', () => {
  measure();
  apply();
});

window.__dbg = () => ({
  st: ScrollTrigger.getAll().map((s) => ({ p: +s.progress.toFixed(4), start: s.start, end: s.end, sc: s.scroll() })),
  tweens: gsap.globalTimeline.getChildren(false, true, true).length,
  paused: gsap.globalTimeline.paused(),
  vis: document.visibilityState,
  tc: document.querySelector('[data-tc]').textContent,
});
