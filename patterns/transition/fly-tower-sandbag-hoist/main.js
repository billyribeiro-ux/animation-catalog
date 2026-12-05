/**
 * Fly-tower hoist transition, staged like theatre rigging. The old page is a painted flat on
 * its batten: when the whistle sounds it flies up into the tower while the new page rises
 * through the trap below, the two crossing mid-frame with a 6vh seam of dark stage between
 * them, like the trap slot. Counterweight sandbags ride their own rope lines down as the flat
 * rises — rope, bag and dash-run are one coupled SVG group per line, so nothing can fall
 * behind — and the up-haul lines live inside the old flat and fly out with it. The hoist is
 * near-linear so the crossing stays on view from about 0.8s to 1.2s and the pass settles at
 * about 1.5s.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOIST = 1.05;        // seconds the flats travel; the crossing fills the middle of the pass
const START_AT = 0.45;     // beat before the whistle
const FLY = 106;           // how far each flat travels, in % of its own height
const BAG_DROP = 0.45;     // sandbag fall, in viewport heights (stays in frame while falling)
const BAGS_AT = 0.25;      // seconds in, when the counterweights are cut loose
const BAGS_TIME = 1.1;     // seconds the bags take to run out; everything lands near 1.5s
// ---------------------------------------------------------------------------------------------

gsap.set('.flat-b', { yPercent: FLY });

const tl = gsap.timeline({ paused: true });
tl.to('.flat-a', { yPercent: -FLY, duration: HOIST, ease: 'none' }, START_AT)
  .to('.flat-b', { yPercent: 0, duration: HOIST, ease: 'none' }, START_AT)
  // Counterweights: the bags slide down their fall lines and the dashed ropes run with them.
  .to('[data-bag]', { y: () => window.innerHeight * BAG_DROP, duration: BAGS_TIME, ease: 'power2.in', stagger: 0.05 }, BAGS_AT)
  .to('[data-fall-rope]', { attr: { 'stroke-dashoffset': () => -window.innerHeight * BAG_DROP }, duration: BAGS_TIME, ease: 'power2.in', stagger: 0.05 }, BAGS_AT);

let hoisted = false;
function toggle() {
  if (hoisted) tl.reverse();
  else tl.play();
  hoisted = !hoisted;
}

// The target button lives on the first flat; the way-back button on the second flat uses its
// own class so ".play" always resolves to the visible, in-view trigger.
document.querySelectorAll('.play, .play-back').forEach((button) => button.addEventListener('click', toggle));
