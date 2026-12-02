/**
 * Rotate on scroll. Every photograph gets one ScrollTrigger that spans its whole journey through
 * the viewport: from its top edge entering at the bottom to its bottom edge leaving at the top.
 * Rotation is derived from that single progress, so the picture leans one way as it enters, is
 * perfectly upright while it crosses the middle, and leans the other way as it leaves. The right
 * column mirrors the left, which makes the staggered page read as a wave settling into place.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 14; // degrees an image leans when it enters at the bottom or leaves at the top
const HOLD = 0.2; // share of the journey, centred on the viewport middle, spent perfectly upright
// ---------------------------------------------------------------------------------------------

const clamp = gsap.utils.clamp(0, 1);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  document.querySelectorAll('.look').forEach((look, index) => {
    const setTilt = gsap.quickSetter(look.querySelector('.card'), 'rotation', 'deg');
    const side = index % 2 ? -1 : 1; // the right column leans the opposite way

    const render = (self) => {
      // 0 while the picture is crossing the middle, rising to 1 at either edge of the journey.
      const edge = clamp((Math.abs(self.progress - 0.5) - HOLD / 2) / (0.5 - HOLD / 2));
      setTilt(side * TILT * edge * (self.progress < 0.5 ? -1 : 1));
    };

    ScrollTrigger.create({ trigger: look, start: 'top bottom', end: 'bottom top', onRefresh: render, onUpdate: render });
  });
}
