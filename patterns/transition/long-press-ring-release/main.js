/**
 * Long-press ring release. Holding the button fills a progress ring driven by its own clock
 * while a percentage counts up; releasing before full unwinds the ring, releasing at full
 * fires a circular wipe into the confirmation view. The ring is advanced in a rAF loop so
 * the fill can be interrupted at any point.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL = 1.35; // seconds of hold to reach full
const UNWIND = 0.5; // seconds for an interrupted hold to fall back to zero
const FULL_AT = 0.995; // progress that counts as "at full"
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-hold]');
const ring = document.querySelector('[data-ring]');
const pctEl = document.querySelector('[data-pct]');
const labelEl = document.querySelector('[data-label]');
const halo = document.querySelector('[data-halo]');
const sent = document.querySelector('[data-sent]');
const timeEl = document.querySelector('[data-time]');
const recallBtn = document.querySelector('[data-recall]');

const R = 100; // ring radius in the viewBox
const CIRC = 2 * Math.PI * R; // real dash circumference (pathLength normalises to 100)
const dashScale = 100 / CIRC;

const state = { progress: 0 };
let holding = false;
let fired = false;
let wipeCenter = [0, 0];
let shownPct = -1;

btn.addEventListener('pointerdown', (e) => {
  if (fired) return;
  btn.setPointerCapture(e.pointerId);
  holding = true;
  btn.classList.remove('is-full');
  labelEl.textContent = 'keep holding\u2026';
});
btn.addEventListener('pointerup', (e) => {
  if (e.pointerId !== undefined && holding === false) return;
  endHold();
});
btn.addEventListener('pointercancel', () => endHold());

function endHold() {
  if (!holding) return;
  holding = false;
  btn.classList.remove('is-full');
  if (state.progress >= FULL_AT) fire();
  else if (state.progress > 0.04) {
    labelEl.textContent = 'cancelled \u2014 hold longer';
    gsap.fromTo(
      btn,
      { x: 0 },
      { keyframes: { x: [-7, 6, -3, 0] }, duration: 0.36, ease: 'power1.inOut' }
    );
  } else {
    labelEl.textContent = 'hold to send';
  }
}

function fire() {
  fired = true;
  labelEl.textContent = 'sending\u2026';
  const b = btn.getBoundingClientRect();
  wipeCenter = [b.left + b.width / 2, b.top + b.height / 2];
  const radius = Math.hypot(
    Math.max(wipeCenter[0], window.innerWidth - wipeCenter[0]),
    Math.max(wipeCenter[1], window.innerHeight - wipeCenter[1])
  ) + 60;
  const now = new Date();
  timeEl.textContent = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')} ${now.getHours() < 12 ? 'am' : 'pm'}`;
  sent.style.display = 'block';
  gsap
    .timeline()
    .fromTo(
      sent,
      { clipPath: `circle(0px at ${wipeCenter[0]}px ${wipeCenter[1]}px)` },
      { clipPath: `circle(${radius.toFixed(0)}px at ${wipeCenter[0]}px ${wipeCenter[1]}px)`, duration: 0.95, ease: 'power3.inOut' }
    )
    .fromTo(
      ['.sent .kicker', '.sent h2', '.sent-meta', '.recall'],
      { autoAlpha: 0, y: 26 },
      { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: 'power3.out' },
      0.4
    );
}

recallBtn.addEventListener('click', () => {
  gsap.to(sent, {
    clipPath: `circle(0px at ${wipeCenter[0]}px ${wipeCenter[1]}px)`,
    duration: 0.7,
    ease: 'power3.inOut',
    onComplete: () => {
      sent.style.display = 'none';
      fired = false;
      state.progress = 0;
      holding = false;
      btn.classList.remove('is-full');
      labelEl.textContent = 'hold to send';
    },
  });
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (fired) {
    requestAnimationFrame(frame);
    return;
  }
  if (holding) state.progress = Math.min(1, state.progress + dt / FILL);
  else state.progress = Math.max(0, state.progress - dt / UNWIND);

  const p = state.progress;
  ring.style.strokeDashoffset = String(100 - p * 100);
  halo.style.opacity = (p * 0.9).toFixed(2);
  btn.style.transform = `scale(${(1 + p * 0.05).toFixed(3)})`;
  const pct = Math.round(p * 100);
  if (pct !== shownPct) {
    shownPct = pct;
    pctEl.textContent = String(pct);
  }
  if (p >= 1) {
    btn.classList.add('is-full');
    if (!holding) labelEl.textContent = 'release to fire';
  } else if (p < 0.04 && !holding) {
    btn.classList.remove('is-full');
    labelEl.textContent = 'hold to send';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
