/**
 * containerAnimation. One scrubbed tween moves the whole track sideways while the section is
 * pinned. That tween is handed to the ScrollTriggers inside each panel as `containerAnimation`, so
 * they measure their trigger's position along the horizontal run instead of the page's vertical
 * scroll: images drift inside their frames and captions rise into place as their panel comes in.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the track lags behind the scroll
const DRIFT = 12; // % of its own width each image travels inside its frame while its panel is on screen
const ZOOM = 1.3; // image scale that leaves room for the drift
const CAPTION_START = 'left 85%'; // panel's left edge here: the caption begins to rise in
const CAPTION_END = 'left 55%'; // panel's left edge here: the caption has arrived
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-show]');
const run = document.querySelector('[data-run]');
const panels = gsap.utils.toArray('[data-panel]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const amount = () => run.scrollWidth - window.innerWidth;

// The horizontal run. ease: none is required: the inner triggers read positions off this tween.
const horizontal = gsap.to(run, {
  x: () => -amount(),
  ease: 'none',
  scrollTrigger: {
    trigger: section,
    start: 'top top',
    end: () => `+=${amount()}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    anticipatePin: 1,
    onUpdate(self) {
      const center = window.innerWidth / 2 - gsap.getProperty(run, 'x');
      const index = Math.max(0, panels.findIndex((panel) => center < panel.offsetLeft + panel.offsetWidth));
      readout.textContent = String(index + 1).padStart(2, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

panels.forEach((panel) => {
  const image = panel.querySelector('.frame img');
  if (image) {
    // Inner parallax: scrubbed across the whole time the panel is crossing the viewport.
    gsap.fromTo(
      image,
      { xPercent: -DRIFT, scale: ZOOM },
      {
        xPercent: DRIFT,
        scale: ZOOM,
        ease: 'none',
        scrollTrigger: {
          trigger: panel,
          containerAnimation: horizontal,
          start: 'left right',
          end: 'right left',
          scrub: true,
        },
      },
    );
  }

  const caption = panel.querySelector('.cap');
  if (caption) {
    // Scrubbed reveal: the caption rises into place as the panel's left edge travels between the two
    // lines and sinks back when it retreats. A scrubbed trigger reads its state from the position
    // alone, so the panel that is already on screen when the page loads is simply shown. (A
    // toggleActions trigger would not fire for it: container triggers skip the post-refresh update.)
    gsap.fromTo(
      [...caption.children],
      { y: 40, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        ease: 'none',
        stagger: 0.08,
        scrollTrigger: {
          trigger: panel,
          containerAnimation: horizontal,
          start: CAPTION_START,
          end: CAPTION_END,
          scrub: true,
        },
      },
    );
  }
});
