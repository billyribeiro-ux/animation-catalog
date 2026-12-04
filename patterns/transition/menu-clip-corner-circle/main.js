/**
 * Circular clip-path bloom menu.
 *
 * The menu overlay is clipped to a circle pinned to the toggle button's centre. Opening grows
 * the radius from zero to the distance from that point to the farthest viewport corner, so the
 * circle always covers the screen no matter where the button sits. The radius is driven by a
 * plain proxy object and written into the clip-path each frame, which keeps the geometry exact
 * and the animation cheap. Links rise out of masks while the bloom is still spreading; closing
 * sucks the circle back into the button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BLOOM_DURATION = 1.9; // seconds the circle takes to fill the viewport
const BLOOM_EASE = 'power3.inOut';
const RADIUS_PAD = 40; // extra pixels past the farthest corner
const LINK_START = 0.42; // fraction of the bloom before links rise
const LINK_DURATION = 0.75;
const LINK_STAGGER = 0.08;
const CLOSE_DURATION = 0.85; // seconds the circle takes to shrink back
// ---------------------------------------------------------------------------------------------

const overlay = document.querySelector('[data-bloom]');
const content = document.querySelector('[data-bloom-content]');
const links = gsap.utils.toArray('.bloom-link');
const thumb = overlay.querySelector('.bloom-thumb');
const toggle = document.querySelector('[data-bloom-toggle]');
const radius = { r: 0 };
let cx = 0;
let cy = 0;
let maxR = 0;
let open = false;
let tl = null;

function measure() {
  const rect = toggle.getBoundingClientRect();
  cx = rect.left + rect.width / 2;
  cy = rect.top + rect.height / 2;
  maxR =
    Math.max(
      Math.hypot(cx, cy),
      Math.hypot(window.innerWidth - cx, cy),
      Math.hypot(cx, window.innerHeight - cy),
      Math.hypot(window.innerWidth - cx, window.innerHeight - cy)
    ) + RADIUS_PAD;
}

function applyClip() {
  gsap.set(overlay, { clipPath: `circle(${radius.r}px at ${cx}px ${cy}px)` });
}

gsap.set(links, { yPercent: 112 });
gsap.set([overlay.querySelector('.bloom-top'), overlay.querySelector('.bloom-foot')], { autoAlpha: 0 });
gsap.set(thumb, { autoAlpha: 0, y: 20 });
measure();
applyClip();

function bloomOpen() {
  if (tl) tl.kill();
  measure();
  radius.r = 0;
  applyClip();
  overlay.classList.add('is-open');
  tl = gsap.timeline();
  tl.to(radius, { r: maxR, duration: BLOOM_DURATION, ease: BLOOM_EASE, onUpdate: applyClip }, 0)
    .to(links, { yPercent: 0, duration: LINK_DURATION, ease: 'power4.out', stagger: LINK_STAGGER }, BLOOM_DURATION * LINK_START)
    .to(overlay.querySelector('.bloom-top'), { autoAlpha: 1, duration: 0.5 }, BLOOM_DURATION * LINK_START)
    .to(overlay.querySelector('.bloom-foot'), { autoAlpha: 1, duration: 0.5 }, BLOOM_DURATION * LINK_START + 0.15)
    .to(thumb, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out' }, BLOOM_DURATION * LINK_START + 0.25);
}

function bloomClose() {
  if (tl) tl.kill();
  tl = gsap.timeline({
    onComplete() {
      overlay.classList.remove('is-open');
      gsap.set(links, { yPercent: 112 });
      gsap.set([overlay.querySelector('.bloom-top'), overlay.querySelector('.bloom-foot'), thumb], { autoAlpha: 0 });
      gsap.set(thumb, { y: 20 });
    },
  });
  tl.to(content, { autoAlpha: 0, duration: 0.28, ease: 'power2.in' }, 0)
    .to(radius, { r: 0, duration: CLOSE_DURATION, ease: 'power3.in', onUpdate: applyClip }, 0.1)
    .set(content, { autoAlpha: 1 });
}

toggle.addEventListener('click', () => {
  open = !open;
  toggle.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open);
  if (open) bloomOpen();
  else bloomClose();
});

window.addEventListener('resize', () => {
  if (!open) return;
  measure();
  radius.r = maxR;
  applyClip();
});
