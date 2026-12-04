/**
 * The active-tab underline behaves like an elastic band: it first stretches across the
 * gap toward the clicked tab, then snaps to the tab's exact width with an elastic
 * overshoot and a visible wobble. The stretch and the snap are two tweens on the same
 * bar, so direction and distance are read straight off the layout.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH = 0.5; // seconds the band spends stretching across the gap
const SNAP = 1.25; // seconds the elastic snap takes, wobble included
const WOBBLE = 0.55; // elastic firmness; smaller is springier
const CROSSFADE = 0.9; // seconds for the content swap beneath the bar
// ---------------------------------------------------------------------------------------------

const tabs = [...document.querySelectorAll('.tab')];
const bar = document.querySelector('.indicator');
const panels = tabs.map((tab) => document.querySelector(`[data-panel="${tab.dataset.tab}"]`));
let current = 0;
let busy = false;
let bandTween = null;

function place(index) {
  const tab = tabs[index];
  gsap.set(bar, { x: tab.offsetLeft, width: tab.offsetWidth });
}

function moveBand(next) {
  const a = tabs[current];
  const b = tabs[next];
  const left = Math.min(a.offsetLeft, b.offsetLeft);
  const right = Math.max(a.offsetLeft + a.offsetWidth, b.offsetLeft + b.offsetWidth);
  if (bandTween) bandTween.kill();
  bandTween = gsap
    .timeline()
    .to(bar, { x: left, width: right - left, duration: STRETCH, ease: 'power3.in' })
    .to(bar, { x: b.offsetLeft, width: b.offsetWidth, duration: SNAP, ease: `elastic.out(1, ${WOBBLE})` });
}

function select(next) {
  if (next === current || busy) return;
  busy = true;
  const out = panels[current];
  const inn = panels[next];
  current = next;
  tabs.forEach((tab, index) => tab.classList.toggle('is-active', index === next));

  moveBand(next);
  gsap.to(out, { autoAlpha: 0, y: -14, duration: CROSSFADE * 0.5, ease: 'power2.in' });
  gsap.fromTo(
    inn,
    { autoAlpha: 0, y: 22 },
    {
      autoAlpha: 1,
      y: 0,
      duration: CROSSFADE,
      delay: CROSSFADE * 0.4,
      ease: 'power2.out',
      onComplete: () => {
        busy = false;
      },
    }
  );
}

document.fonts.ready.then(() => place(0));
window.addEventListener('resize', () => {
  if (bandTween) bandTween.kill();
  place(current);
});
tabs.forEach((tab, index) => tab.addEventListener('click', () => select(index)));
