/**
 * Bracket enclose word cycle: square framing brackets measure each rotating keyword's pixel
 * width, smoothly expand outward while the previous term exits, and snap tight around the
 * incoming word as it settles into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['FORM', 'ARCHITECTURE', 'MOTION', 'TYPOGRAPHY', 'LIGHT'];
const TIGHT_PAD = 34; // horizontal gap between the enclosed word and each bracket
const OPEN_EXTRA = 52; // additional expansion on each side while swapping keywords
const CYCLE_SECONDS = 1.85; // total seconds per keyword transition and hold
// ---------------------------------------------------------------------------------------------

const leftBracket = document.querySelector('[data-left]');
const rightBracket = document.querySelector('[data-right]');
const viewport = document.querySelector('[data-viewport]');
const slotA = document.querySelector('[data-slot-a]');
const slotB = document.querySelector('[data-slot-b]');
const measureEl = document.querySelector('[data-measure]');
const counter = document.querySelector('[data-counter]');
const stateLabel = document.querySelector('[data-state]');
const spanLabel = document.querySelector('[data-span]');
const dotsWrap = document.querySelector('[data-dots]');

const dots = WORDS.map((_, index) => {
  const dot = document.createElement('span');
  dot.className = index === 0 ? 'dot is-active' : 'dot';
  dotsWrap.appendChild(dot);
  return dot;
});

let widths = WORDS.map(() => 240);
let maxWidth = 420;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOut = gsap.parseEase('power3.out');
const easeInOut = gsap.parseEase('power2.inOut');
const easeSnap = gsap.parseEase('back.out(1.75)');

function measureWords() {
  widths = WORDS.map((word) => {
    measureEl.textContent = word;
    return Math.ceil(measureEl.getBoundingClientRect().width);
  });
  maxWidth = Math.max(...widths) + (TIGHT_PAD + OPEN_EXTRA) * 2;
  viewport.style.width = `${maxWidth}px`;
}

const startTime = performance.now();

function render(now) {
  const elapsed = reduced ? 0 : (now - startTime) / 1000;
  // Offset slightly so the initial load begins opening into the first dramatic width expansion.
  const total = elapsed + 0.18;
  const stepIndex = Math.floor(total / CYCLE_SECONDS);
  const local = (total % CYCLE_SECONDS) / CYCLE_SECONDS;

  const currentIdx = stepIndex % WORDS.length;
  const nextIdx = (stepIndex + 1) % WORDS.length;
  const wCurrent = widths[currentIdx];
  const wNext = widths[nextIdx];
  const peakHalf = Math.max(wCurrent, wNext) * 0.5 + TIGHT_PAD + OPEN_EXTRA;
  const startHalf = wCurrent * 0.5 + TIGHT_PAD;
  const endHalf = wNext * 0.5 + TIGHT_PAD;

  let halfSpan = startHalf;
  let activeDot = currentIdx;
  let stateText = 'ENCLOSED';

  if (local < 0.24) {
    // Phase 1: hold briefly then breathe open outward.
    const t = easeInOut(local / 0.24);
    halfSpan = startHalf + (peakHalf - startHalf) * t;
    stateText = 'EXPANDING';

    slotA.textContent = WORDS[currentIdx];
    slotB.textContent = WORDS[nextIdx];
    gsap.set(slotA, { yPercent: -18 * t, opacity: 1 - t * 0.75, scale: 1 - 0.04 * t });
    gsap.set(slotB, { yPercent: 105, opacity: 0, scale: 0.94 });
  } else if (local < 0.52) {
    // Phase 2: brackets hold wide while the new keyword rolls crisply into center.
    const t = easeOut((local - 0.24) / 0.28);
    halfSpan = peakHalf;
    activeDot = nextIdx;
    stateText = 'SWAPPING';

    slotA.textContent = WORDS[currentIdx];
    slotB.textContent = WORDS[nextIdx];
    gsap.set(slotA, { yPercent: -18 - 88 * t, opacity: Math.max(0, 0.25 * (1 - t * 2)), scale: 0.94 });
    gsap.set(slotB, { yPercent: 105 * (1 - t), opacity: Math.min(1, t * 1.35), scale: 0.94 + 0.06 * t });
  } else if (local < 0.76) {
    // Phase 3: brackets snap tight to hug the incoming keyword's exact measured width.
    const t = easeSnap((local - 0.52) / 0.24);
    halfSpan = peakHalf + (endHalf - peakHalf) * t;
    activeDot = nextIdx;
    stateText = 'SNAPPING';

    slotA.textContent = WORDS[currentIdx];
    slotB.textContent = WORDS[nextIdx];
    gsap.set(slotA, { yPercent: -115, opacity: 0, scale: 0.94 });
    gsap.set(slotB, { yPercent: 0, opacity: 1, scale: 1 });
  } else {
    // Phase 4: clean settled hold on the enclosed keyword.
    halfSpan = endHalf;
    activeDot = nextIdx;
    stateText = 'ENCLOSED';

    slotA.textContent = WORDS[currentIdx];
    slotB.textContent = WORDS[nextIdx];
    gsap.set(slotA, { yPercent: -115, opacity: 0, scale: 0.94 });
    gsap.set(slotB, { yPercent: 0, opacity: 1, scale: 1 });
  }

  const bracketW = 24;
  leftBracket.style.transform = `translate3d(${(-halfSpan - bracketW).toFixed(2)}px, 0, 0)`;
  rightBracket.style.transform = `translate3d(${(halfSpan + bracketW).toFixed(2)}px, 0, 0)`;

  counter.textContent = `${String(activeDot + 1).padStart(2, '0')} / ${String(WORDS.length).padStart(2, '0')}`;
  stateLabel.textContent = stateText;
  spanLabel.textContent = `SPAN ${Math.round(halfSpan * 2)}PX`;
  dots.forEach((dot, idx) => dot.classList.toggle('is-active', idx === activeDot));
}

document.fonts.ready.then(() => {
  measureWords();
  render(performance.now());
  gsap.ticker.add(() => render(performance.now()));
});

window.addEventListener('resize', measureWords);
