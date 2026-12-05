/**
 * A git branch graph draws itself as you scroll: each lane line is revealed along its
 * length by a scrubbed ScrollTrigger timeline, commit dots pop when the drawing line
 * reaches them, and the log entries arrive in chronological order alongside.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the draw lags behind the scroll
const POP_DURATION = 0.055; // dot pop, on the 0-1 scrub scale
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('.graph');
const paths = ['#p-main', '#p-rel', '#p-spike'].map((id) => document.querySelector(id));
const dots = gsap.utils.toArray('.lanes [data-t]');
const entries = gsap.utils.toArray('.entry');

const build = () => {
  // Reveal each lane along its own length.
  paths.forEach((p) => {
    const len = p.getTotalLength();
    p.style.strokeDasharray = String(len);
    p.style.strokeDashoffset = String(len);
  });
  dots.forEach((d) => gsap.set(d, { scale: 0, svgOrigin: `${d.getAttribute('cx')} ${d.getAttribute('cy')}` }));
  gsap.set(entries, { autoAlpha: 0, y: 18 });

  // One timeline spanning 0-1; the main line runs the full length, branches start and
  // end where the main line passes their fork and merge points.
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: section, start: 'top 80%', end: 'bottom bottom', scrub: SCRUB },
  });
  tl.to(paths[0], { strokeDashoffset: 0, duration: 1 }, 0)
    .to(paths[1], { strokeDashoffset: 0, duration: 0.625 }, 0.125)
    .to(paths[2], { strokeDashoffset: 0, duration: 0.25 }, 0.75);
  dots.forEach((d) => tl.to(d, { scale: 1, duration: POP_DURATION, ease: 'back.out(2.4)' }, Number(d.dataset.t)));
  entries.forEach((e) => tl.to(e, { autoAlpha: 1, y: 0, duration: 0.07, ease: 'power2.out' }, Number(e.dataset.t)));
};

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  paths.forEach((p) => {
    p.style.strokeDasharray = '';
    p.style.strokeDashoffset = '';
  });
  gsap.set(dots, { scale: 1 });
  gsap.set(entries, { autoAlpha: 1, y: 0 });
} else {
  build();
}
