/**
 * Velocity marquee. Each band drifts at a constant base speed; a page-wide ScrollTrigger
 * turns the scroll velocity into a signed boost that is added to that speed, so flicking
 * down slings the ribbons forward, flicking up reverses them, and the boost decays back to
 * the ambient drift once the page rests. Each row is two identical sequences, so the offset
 * can wrap by one sequence width without a visible seam.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 70;      // px/s of ambient drift when the page is still
const BOOST_GAIN = 0.8;     // fraction of the scroll velocity added to the band speed
const BOOST_MAX = 2600;     // px/s ceiling for the boost
const TIME_CONSTANT = 0.55; // seconds for the boost to fall back to ambient
const RISE = 12;            // how quickly the boost takes on the raw velocity
// ---------------------------------------------------------------------------------------------

const bands = gsap.utils.toArray('[data-band]').map((row) => ({
  row,
  dir: Number(row.dataset.band) || 1,
  x: 0,
}));

const boost = { target: 0, value: 0 };

ScrollTrigger.create({
  onUpdate(self) {
    boost.target = gsap.utils.clamp(-BOOST_MAX, BOOST_MAX, self.getVelocity() * BOOST_GAIN);
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min((deltaMS || 16.7) / 1000, 0.25);
  boost.value += (boost.target - boost.value) * (1 - Math.exp(-dt * RISE));
  boost.target *= Math.exp(-dt / TIME_CONSTANT);
  bands.forEach((band) => {
    const w = band.row.scrollWidth / 2;
    if (!w) return;
    band.x -= (band.dir * BASE_SPEED + boost.value) * dt;
    band.x = ((band.x % w) + w) % w - w; // keep the offset inside one sequence
    band.row.style.transform = `translate3d(${band.x.toFixed(2)}px, 0, 0)`;
  });
});
