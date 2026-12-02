/**
 * Scale to centre. Each rule scales up, brightens and sharpens as its own centre approaches
 * the middle of the viewport, then shrinks back as it leaves. One scrubbed timeline per rule
 * maps the rule's journey from the bottom edge to the top edge onto that curve.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the scale lags behind the scroll
const MIN_SCALE = 0.48; // scale of a rule whose centre is at the top or bottom edge
const MIN_ALPHA = 0.2; // opacity of a rule at the edges
const BLUR = 4; // pixels of blur at the edges; the centred rule is always sharp
// ---------------------------------------------------------------------------------------------

const rules = [...document.querySelectorAll('.rule')];
const current = document.querySelector('[data-current]');
const edge = `blur(${BLUR}px)`;

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  rules.forEach((rule, index) => {
    gsap
      .timeline({
        scrollTrigger: { trigger: rule, start: 'top bottom', end: 'bottom top', scrub: SCRUB, invalidateOnRefresh: true },
      })
      .fromTo(rule, { scale: MIN_SCALE, autoAlpha: MIN_ALPHA, filter: edge }, { scale: 1, autoAlpha: 1, filter: 'blur(0px)', ease: 'power2.out', duration: 0.5 })
      .to(rule, { scale: MIN_SCALE, autoAlpha: MIN_ALPHA, filter: edge, ease: 'power2.in', duration: 0.5 });

    // The rule that straddles the focal line is the one the readout counts.
    ScrollTrigger.create({
      trigger: rule,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle(self) {
        if (self.isActive) current.textContent = String(index + 1).padStart(2, '0');
      },
    });
  });
}
