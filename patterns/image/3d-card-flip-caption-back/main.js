/**
 * 3D card flip: clicking a framed photograph rotates it 180 degrees around Y in CSS 3D to
 * reveal a negative-sleeve metadata card on the back; clicking again returns it. A scale dip
 * sells the lift, and a ticking scan counter keeps the back face alive once it settles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 2.2; // seconds for the flip; long enough to stay mid-flight across captures
const DIP = 0.94; // scale the card dips to at the middle of the flip
const TICK_MS = 600; // how often the scan counter on the back increments
// ---------------------------------------------------------------------------------------------

const print = document.querySelector('[data-print]');
const inner = document.querySelector('[data-inner]');
const scan = document.querySelector('[data-scan]');

let flipped = false;

const flip = () => {
  flipped = !flipped;
  print.setAttribute('aria-pressed', String(flipped));
  gsap.killTweensOf(inner);
  gsap.to(inner, { rotationY: flipped ? 180 : 0, duration: FLIP, ease: 'power2.inOut' });
  gsap.to(inner, {
    scale: DIP,
    duration: FLIP / 2,
    yoyo: true,
    repeat: 1,
    ease: 'power2.inOut',
  });
};

print.addEventListener('click', flip);
print.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    flip();
  }
});

let scans = 2341;
setInterval(() => {
  scans += 3;
  scan.textContent = `SCN ${String(scans).padStart(6, '0')}`;
}, TICK_MS);

gsap.from(['.head', '.corner', '.foot'], {
  autoAlpha: 0,
  y: 16,
  duration: 0.9,
  stagger: 0.09,
  ease: 'power2.out',
  delay: 0.2,
});
