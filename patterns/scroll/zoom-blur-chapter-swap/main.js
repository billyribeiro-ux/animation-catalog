/**
 * Zoom blur chapter swap: pinned chapter headlines zoom gently forward toward the viewer
 * while picking up depth-of-field blur and crossfading cleanly into the next focused chapter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the rack-focus transition lags behind scroll
const ZOOM_OUT_SCALE = 1.42; // forward zoom scale as a chapter exits past the focal plane
const ZOOM_IN_SCALE = 0.78; // starting scale of an incoming chapter in the background plane
const MAX_BLUR_PX = 12; // maximum depth-of-field blur radius in pixels
const DRIFT_OUT_Y = -68; // upward px drift as an outgoing chapter zooms toward the lens
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-chapter]');
const markers = gsap.utils.toArray('[data-marker]');
const backdrop = document.querySelector('[data-backdrop]');
const focalEl = document.querySelector('[data-focal]');
const progressEl = document.querySelector('[data-progress]');

function renderChapters(progress) {
  const u = progress * (chapters.length - 1);
  const nearest = Math.round(u);

  chapters.forEach((chapter, index) => {
    const delta = u - index;
    let scale = 1;
    let blur = 0;
    let opacity = 1;
    let y = 0;

    if (delta > 0) {
      // Outgoing chapter zooms gently forward and picks up foreground depth-of-field blur.
      const t = gsap.utils.clamp(0, 1, delta / 1.04);
      scale = 1 + t * (ZOOM_OUT_SCALE - 1);
      blur = t * MAX_BLUR_PX;
      opacity = Math.pow(1 - t, 1.15);
      y = t * DRIFT_OUT_Y;
    } else if (delta < 0) {
      // Incoming chapter emerges from behind the focal plane and sharpens quickly.
      const t = gsap.utils.clamp(0, 1, -delta / 0.74);
      scale = 1 - t * (1 - ZOOM_IN_SCALE);
      blur = t * t * (MAX_BLUR_PX * 0.9);
      opacity = Math.pow(1 - t, 1.25);
      y = t * 34;
    }

    gsap.set(chapter, {
      scale,
      y,
      opacity,
      zIndex: delta > 0 ? 3 : 2,
    });
    chapter.style.filter = blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : 'none';
  });

  gsap.set(backdrop, { scale: 1 + progress * 0.16 });
  markers.forEach((el, i) => el.classList.toggle('active', i === nearest));

  const meters = (1.2 + progress * 10.8).toFixed(1);
  focalEl.textContent = progress > 0.95 ? 'FOCAL PLANE ∞ · f/1.4' : `FOCAL PLANE ${meters}m · f/1.4`;
  progressEl.textContent = `RACK FOCUS · ${String(Math.round(progress * 100)).padStart(2, '0')}%`;
}

renderChapters(0);

const focus = { progress: 0 };
gsap.to(focus, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderChapters(focus.progress);
  },
});
