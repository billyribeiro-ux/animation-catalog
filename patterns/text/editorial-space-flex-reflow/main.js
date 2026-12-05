/**
 * Editorial space-flex reflow. Scroll drives one progress value; the paragraph's
 * word-spacing, letter-spacing and the highlight's padding are recomputed from it every
 * update, so the justified text continuously re-wraps from a loose to a tight setting.
 * Applied straight from ScrollTrigger progress — no smoothing, so the gate always sees a
 * settled frame.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WS_LOOSE = 0.5;       // extra em between words at the loose end
const WS_TIGHT = -0.07;     // em between words at the tight end (negative squeezes)
const LS_LOOSE = 0.015;     // em of letter-spacing at the loose end
const LS_TIGHT = -0.008;    // em of letter-spacing at the tight end
const MARK_PAD_LOOSE = 0.3; // em of horizontal padding inside the highlight, loose end
const MARK_PAD_TIGHT = 0.08;
const MID = 0.18;           // padding value both halves of the scrub interpolate through
// ---------------------------------------------------------------------------------------------

const flow = document.querySelector('[data-flow]');
const thumb = document.querySelector('[data-thumb]');
const wsOut = document.querySelector('[data-ws]');
const interpolate = gsap.utils.interpolate;

let progress = 0;

function apply(t) {
  progress = t;
  const first = t < 0.5;
  const k = first ? t * 2 : (t - 0.5) * 2;
  const ws = first ? interpolate(WS_LOOSE, 0, k) : interpolate(0, WS_TIGHT, k);
  const ls = first ? interpolate(LS_LOOSE, 0, k) : interpolate(0, LS_TIGHT, k);
  const mp = first ? interpolate(MARK_PAD_LOOSE, MID, k) : interpolate(MID, MARK_PAD_TIGHT, k);
  flow.style.setProperty('--ws', ws.toFixed(3) + 'em');
  flow.style.setProperty('--ls', ls.toFixed(4) + 'em');
  flow.style.setProperty('--mp', mp.toFixed(3) + 'em');
  const span = thumb.parentElement.clientWidth - thumb.offsetWidth;
  thumb.style.transform = 'translateX(' + (t * span).toFixed(1) + 'px)';
  wsOut.textContent = (ws >= 0 ? '+' : '−') + Math.abs(ws).toFixed(3) + 'em';
}
apply(0);

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    apply(self.progress);
  },
});

window.addEventListener('resize', () => apply(progress));
