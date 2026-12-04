/**
 * Copy button swap. Both labels live in a stacked reel behind a one-line clip window; a
 * click rolls the reel up so "Copy" slides out and "Copied ✓" slides in while the button
 * tweens to the new width. A hairline drains along the bottom edge to show how long the
 * confirmation lingers, a shine sweeps the button, then the reel rolls back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP = 0.5;   // seconds each vertical roll takes
const HOLD = 2.6;   // seconds the confirmation stays before rolling back
const LINE = 18;    // px height of one label line
const PAD = 28;     // button padding plus border around the label width
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('.copy-btn');
const reel = document.querySelector('[data-reel]');
const drain = document.querySelector('[data-drain]');
const shine = document.querySelector('[data-shine]');
const labels = [...document.querySelectorAll('[data-label]')];

const shineTween = gsap.fromTo(
  shine,
  { x: -60 },
  { x: 200, duration: 1.15, ease: 'none', repeat: -1, paused: true },
);

let widths = [52, 78];
function measure() {
  const holder = document.createElement('span');
  holder.className = 'measure';
  holder.setAttribute('aria-hidden', 'true');
  document.body.appendChild(holder);
  widths = labels.map((label) => {
    holder.textContent = label.textContent;
    return holder.offsetWidth + PAD;
  });
  holder.remove();
  gsap.set(btn, { width: widths[0] });
}
measure();
document.fonts.ready.then(measure);

let busy = false;
btn.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  try {
    navigator.clipboard?.writeText('npm create atlas@latest')?.catch(() => {});
  } catch {
    /* clipboard is a courtesy here; the swap is the pattern */
  }
  shineTween.restart();
  gsap
    .timeline({
      onComplete() {
        shineTween.pause();
        gsap.set(shine, { opacity: 0 });
        busy = false;
      },
    })
    .to(reel, { y: -LINE, duration: SWAP, ease: 'power3.inOut' }, 0)
    .to(btn, { width: widths[1], duration: SWAP, ease: 'power3.inOut' }, 0)
    .fromTo(drain, { scaleX: 1, opacity: 1 }, { scaleX: 0, duration: HOLD, ease: 'none' }, SWAP)
    .set(shine, { opacity: 1 }, SWAP)
    .to(reel, { y: 0, duration: SWAP, ease: 'power3.inOut' }, SWAP + HOLD)
    .to(btn, { width: widths[0], duration: SWAP, ease: 'power3.inOut' }, SWAP + HOLD)
    .set(drain, { opacity: 0 }, SWAP + HOLD);
});
