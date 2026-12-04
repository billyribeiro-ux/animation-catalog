/**
 * Context badge cursor: a small pill trails the pointer a step behind, and its label changes
 * with a quick roll-in wherever the pointer enters a new [data-zone] region of the page.
 * Outside any zone the badge fades out. Hit-testing uses elementFromPoint each move.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 16; // exponential follow rate toward the pointer
const OFF_X = 22; // px right of the pointer
const OFF_Y = 24; // px below the pointer
// ---------------------------------------------------------------------------------------------

const badge = document.querySelector('[data-badge]');
const pill = document.querySelector('[data-badge-pill]');
const text = document.querySelector('[data-badge-text]');

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: pointer.x, y: pointer.y };
let current = null;
let shown = false;

gsap.set(badge, { opacity: 0 });
gsap.set(pill, { scale: 0.9 });

function setZone(zone) {
  const next = zone ? zone.dataset.zone : null;
  if (next === current) return;
  current = next;
  if (next) {
    text.textContent = next;
    gsap.fromTo(text, { yPercent: 80 }, { yPercent: 0, duration: 0.26, ease: 'power3.out' });
  }
  const wantShown = Boolean(next);
  if (wantShown !== shown) {
    shown = wantShown;
    gsap.to(badge, {
      opacity: shown ? 1 : 0,
      duration: 0.22,
      ease: 'power2.out',
      overwrite: 'auto',
    });
    gsap.to(pill, {
      scale: shown ? 1 : 0.9,
      duration: 0.25,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }
}

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  const hit = document.elementFromPoint(pointer.x, pointer.y);
  setZone(hit ? hit.closest('[data-zone]') : null);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  const a = 1 - Math.exp(-FOLLOW * dt);
  pos.x += (pointer.x - pos.x) * a;
  pos.y += (pointer.y - pos.y) * a;
  badge.style.transform = `translate3d(${pos.x + OFF_X}px, ${pos.y + OFF_Y}px, 0)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
