/**
 * Chars pinball launch settle. The headline characters queue up, overlapped,
 * in a launch lane on the left. Pressing the plunger plays a timeline that
 * fires them one after another down the baseline: each accelerates, hops,
 * squashes against the right wall with a flash, then ricochets back with a
 * bounce ease into its own slot. A scoring readout counts up as they land.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LAUNCH_STAGGER = 0.14; // seconds between letters leaving the queue
const FLIGHT = 0.5; // seconds a letter takes to reach the wall
const RICOCHET = 0.72; // seconds the wall return takes, with bounce easing
const QUEUE_STEP_SHARE = 0.16; // queued letters overlap by this share of a letter
const QUEUE_MIN_STEP = 10; // smallest gap between queued letters, px
const QUEUE_FROM_LEFT = 10; // where the queue starts from the viewport edge, px
const HOP = 30; // pixels a letter lifts mid-flight
const SCORE_MAX = 148700; // what the readout counts to by the last landing
// ---------------------------------------------------------------------------------------------

const h1 = document.querySelector('[data-headline]');
const playfield = document.querySelector('.playfield');
const wall = document.querySelector('[data-wall]');
const flash = document.querySelector('[data-flash]');
const button = document.querySelector('[data-button]');
const scoreEl = document.querySelector('[data-score]');

const text = h1.textContent.trim();
h1.setAttribute('aria-label', text);
h1.textContent = '';
const chars = [];
for (const ch of text) {
  const span = document.createElement('span');
  span.className = 'ch';
  span.textContent = ch;
  span.setAttribute('aria-hidden', 'true');
  h1.appendChild(span);
  chars.push(span);
}

let tl = null;

function build() {
  const h1Rect = h1.getBoundingClientRect();
  const fieldLeft = playfield.getBoundingClientRect().left;
  const laneRect = document.querySelector('.lane').getBoundingClientRect();
  const laneRight = laneRect.right;

  // Park the wall a little beyond the last character's slot.
  const wallLeft = h1Rect.left + h1.offsetWidth + 26;
  wall.style.left = `${Math.round(wallLeft - fieldLeft)}px`;

  const score = { v: 0 };
  const charW = chars[0].offsetWidth;
  const step = Math.max(QUEUE_MIN_STEP, charW * QUEUE_STEP_SHARE);
  chars.forEach((ch, i) => {
    // The queue fans out from the viewport's left edge along the rail, tilted
    // and dimmed, waiting for the plunger.
    const queueX = QUEUE_FROM_LEFT + step * i - (h1Rect.left + ch.offsetLeft);
    gsap.set(ch, { x: queueX, y: 0, rotation: -8, opacity: 0.62, transformOrigin: '50% 100%' });
  });
  scoreEl.textContent = '000000000';

  tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });

  chars.forEach((ch, i) => {
    const t0 = 0.08 + i * LAUNCH_STAGGER;
    const overshoot = wallLeft - (h1Rect.left + ch.offsetLeft + ch.offsetWidth) - 2;
    const tImpact = t0 + FLIGHT;

    // Launch: accelerate down the baseline with a hop, brightening as it goes.
    tl.to(ch, { x: overshoot, duration: FLIGHT, ease: 'power3.in' }, t0);
    tl.to(ch, { y: -HOP, duration: FLIGHT * 0.5, ease: 'sine.out' }, t0);
    tl.to(ch, { y: 0, duration: FLIGHT * 0.5, ease: 'sine.in' }, t0 + FLIGHT * 0.5);
    tl.to(ch, { opacity: 1, duration: 0.12 }, t0);

    // Impact: wall flash and a squash against the baseline.
    tl.fromTo(flash, { opacity: 1 }, { opacity: 0, duration: 0.25, ease: 'power1.out', immediateRender: false }, tImpact);
    tl.to(ch, { scaleX: 0.7, duration: 0.05, ease: 'power2.out' }, tImpact);
    tl.to(ch, { scaleX: 1, duration: 0.22, ease: 'back.out(2.5)' }, tImpact + 0.05);

    // Ricochet: bounce back along the baseline into the character's own slot.
    tl.to(ch, { x: 0, duration: RICOCHET, ease: 'bounce.out' }, tImpact + 0.04);
    tl.to(ch, { rotation: 0, duration: RICOCHET * 0.5, ease: 'power2.out' }, tImpact + 0.04);
  });

  tl.to(
    score,
    {
      v: SCORE_MAX,
      duration: 2.3,
      ease: 'power2.out',
      onUpdate: () => {
        scoreEl.textContent = String(Math.round(score.v)).padStart(9, '0');
      },
    },
    0.1
  );
}

document.fonts.ready.then(build);

button.addEventListener('click', () => {
  if (!tl || tl.isActive()) return;
  tl.restart();
});

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const progress = tl ? tl.progress() : 0;
    if (tl) tl.kill();
    build();
    if (tl && progress < 1) tl.progress(progress).pause();
  }, 220);
});
