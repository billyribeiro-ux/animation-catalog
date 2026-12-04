/**
 * Velocity skew: the section pins and a scrubbed tween runs the strip horizontally,
 * while ScrollTrigger's velocity feeds a clamped skewX on every card. The skew decays
 * back to zero on its own tween, so cards lean while the strip moves fast and stand
 * upright when it rests.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the strip lags behind the scroll; short so jumps land fast
const MAX_SKEW = 16; // deg of skew at and above the fastest scroll
const SPEED_DIV = 320; // px/s of scroll velocity per degree of skew
const DECAY = 1.1; // seconds for the skew to ease back to zero
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-panel]');
const cards = gsap.utils.toArray('[data-card]');
const fill = document.querySelector('[data-fill]');
const speedReadout = document.querySelector('[data-speed]');

const travel = () => track.scrollWidth - window.innerWidth;
const clampSkew = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW);
const skewSetter = gsap.quickSetter(cards, 'skewX', 'deg');
const proxy = { skew: 0, speed: 0 };

gsap.to(track, {
  x: () => -travel(),
  ease: 'none',
  scrollTrigger: {
    trigger: stage,
    start: 'top top',
    end: () => `+=${travel()}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
      const lean = clampSkew(self.getVelocity() / -SPEED_DIV);
      // Only restart the decay when the new lean is stronger, so repeated scrolls
      // keep pushing the cards instead of restarting from zero.
      if (Math.abs(lean) > Math.abs(proxy.skew)) {
        proxy.skew = lean;
        gsap.to(proxy, {
          skew: 0,
          duration: DECAY,
          ease: 'power2.out',
          overwrite: true,
          onUpdate: () => skewSetter(proxy.skew),
        });
      }
    },
  },
});

// Velocity readout: a second trigger whose callback eases the shown number back down.
ScrollTrigger.create({
  trigger: stage,
  start: 'top top',
  end: () => `+=${travel()}`,
  onUpdate(self) {
    proxy.speed = Math.abs(self.getVelocity());
    gsap.to(proxy, {
      speed: 0,
      duration: 0.6,
      ease: 'power2.out',
      overwrite: true,
      onUpdate: () => {
        speedReadout.textContent = String(Math.round(proxy.speed)).padStart(4, '0');
      },
    });
  },
});
