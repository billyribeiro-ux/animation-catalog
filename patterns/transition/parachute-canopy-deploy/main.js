/**
 * Parachute canopy deploy. A striped canopy unfurls segment by segment from the top edge,
 * suspension lines fan out beneath it, and the incoming page drifts down as a parcel card
 * that sways on the lines, lands softly at centre and dissolves into the full view. The
 * payload is positioned with GSAP percentages so its whole flight stays transform-only.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SEGS = 6;           // canopy segments across the top
const LINES = 7;          // suspension lines in the fan
const DROP_SPREAD = 26;   // degrees the outer lines spread from vertical
const SWAY = 22;          // px of pendulum drift while the parcel descends
// ---------------------------------------------------------------------------------------------

const air = document.querySelector('[data-air]');
const dim = document.querySelector('[data-dim]');
const viewb = document.querySelector('[data-viewb]');
const pay = document.querySelector('[data-pay]');
const vbEls = [...document.querySelectorAll('[data-vb]')];
const btn = document.querySelector('[data-drop]');

const segCols = ['#b3392f', '#f2e8d8', '#2e4a7a'];
const segHeights = [12, 14.5, 16, 16, 14.5, 12]; // vh, arc profile
const segs = [];
const lines = [];
for (let i = 0; i < SEGS; i++) {
  const s = document.createElement('div');
  s.className = 'seg';
  s.style.left = (i * (100 / SEGS) + 0.3) + '%';
  s.style.width = (100 / SEGS - 0.6) + '%';
  s.style.height = segHeights[i % segHeights.length] + 'vh';
  s.style.background = segCols[i % segCols.length];
  air.appendChild(s);
  segs.push(s);
}
for (let i = 0; i < LINES; i++) {
  const l = document.createElement('div');
  l.className = 'cline';
  const share = i / (LINES - 1);
  l.style.left = (24 + share * 52) + '%';
  l.style.transform = `rotate(${(share - 0.5) * 2 * DROP_SPREAD}deg)`;
  air.appendChild(l);
  lines.push(l);
}

gsap.set(segs, { scaleY: 0, transformOrigin: '50% 0%' });
gsap.set(lines, { scaleY: 0, transformOrigin: '50% 0%' });
gsap.set(pay, { xPercent: -50, yPercent: -230, rotation: -3 });
gsap.set(viewb, { autoAlpha: 0 });

let playing = false;
const tl = gsap.timeline({
  paused: true,
  onComplete: () => {
    playing = false;
    btn.textContent = 'Drop again';
  },
});
tl
  .to(dim, { opacity: 0.45, duration: 0.4, ease: 'power1.out' }, 0.05)
  .to(segs, { scaleY: 1, duration: 0.5, stagger: 0.06, ease: 'back.out(1.6)' }, 0.12)
  .to(lines, { scaleY: 1, duration: 0.35, stagger: 0.03, ease: 'power2.out' }, 0.5)
  .to(pay, { yPercent: -50, rotation: 0, duration: 1.55, ease: 'power1.out' }, 0.55)
  .to(pay, { x: SWAY, duration: 0.6, yoyo: true, repeat: 2, ease: 'sine.inOut' }, 0.7)
  .to(pay, { scale: 1.04, duration: 0.16, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 1.98)
  .to(viewb, { autoAlpha: 1, duration: 0.35, ease: 'none' }, 2.3)
  .to(pay, { autoAlpha: 0, scale: 1.09, duration: 0.4, ease: 'power1.in' }, 2.3)
  .to(air, { y: -window.innerHeight * 0.42, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, 2.3)
  .to(dim, { opacity: 0, duration: 0.4, ease: 'power1.out' }, 2.3);

btn.addEventListener('click', () => {
  if (playing) return;
  playing = true;
  tl.play(0);
});
