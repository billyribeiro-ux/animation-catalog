/**
 * Kinetic word swap slide: cycles a bold statement's highlighted keyword inside a rounded pill
 * frame, sliding the outgoing word cleanly left-out and the incoming word right-in while
 * smoothly interpolating the pill width on a pure wall-clock cycle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['effortless', 'tactile', 'immediate', 'coherent', 'luminous'];
const HOLD_SEC = 0.55; // seconds each settled keyword holds before sliding out
const SLIDE_SEC = 0.95; // seconds the left-out / right-in swap takes
const TRAVEL_PCT = 112; // horizontal slide travel percentage across the clipped pill
const WARMUP_SEC = 0.78; // starting clock offset so the initial view is already lively
// ---------------------------------------------------------------------------------------------

const pill = document.querySelector('[data-pill]');
const slotOut = document.querySelector('[data-out]');
const slotIn = document.querySelector('[data-in]');
const sizer = document.querySelector('[data-sizer]');
const counterEl = document.querySelector('[data-counter]');
const indexStrip = document.querySelector('[data-index-strip]');

const STEP_SEC = HOLD_SEC + SLIDE_SEC;
let widths = WORDS.map(() => 360);

const indexItems = WORDS.map((word, idx) => {
  const span = document.createElement('span');
  span.className = 'index-item';
  span.textContent = `${String(idx + 1).padStart(2, '0')} ${word}`;
  indexStrip.appendChild(span);
  return span;
});

function measureWords() {
  widths = WORDS.map((word) => {
    sizer.textContent = word;
    return Math.ceil(sizer.getBoundingClientRect().width);
  });
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

let lastIdx = -1;
let lastNext = -1;

function render(now) {
  const t = now / 1000 + WARMUP_SEC;
  const stepCount = Math.floor(t / STEP_SEC);
  const idx = stepCount % WORDS.length;
  const nextIdx = (idx + 1) % WORDS.length;
  const local = t - stepCount * STEP_SEC;

  if (idx !== lastIdx || nextIdx !== lastNext) {
    slotOut.textContent = WORDS[idx];
    slotIn.textContent = WORDS[nextIdx];
    lastIdx = idx;
    lastNext = nextIdx;
  }

  let progress = 0;
  if (local > HOLD_SEC) {
    progress = easeInOutCubic(Math.min(1, (local - HOLD_SEC) / SLIDE_SEC));
  }

  const activeIndex = progress > 0.5 ? nextIdx : idx;
  counterEl.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(WORDS.length).padStart(2, '0')}`;
  indexItems.forEach((el, i) => el.classList.toggle('active', i === activeIndex));

  const w = widths[idx] + (widths[nextIdx] - widths[idx]) * progress;
  pill.style.width = `${w.toFixed(1)}px`;

  const outX = -progress * TRAVEL_PCT;
  const inX = (1 - progress) * TRAVEL_PCT;
  slotOut.style.transform = `translate3d(${outX.toFixed(2)}%, 0, 0)`;
  slotOut.style.opacity = String(Math.max(0, 1 - progress * 1.15).toFixed(3));
  slotIn.style.transform = `translate3d(${inX.toFixed(2)}%, 0, 0)`;
  slotIn.style.opacity = String(Math.min(1, progress * 1.25).toFixed(3));

  requestAnimationFrame(render);
}

window.addEventListener('resize', measureWords);

document.fonts.ready.then(() => {
  measureWords();
  requestAnimationFrame(render);
});
