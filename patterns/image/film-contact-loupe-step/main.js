/**
 * Film Contact Loupe Step.
 *
 * A crisp rectangular optical magnifier steps across a 2x3 darkroom contact sheet in sequence,
 * gliding cleanly from frame to frame and enlarging the inspected negative inside its reticle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP_SEC = 0.85; // total seconds spent per contact-sheet frame (hold + glide)
const GLIDE_SHARE = 0.34; // fraction of each step spent gliding to the next frame
const LOUPE_SCALE = 1.36; // enlargement ratio of the rectangular magnifier frame
const WARMUP = 0.05; // seconds offset on load so Frame 01A starts crisply settled
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const frames = [...document.querySelectorAll('[data-frame]')];
const loupe = document.querySelector('[data-loupe]');
const loupeImg = document.querySelector('[data-loupe-img]');
const loupeBadge = document.querySelector('[data-loupe-badge]');
const loupeIdEl = document.querySelector('[data-loupe-id]');
const titleEl = document.querySelector('[data-active-title]');

let rects = [];
let currentSrc = '';
const startMs = performance.now();

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function measure() {
  const sheetRect = sheet.getBoundingClientRect();
  rects = frames.map((card) => {
    const thumbRect = card.querySelector('[data-thumb]').getBoundingClientRect();
    return {
      cx: thumbRect.left - sheetRect.left + thumbRect.width * 0.5,
      cy: thumbRect.top - sheetRect.top + thumbRect.height * 0.5,
      w: thumbRect.width * LOUPE_SCALE,
      h: thumbRect.height * LOUPE_SCALE,
      code: card.dataset.code,
      title: card.dataset.title,
      src: card.dataset.src,
    };
  });
}

function render(nowMs) {
  if (!rects.length) return;
  const elapsed = (nowMs - startMs) / 1000 + WARMUP;
  const totalSteps = frames.length;
  const rawStep = elapsed / STEP_SEC;
  const idx = Math.floor(rawStep) % totalSteps;
  const nextIdx = (idx + 1) % totalSteps;
  const local = rawStep - Math.floor(rawStep);

  // Hold calmly over the frame first, then glide crisply to the next frame.
  const holdShare = 1 - GLIDE_SHARE;
  const glideT = local <= holdShare ? 0 : easeInOutCubic((local - holdShare) / GLIDE_SHARE);

  const a = rects[idx];
  const b = rects[nextIdx];
  const cx = a.cx + (b.cx - a.cx) * glideT;
  const cy = a.cy + (b.cy - a.cy) * glideT;
  const w = a.w + (b.w - a.w) * glideT;
  const h = a.h + (b.h - a.h) * glideT;

  loupe.style.width = `${w.toFixed(1)}px`;
  loupe.style.height = `${h.toFixed(1)}px`;
  loupe.style.transform = `translate3d(${(cx - w * 0.5).toFixed(1)}px, ${(cy - h * 0.5).toFixed(1)}px, 0)`;

  const activeIdx = glideT < 0.5 ? idx : nextIdx;
  const active = rects[activeIdx];

  if (currentSrc !== active.src) {
    currentSrc = active.src;
    loupeImg.src = active.src;
  }

  // Slight subtle optical shift inside the magnifier while gliding.
  const shiftX = (0.5 - glideT) * (glideT > 0 ? 6 : 0);
  loupeImg.style.transform = `scale(1.24) translateX(${shiftX.toFixed(1)}px)`;

  frames.forEach((card, i) => {
    card.dataset.active = i === activeIdx ? 'true' : 'false';
  });

  loupeBadge.textContent = `${active.code} · ${LOUPE_SCALE.toFixed(2)}×`;
  loupeIdEl.textContent = `${active.code} · ${LOUPE_SCALE.toFixed(2)}×`;
  titleEl.textContent = `${active.code} — ${active.title}`;
}

function tick(now) {
  render(now);
  requestAnimationFrame(tick);
}

new ResizeObserver(() => {
  measure();
  render(performance.now());
}).observe(sheet);

measure();
render(performance.now());
requestAnimationFrame(tick);
