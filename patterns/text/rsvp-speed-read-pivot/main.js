import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PASSAGE =
  'The eye does not glide smoothly across a line of print. It leaps between brief fixations, anchoring on a single letter slightly left of center. Remove the journey between words, and reading accelerates into pure, unbroken rhythm inside the quiet dark.';

const COLLAPSE_END = 0.22;
const HOLD_PIVOT_END = 0.42;
const RACE_END = 0.78;
const SCRUB = 0.55;

const rawWords = PASSAGE.split(/\s+/);
const PIVOT_WORD_INDEX = 13; // "anchoring"
const RACE_WORD_INDEX = 27; // "accelerates"

function orpIndexFor(word) {
  const clean = word.replace(/[^A-Za-z0-9]/g, '');
  const len = clean.length;
  if (len <= 1) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  if (len <= 13) return 3;
  return 4;
}

function splitAtPivot(word) {
  const idx = Math.min(orpIndexFor(word), Math.max(0, word.length - 1));
  return {
    pre: word.slice(0, idx),
    pivot: word.charAt(idx),
    post: word.slice(idx + 1),
    idx,
  };
}

const proseEl = document.getElementById('prose');
const eyebrowEl = document.getElementById('eyebrow');
const paragraphLayer = document.getElementById('paragraphLayer');
const reticle = document.getElementById('reticle');
const focalWord = document.getElementById('focalWord');
const orpPre = document.getElementById('orpPre');
const orpPivot = document.getElementById('orpPivot');
const orpPost = document.getElementById('orpPost');
const streamRibbon = document.getElementById('streamRibbon');
const wpmValue = document.getElementById('wpmValue');
const modeTag = document.getElementById('modeTag');
const dwellLabel = document.getElementById('dwellLabel');
const orpIndexLabel = document.getElementById('orpIndexLabel');
const wordCounter = document.getElementById('wordCounter');
const velocityLabel = document.getElementById('velocityLabel');
const progressFill = document.getElementById('progressFill');
const phaseReadout = document.getElementById('phaseReadout');

const canvas = document.getElementById('streakCanvas');
const ctx = canvas.getContext('2d');

let cw = 1280;
let ch = 720;
let dpr = 1;

const paragraphWordEls = [];
const ghostSlots = [];
const GHOST_OFFSETS = [-4, -3, -2, -1, 1, 2, 3, 4];

// Precomputed deterministic streak lines (no allocation inside render)
const STREAK_COUNT = 58;
const streaks = Array.from({ length: STREAK_COUNT }, (_, i) => {
  const seed = (i * 9301 + 49297) % 233280;
  const r1 = seed / 233280;
  const r2 = ((i * 4211 + 17291) % 233280) / 233280;
  const r3 = ((i * 7919 + 31337) % 233280) / 233280;
  return {
    yNorm: (r1 - 0.5) * 0.62,
    xBase: r2,
    len: 0.06 + r3 * 0.16,
    speed: 0.8 + r1 * 1.9,
    hot: i % 7 === 0,
    width: i % 9 === 0 ? 1.8 : 0.9,
  };
});

function buildDOM() {
  proseEl.textContent = '';
  rawWords.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'p-word';
    span.textContent = word;
    span.dataset.idx = String(i);
    proseEl.appendChild(span);
    proseEl.appendChild(document.createTextNode(' '));

    const rx = ((i % 9) - 4) * 0.25;
    const ry = (Math.floor(i / 9) - 2) * 0.25;
    paragraphWordEls.push({ el: span, rx, ry, idx: i });
  });

  streamRibbon.textContent = '';
  GHOST_OFFSETS.forEach((off) => {
    const g = document.createElement('span');
    g.className = 'stream-ghost';
    streamRibbon.appendChild(g);
    ghostSlots.push({ el: g, off });
  });
}

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function smoothstep(a, b, x) {
  const t = gsap.utils.clamp(0, 1, (x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function drawStreaks(velocity, p) {
  ctx.clearRect(0, 0, cw, ch);
  if (velocity < 0.02) return;

  const cy = ch * 0.5;
  const bandH = Math.min(ch * 0.42, 320);

  // Subtle radial aperture glow around pivot axis
  const glow = ctx.createRadialGradient(cw * 0.5, cy, 4, cw * 0.5, cy, Math.max(cw, ch) * 0.26);
  glow.addColorStop(0, `rgba(255, 56, 32, ${(velocity * 0.16).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(255, 56, 32, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, cy - bandH, cw, bandH * 2);

  for (let i = 0; i < STREAK_COUNT; i++) {
    const s = streaks[i];
    const y = cy + s.yNorm * bandH;
    const travel = (s.xBase + p * 6.5 * s.speed) % 1.3 - 0.15;
    const x1 = travel * cw;
    const lenPx = s.len * cw * (0.4 + velocity * 1.15);
    const alpha = velocity * (s.hot ? 0.46 : 0.18) * (1 - Math.abs(s.yNorm) * 1.35);
    if (alpha <= 0.01) continue;

    ctx.strokeStyle = s.hot
      ? `rgba(255, 56, 32, ${alpha.toFixed(3)})`
      : `rgba(242, 237, 227, ${alpha.toFixed(3)})`;
    ctx.lineWidth = s.width;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1 - lenPx, y);
    ctx.stroke();
  }
}

function render(p) {
  progressFill.style.transform = `scaleX(${p.toFixed(3)})`;

  // Compute envelope factors for each storytelling beat
  const enterFocus = smoothstep(0.06, COLLAPSE_END, p);
  const exitFocus = 1 - smoothstep(RACE_END, 0.96, p);
  const focusAmount = enterFocus * exitFocus;

  // Racing intensity peaks sharply around 0.62
  const raceAmount =
    smoothstep(HOLD_PIVOT_END, 0.56, p) * (1 - smoothstep(0.70, 0.84, p));

  // Active word index progression
  let wordIndex = 0;
  if (p < COLLAPSE_END) {
    wordIndex = Math.round(gsap.utils.mapRange(0, COLLAPSE_END, 0, PIVOT_WORD_INDEX, p));
  } else if (p <= HOLD_PIVOT_END) {
    wordIndex = PIVOT_WORD_INDEX;
  } else if (p <= RACE_END) {
    // Map so progress 0.62 lands cleanly on RACE_WORD_INDEX ("accelerates")
    if (p <= 0.62) {
      wordIndex = Math.round(
        gsap.utils.mapRange(HOLD_PIVOT_END, 0.62, PIVOT_WORD_INDEX, RACE_WORD_INDEX, p)
      );
    } else {
      wordIndex = Math.round(
        gsap.utils.mapRange(0.62, RACE_END, RACE_WORD_INDEX, rawWords.length - 1, p)
      );
    }
  } else {
    wordIndex = rawWords.length - 1;
  }
  wordIndex = gsap.utils.clamp(0, rawWords.length - 1, wordIndex);

  // Update paragraph word collapse toward center
  const collapse = focusAmount;
  paragraphLayer.style.opacity = (1 - collapse * 0.92).toFixed(3);
  eyebrowEl.style.opacity = (1 - smoothstep(0.04, 0.18, p) * exitFocus).toFixed(3);
  eyebrowEl.style.transform = `translate3d(0, ${(-collapse * 22).toFixed(1)}px, 0)`;

  for (let i = 0; i < paragraphWordEls.length; i++) {
    const item = paragraphWordEls[i];
    const distX = -item.rx * collapse * cw * 0.16;
    const distY = -item.ry * collapse * ch * 0.14;
    const scale = 1 - collapse * 0.34;
    item.el.style.transform = `translate3d(${distX.toFixed(1)}px, ${distY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    item.el.style.opacity = (1 - collapse * 0.88).toFixed(3);
    if (i === wordIndex && p > 0.04 && p < 0.94) {
      item.el.classList.add('is-active');
    } else {
      item.el.classList.remove('is-active');
    }
  }

  // Reticle & focal word
  reticle.style.opacity = focusAmount.toFixed(3);
  reticle.style.transform = `translateY(-50%) scaleX(${(0.84 + focusAmount * 0.16).toFixed(3)})`;

  const currentWord = rawWords[wordIndex];
  const { pre, pivot, post, idx } = splitAtPivot(currentWord);
  orpPre.textContent = pre;
  orpPivot.textContent = pivot;
  orpPost.textContent = post;

  const focalScale = 0.82 + focusAmount * 0.18 - raceAmount * 0.12;
  focalWord.style.opacity = focusAmount.toFixed(3);
  focalWord.style.transform = `translateY(-50%) scale(${focalScale.toFixed(3)})`;

  // Neighboring ghost stream ribbon during high-speed racing
  streamRibbon.style.opacity = (raceAmount * 0.96).toFixed(3);
  const focalFontPx = cw < 720 ? 32 : Math.min(104, cw * 0.078);
  const leftExtent = (pre.length + 0.55) * focalFontPx * 0.56;
  const rightExtent = (post.length + 0.55) * focalFontPx * 0.56;
  const baseGap = cw < 720 ? 52 : 108;
  const stepGap = cw < 720 ? 84 : 156;

  for (let i = 0; i < ghostSlots.length; i++) {
    const slot = ghostSlots[i];
    const targetIdx = (wordIndex + slot.off + rawWords.length * 4) % rawWords.length;
    slot.el.textContent = rawWords[targetIdx];
    const absOff = Math.abs(slot.off);
    const dir = slot.off < 0 ? -1 : 1;
    const edgeExtent = dir < 0 ? leftExtent : rightExtent;
    const xPx = dir * (edgeExtent + baseGap + (absOff - 1) * stepGap);
    const sizePx = Math.max(15, Math.round((cw < 720 ? 18 : 34) * Math.pow(0.79, absOff - 1)));
    const op = Math.max(0.08, 0.56 * Math.pow(0.58, absOff - 1)) * raceAmount;
    const skewX = -raceAmount * 10 * dir;
    slot.el.style.fontSize = `${sizePx}px`;
    slot.el.style.color = absOff === 1 && dir === 1 ? 'rgba(255, 126, 102, 0.9)' : 'var(--bone)';
    slot.el.style.opacity = op.toFixed(3);
    slot.el.style.transform = `translate3d(calc(-50% + ${xPx.toFixed(1)}px), -50%, 0) skewX(${skewX.toFixed(1)}deg)`;
  }

  // Canvas velocity streaks
  drawStreaks(raceAmount, p);

  // Readouts
  const wpm = Math.round(
    focusAmount * (260 + raceAmount * 540)
  );
  const dwellMs = wpm > 0 ? Math.round(60000 / wpm) : 0;

  wpmValue.textContent = String(wpm);
  dwellLabel.textContent = `DWELL ${dwellMs} MS`;
  orpIndexLabel.textContent = `ORP INDEX ${idx + 1}`;
  wordCounter.textContent = `WORD ${String(wordIndex + 1).padStart(2, '0')} / ${rawWords.length}`;
  velocityLabel.textContent = `VELOCITY: ${Math.round(raceAmount * 100)}%`;

  if (focusAmount < 0.12) {
    modeTag.textContent = 'Paragraph';
    phaseReadout.textContent = 'FULL PAGE';
  } else if (raceAmount < 0.28) {
    modeTag.textContent = 'ORP Lock';
    phaseReadout.textContent = 'PIVOT FIXED';
  } else {
    modeTag.textContent = 'Stream';
    phaseReadout.textContent = 'RACING STREAM';
  }
}

async function init() {
  buildDOM();
  resizeCanvas();
  await document.fonts.ready;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    render(0.34);
    return;
  }

  render(0);

  const proxy = { progress: 0 };
  gsap.to(proxy, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.progress),
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    render(proxy.progress);
  });
}

init();
