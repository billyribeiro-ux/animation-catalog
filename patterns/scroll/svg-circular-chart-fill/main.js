/**
 * Circular chart fill. Three donut gauges sweep their arcs from 0% to their target
 * percentages as the metrics section scrolls into view. Each arc is an SVG circle with
 * pathLength="100", so the whole technique is one stroke-dasharray tween per gauge
 * ("0 100" -> "92 100"), paired with a counting number in the dial's centre and staggered
 * so the rings sweep one after another.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.16;     // seconds between gauges
const ARC_DURATION = 1.5; // seconds an arc takes to sweep to its target
const START = 'top 74%';  // when the metrics section begins filling
// -----------------------------------------------------------------------------------------------

const metrics = document.querySelector('[data-metrics]');
const gauges = [...metrics.querySelectorAll('[data-gauge]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gauges.forEach((gauge) => {
    gauge.querySelector('.arc').style.strokeDasharray = `${parseFloat(gauge.dataset.pct)} 100`;
    gauge.querySelector('[data-num]').textContent = gauge.dataset.pct;
  });
} else {
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: metrics, start: START, once: true },
  });

  gauges.forEach((gauge, i) => {
    const arc = gauge.querySelector('.arc');
    const num = gauge.querySelector('[data-num]');
    const pct = parseFloat(gauge.dataset.pct);
    const counter = { v: 0 };
    const at = i * STAGGER;

    timeline
      .to(arc, { strokeDasharray: `${pct} 100`, duration: ARC_DURATION, ease: 'power2.inOut' }, at)
      .to(
        counter,
        {
          v: pct,
          duration: ARC_DURATION,
          ease: 'power2.inOut',
          onUpdate() {
            num.textContent = String(Math.round(counter.v));
          },
        },
        at
      );
  });
}
