/**
 * Timeline with horizontal dots. Vertical scroll scrubs a playhead from left to right along
 * a horizontal chronology pinned in a sticky stage. When the playhead reaches a milestone
 * its dot fills, a stem grows toward the year card and the card pops into place, alternating
 * above and below the axis; passed milestones stay, so the end of the scroll shows the whole
 * history laid out.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the playhead lags behind the scroll
const ACCENT = '#c14b21'; // colour a milestone dot fills with once passed
const POP = 0.035; // share of the timeline a year card takes to pop in
// ---------------------------------------------------------------------------------------------

const axis = document.querySelector('.axis');
const playhead = document.querySelector('.playhead');
const milestones = gsap.utils.toArray('.milestone');
const fractions = milestones.map((m) => parseFloat(m.dataset.f));
const yearLabel = document.querySelector('[data-year]');
const countLabel = document.querySelector('[data-count]');

gsap.set(playhead, { xPercent: -50, yPercent: -50 });

// Starting states: stems collapsed, cards pocketed, dots hollow.
milestones.forEach((m) => {
  const up = m.classList.contains('up');
  gsap.set(m.querySelector('.stem'), { scaleY: 0, transformOrigin: up ? '50% 100%' : '50% 0%' });
  gsap.set(m.querySelector('.card'), { autoAlpha: 0, y: up ? 12 : -12, scale: 0.85 });
});

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      let index = 0;
      fractions.forEach((f, i) => {
        if (self.progress >= f - 0.004) index = i;
      });
      yearLabel.textContent = milestones[index].dataset.year;
      countLabel.textContent = `${index + 1} / ${milestones.length}`;
    },
  },
});

// The playhead crosses the axis once, ease none: its position IS the chronology's time.
timeline.to(playhead, { x: () => axis.clientWidth, duration: 1 }, 0);

milestones.forEach((m, i) => {
  const at = fractions[i];
  timeline.to(m.querySelector('.stem'), { scaleY: 1, duration: 0.02, ease: 'power2.out' }, at - 0.012);
  timeline.to(
    m.querySelector('.card'),
    { autoAlpha: 1, y: 0, scale: 1, duration: POP, ease: 'back.out(1.7)' },
    at - 0.01
  );
  timeline.to(m.querySelector('.dot'), { backgroundColor: ACCENT, borderColor: ACCENT, scale: 1.3, duration: 0.012 }, at - 0.004);
  timeline.to(m.querySelector('.dot'), { scale: 1, duration: 0.03, ease: 'power2.out' }, at + 0.008);
});
