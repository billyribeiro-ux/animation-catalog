/**
 * Scroll-velocity-coupled marquee. A ScrollTrigger watches the window scroll and feeds its
 * instantaneous velocity into a decaying reservoir; a ticker turns that reservoir into two
 * things — extra travel speed and a skewX shear — and eases both back as the reservoir
 * empties. The band keeps a base pace, so the coupling always reads as a change of tempo,
 * never as a start from rest.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 110;          // px/s the band travels at rest
const VELOCITY_PER_BOOST = 1600; // scroll px/s of ScrollTrigger velocity per boost unit
const MAX_BOOST = 4;             // boost units the reservoir can hold
const SPEED_PER_BOOST = 1.6;     // extra speed multiples per boost unit
const MAX_SKEW = 14;             // degrees of shear at one boost unit or more
const VEL_TAU = 0.8;             // seconds for the reservoir to decay to 37%
const SMOOTH = 0.22;             // seconds of smoothing on speed and skew
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const velocityOut = document.querySelector('[data-velocity]');
const multOut = document.querySelector('[data-mult]');
const fill = document.querySelector('[data-fill]');

let reservoir = 0; // decaying copy of the last ScrollTrigger velocity, px/s
let boost = 0;     // smoothed 0..MAX_BOOST
let skew = 0;      // smoothed degrees
let offset = 0;    // px the track has travelled (negative)
let half = 1;      // one group width in px

const measure = () => {
  half = track.scrollWidth / 2 || 1;
};
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

ScrollTrigger.create({
  trigger: '[data-track-spacer]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    reservoir = Math.max(reservoir, Math.min(Math.abs(self.getVelocity()), 24000));
    gsap.set(fill, { scaleX: self.progress });
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min(deltaMS, 100) / 1000;
  reservoir *= Math.exp(-dt / VEL_TAU);
  const target = Math.min(MAX_BOOST, reservoir / VELOCITY_PER_BOOST);
  const k = 1 - Math.exp(-dt / SMOOTH);
  boost += (target - boost) * k;
  skew += (MAX_SKEW * Math.min(1, target) - skew) * k;
  offset -= BASE_SPEED * (1 + boost * SPEED_PER_BOOST) * dt;
  const x = ((offset % half) + half) % half - half;
  track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
  velocityOut.textContent = String(Math.round(reservoir)).padStart(4, '0');
  multOut.textContent = (1 + boost * SPEED_PER_BOOST).toFixed(1);
});
