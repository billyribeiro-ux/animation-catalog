/**
 * Dots orbit loader: six dots sit on two rings, alternating inner and outer. On every beat they
 * all step one place around the circle while swapping rings, so neighbouring dots cross paths
 * and trade places, then rest, then set off again.
 *
 * Position is computed from one ever-running counter: the beat index says which place a dot is
 * heading for and which ring it started on, and the eased fraction inside the beat says how far
 * it has got. Nothing is mutated on a repeat, so the loop cannot drift or flicker at the seam.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BEAT = 1; // seconds for the dots to travel to their next places
const PAUSE = 0.3; // seconds they rest before setting off again
const EASE = 'power3.inOut'; // travel curve
const SLOTS = 6; // places around the circle; with six, one step turns the pattern onto itself
const OUTER = 74; // pixels from the centre of the outer ring of places
const INNER = 46; // pixels from the centre of the inner ring of places
// ---------------------------------------------------------------------------------------------

const dots = gsap.utils.toArray('[data-dot]');
const ease = gsap.parseEase(EASE);
const step = 360 / SLOTS;
const places = dots.map((_, index) => ({ slot: index, outer: index % 2 === 0 }));
const travel = { beats: 0 };

const render = () => {
  const beat = Math.floor(travel.beats);
  const progress = ease(Math.min(1, ((travel.beats - beat) * (BEAT + PAUSE)) / BEAT));
  places.forEach((place, index) => {
    // Each dot swaps rings on every beat, so on an odd beat it starts on the other one.
    const fromOuter = (beat % 2 === 0) === place.outer;
    const radius = (fromOuter ? OUTER : INNER) + (fromOuter ? INNER - OUTER : OUTER - INNER) * progress;
    const angle = ((place.slot + beat + progress) * step * Math.PI) / 180;
    gsap.set(dots[index], { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  });
};

gsap.to(travel, { beats: 1000, duration: 1000 * (BEAT + PAUSE), ease: 'none', onUpdate: render });
render();
