/**
 * Spike-mark landing. The plywood deck keeps its bare tape spike marks; on one click the next
 * page's plaques and picture panels fly in from every side, each decelerating onto its own
 * mark with a clunk — a squash on impact, a dust puff and a flash on the tape. One click
 * plays the pass; a second control strikes the set back to the bare deck.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIGHTS = {
  plaque: { at: 0.3, fly: 0.62, from: { x: -760, y: -40, r: -7 } },
  panela: { at: 0.44, fly: 0.72, from: { x: 860, y: -60, r: 6 } },
  lede: { at: 0.5, fly: 0.76, from: { x: -520, y: 300, r: 5 } },
  panelb: { at: 0.72, fly: 0.72, from: { x: 120, y: -800, r: -6 } },
  chip: { at: 0.82, fly: 0.64, from: { x: 300, y: 240, r: 8 } },
};
const IMPACT_SQUASH = 0.16; // extra scaleY a piece carries at the instant it lands
const MARK_FLASH = 0.42;    // seconds the spike mark glows after its piece lands
// -----------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');

gsap.set(viewB, { autoAlpha: 0 });

const tl = gsap.timeline({ paused: true });
tl.to(viewA, { autoAlpha: 0, y: -26, duration: 0.32, ease: 'power2.in' }, 0.1);

for (const [name, flight] of Object.entries(FLIGHTS)) {
  const piece = document.querySelector(`[data-piece="${name}"]`);
  const mark = document.querySelector(`[data-mark="${name}"]`);
  const land = flight.at + flight.fly;
  tl.fromTo(
    piece,
    { x: flight.from.x, y: flight.from.y, rotation: flight.from.r },
    { x: 0, y: 0, rotation: 0, duration: flight.fly, ease: 'power2.in' },
    flight.at
  );
  tl.fromTo(
    piece,
    { scaleY: 1 + IMPACT_SQUASH, scaleX: 1 - IMPACT_SQUASH / 2 },
    { scaleY: 1, scaleX: 1, duration: 0.3, ease: 'power2.out' },
    land
  );
  tl.to(mark.querySelector('.glow'), { opacity: 0.85, duration: 0.05, ease: 'none' }, land);
  tl.to(
    mark.querySelector('.glow'),
    { opacity: 0, scale: 1.6, duration: MARK_FLASH - 0.05, ease: 'power1.out' },
    land + 0.05
  );
  tl.to(mark.querySelector('.puff'), { opacity: 0.5, duration: 0.04, ease: 'none' }, land);
  tl.to(
    mark.querySelector('.puff'),
    { opacity: 0, scale: 1.5, duration: 0.42, ease: 'power1.out' },
    land + 0.04
  );
}
tl.fromTo('[data-back]', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 1.5);

document.querySelector('[data-go]').addEventListener('click', () => {
  gsap.set(viewB, { autoAlpha: 1 });
  tl.play(0);
});
document.querySelector('[data-back]').addEventListener('click', () => tl.pause(0));
