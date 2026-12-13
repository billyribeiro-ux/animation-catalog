/**
 * Marionette bar string lift. On click a wooden control bar descends from above the
 * proscenium, three strings unreel from it and hook the outgoing page's headline, copy
 * block and image panel; a short hoist carries bar, strings and strung page up and out of
 * the frame while the incoming page drops into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR_REST = 140; // px the control bar rests below the top edge
const PARK = -130; // px the bar sits above the frame before the pass
const STRING_ANCHORS = [0.3, 0.72, 0.5]; // fraction across each puppet its string hooks
const HOOK_AT = 0.56; // timeline second the strings catch
const LIFT_AT = 0.82; // timeline second the hoist starts
const LIFT_LEAD = 126; // px risen by the gentle first pull (the "strung aloft" beat)
const LIFT_TOTAL = 740; // px risen altogether
const DROP_AT = 1.62; // timeline second the new page starts dropping in
// -----------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const puppets = [...document.querySelectorAll('[data-puppet]')];
const drops = [...document.querySelectorAll('[data-drop]')];
const strings = [];

gsap.set(drops, { autoAlpha: 0, y: -72 });
gsap.set(bar, { y: PARK });

function buildRig() {
  strings.forEach((s) => s.remove());
  strings.length = 0;
  const xs = puppets.map((el, i) => {
    const r = el.getBoundingClientRect();
    return r.left + r.width * STRING_ANCHORS[i];
  });
  const left = Math.min(...xs) - 90;
  gsap.set(bar, { x: left, width: Math.max(...xs) - left + 90 });
  puppets.forEach((el, i) => {
    const top = el.getBoundingClientRect().top;
    const s = document.createElement('div');
    s.className = 'string';
    s.style.left = `${xs[i] - left}px`;
    s.style.height = `${Math.max(48, top - (BAR_REST + 16))}px`;
    gsap.set(s, { scaleY: 0 });
    bar.appendChild(s);
    strings.push(s);
  });
}
buildRig();

const tl = gsap.timeline({ paused: true });
tl
  // the bar descends and the strings unreel to their anchors
  .to(bar, { y: BAR_REST, duration: 0.6, ease: 'power3.out' }, 0)
  .to(strings, { scaleY: 1, duration: 0.22, ease: 'power1.out', stagger: 0.06 }, 0.4)
  // each catch gives its puppet a small jolt
  .to(puppets, { y: -12, duration: 0.12, ease: 'sine.inOut', yoyo: true, repeat: 1, stagger: 0.05 }, HOOK_AT)
  // gentle first pull — the page hangs strung from the bar — then the hoist clears the stage
  .to(bar, { y: BAR_REST - LIFT_LEAD, duration: 0.4, ease: 'sine.inOut' }, LIFT_AT)
  .to(puppets, { y: -LIFT_LEAD, duration: 0.4, ease: 'sine.inOut' }, LIFT_AT)
  .to(puppets, { rotation: (i, el) => parseFloat(el.dataset.tilt), duration: 0.55, ease: 'sine.inOut' }, LIFT_AT + 0.05)
  .to(bar, { y: BAR_REST - LIFT_TOTAL, duration: 0.68, ease: 'power2.in' }, LIFT_AT + 0.4)
  .to(puppets, { y: -LIFT_TOTAL, duration: 0.68, ease: 'power2.in' }, LIFT_AT + 0.4)
  .to([bar, puppets, strings], { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, 1.38)
  // the new page drops into its marks
  .to(drops, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power3.out', stagger: 0.03 }, DROP_AT);

document.querySelector('.trigger').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('.return').addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0.99) tl.reverse();
});
window.addEventListener('resize', () => {
  if (!tl.isActive() && tl.progress() === 0) buildRig();
});
