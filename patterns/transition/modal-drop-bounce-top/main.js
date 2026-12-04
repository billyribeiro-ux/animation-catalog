/**
 * Drop-bounce dialog. The dialog free-falls from above the viewport with an accelerating
 * ease, squashes on impact (scaleY down, scaleX out, anchored to its top edge), then settles
 * on an elastic spring while the blurred backdrop fades in behind it. Rows stagger in as it
 * settles and a deploy log keeps appending lines, so the open dialog stays alive.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 0.95;      // seconds of free fall from above the viewport
const SQUASH = 0.11;    // seconds of impact squash
const SETTLE = 0.85;    // seconds of elastic settle after the bounce
const LOG_EVERY = 0.85; // seconds between deploy log lines
// ---------------------------------------------------------------------------------------------

const dialog = document.querySelector('[data-dialog]');
const backdrop = document.querySelector('[data-backdrop]');
const logEl = document.querySelector('[data-log]');
const rows = gsap.utils.toArray('[data-reveal]');

const LINES = [
  'resolving 214 modules … ok',
  'layer cache warm — 82% reused',
  'running smoke suite · 1,204 specs',
  'canary at 5% — error budget clear',
  'promoting canary to 50% of edge',
  'edge traffic at 100% — stable',
  'release 2.4.1 live in 12.4s',
  'previous build retained as rollback',
];

let busy = false;
let timer = null;
let lineIndex = 0;

function addLine() {
  const div = document.createElement('div');
  div.textContent = `› ${LINES[lineIndex++ % LINES.length]}`;
  logEl.appendChild(div);
  gsap.from(div, { y: 9, autoAlpha: 0, duration: 0.3, ease: 'power2.out' });
  while (logEl.children.length > 5) logEl.firstElementChild.remove();
}

function deploy() {
  if (busy) return;
  busy = true;
  lineIndex = 0;
  logEl.innerHTML = '';
  gsap.set(dialog, {
    autoAlpha: 1,
    y: -(window.innerHeight + 140),
    scaleX: 1,
    scaleY: 1,
    transformOrigin: '50% 0%',
  });
  gsap.set(rows, { autoAlpha: 1, y: 0 });
  gsap
    .timeline()
    .to(backdrop, { autoAlpha: 1, duration: 0.45, ease: 'power1.out' }, 0)
    .to(dialog, { y: 0, duration: DROP, ease: 'power3.in' }, 0.05)
    .to(dialog, { scaleY: 0.93, scaleX: 1.045, duration: SQUASH, ease: 'power2.out' })
    .to(dialog, { scaleY: 1, scaleX: 1, duration: SETTLE, ease: 'elastic.out(1.1, 0.44)' })
    .fromTo(rows, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, stagger: 0.09, ease: 'power2.out' }, DROP * 0.85)
    .add(() => {
      addLine();
      timer = setInterval(addLine, LOG_EVERY * 1000);
    }, DROP + 0.3);
}

function dismiss() {
  if (!busy) return;
  busy = false;
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  gsap.to(backdrop, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' });
  gsap.to(dialog, {
    y: -(window.innerHeight + 140),
    duration: 0.5,
    ease: 'power3.in',
    onComplete: () => gsap.set(dialog, { autoAlpha: 0 }),
  });
}

document.querySelector('[data-deploy]').addEventListener('click', deploy);
document.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', dismiss));
backdrop.addEventListener('click', dismiss);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') dismiss();
});
