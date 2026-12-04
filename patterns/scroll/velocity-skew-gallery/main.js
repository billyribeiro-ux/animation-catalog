/**
 * Velocity skew. A page-wide ScrollTrigger watches the scroll velocity and feeds every
 * gallery card a skewY that grows with the speed of the gesture; a ticker then eases the
 * shear back to flat, so a fast flick bends the column and any stop lets it settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_SKEW = 10;        // degrees of shear at the fastest flicks
const GAIN = 380;           // px/s of scroll velocity per degree; lower is touchier
const TIME_CONSTANT = 0.6;  // seconds for the skew to fall back toward flat
const RISE = 16;            // how quickly the skew takes on the raw velocity
// ---------------------------------------------------------------------------------------------

const cards = gsap.utils.toArray('.card');
const readout = document.querySelector('[data-vel]');
const state = { target: 0, skew: 0 };

ScrollTrigger.create({
  onUpdate(self) {
    const v = self.getVelocity();
    state.target = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, -v / GAIN);
    readout.textContent = String(Math.min(9999, Math.round(Math.abs(v)))).padStart(4, '0');
  },
});

gsap.ticker.add((time, deltaMS) => {
  const dt = Math.min((deltaMS || 16.7) / 1000, 0.25);
  state.target *= Math.exp(-dt / TIME_CONSTANT);
  state.skew += (state.target - state.skew) * (1 - Math.exp(-dt * RISE));
  gsap.set(cards, { skewY: state.skew });
});
