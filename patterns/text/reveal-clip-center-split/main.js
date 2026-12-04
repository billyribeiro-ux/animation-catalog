/**
 * Center split reveal. Each display headline starts clamped shut on its own
 * vertical centerline with a clip-path inset, then expands outward — left and
 * right — as its act scrolls through the viewport. A hairline seam sits on the
 * centerline while the clip is still narrow and fades as the type opens.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the clip lags behind the scroll
const START = 'top 94%'; // act position where the headline begins opening
const END = 'top 38%'; // act position where the headline is fully open
const CLIP_CLOSED = 'inset(0% 50.5% 0% 50.5%)'; // collapsed to the vertical centerline
const CLIP_OPEN = 'inset(-3% -1% -3% -1%)'; // fully open, with a little bleed for ascenders
const SCALE_FROM = 1.045; // slight scale the headline relaxes from as it opens
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('section.act').forEach((act) => {
  const head = act.querySelector('[data-split]');
  const seam = act.querySelector('.seam');

  if (reduced) {
    gsap.set(head, { clipPath: CLIP_OPEN });
    return;
  }

  // One timeline per act, its whole duration driven by the scroll between START and END.
  const timeline = gsap.timeline({
    scrollTrigger: { trigger: act, start: START, end: END, scrub: SCRUB },
  });
  timeline
    .fromTo(
      head,
      { clipPath: CLIP_CLOSED, scale: SCALE_FROM },
      { clipPath: CLIP_OPEN, scale: 1, ease: 'none', duration: 1 },
      0
    )
    .fromTo(seam, { opacity: 0.5 }, { opacity: 0, ease: 'power1.in', duration: 1 }, 0);
});
