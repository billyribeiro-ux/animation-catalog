/**
 * Stories-style slideshow: a row of segmented progress bars fills across the top, one
 * segment timing each full-bleed editorial slide, while captions rise and the photographs
 * dissolve under a slow Ken Burns drift. Everything is a pure function of one clock, so
 * the loop restarts and seeks without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 3.6; // seconds each slide holds the screen
const CROSS = 0.7; // seconds of dissolve into the next slide
const KEN_FROM = 1.08; // Ken Burns scale when a slide arrives
const KEN_GROW = 0.07; // extra scale the slide drifts to while it holds
const PAN = 2.4; // horizontal drift across the hold, in percent
const RISE = 26; // px the caption block rises as it enters
const HOLD_IN = 0.35; // seconds after a slide arrives before its caption enters
const ENTER = 0.7; // seconds the caption takes to enter
const EXIT_LEAD = 0.6; // seconds before the swap when the caption leaves
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const fills = [...document.querySelectorAll('[data-bars] i')];
const entries = [...document.querySelectorAll('[data-entry]')];
const counter = document.querySelector('[data-count]');
const N = slides.length;
const TOTAL = SLIDE * N;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - (1 - v) ** 3;
const easeIn = (v) => v * v * v;

function frame(now) {
  const time = (now / 1000) % TOTAL;
  const idx = Math.floor(time / SLIDE);
  const local = time - idx * SLIDE;
  const next = (idx + 1) % N;
  const dissolve = clamp01((local - (SLIDE - CROSS)) / CROSS);

  slides.forEach((slide, i) => {
    const img = slide.firstElementChild;
    let opacity = 0;
    let scale = KEN_FROM;
    let pan = -PAN / 2;
    if (i === idx) {
      opacity = 1;
      const p = local / SLIDE;
      scale = KEN_FROM + KEN_GROW * p;
      pan = -PAN / 2 + PAN * p;
    } else if (i === next && dissolve > 0) {
      opacity = dissolve;
    }
    slide.style.opacity = opacity.toFixed(3);
    slide.style.zIndex = i === next && dissolve > 0 ? '2' : i === idx ? '1' : '0';
    img.style.transform = `scale(${scale.toFixed(4)}) translate(${pan.toFixed(3)}%, 0)`;
  });

  fills.forEach((fill, i) => {
    const v = i < idx ? 1 : i === idx ? clamp01(local / SLIDE) : 0;
    fill.style.transform = `scaleX(${v.toFixed(4)})`;
  });

  const enter = easeOut(clamp01((local - HOLD_IN) / ENTER));
  const exit = easeIn(clamp01((local - (SLIDE - EXIT_LEAD)) / EXIT_LEAD));
  entries.forEach((entry, i) => {
    if (i !== idx) {
      entry.style.opacity = '0';
      return;
    }
    entry.style.opacity = (enter * (1 - exit)).toFixed(3);
    entry.style.transform = `translateY(${((1 - enter) * RISE - exit * RISE * 0.6).toFixed(2)}px)`;
  });
  counter.textContent = String(idx + 1).padStart(2, '0');
}

function tick(now) {
  frame(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
