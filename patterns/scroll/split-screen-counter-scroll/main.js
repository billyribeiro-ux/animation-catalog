/**
 * Split-screen counter-scroll: left narrative column translates upward while the reversed right
 * plate column translates downward across the same scrubbed ScrollTrigger progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds both counter-scrolling columns lag behind scroll
const IMAGE_PARALLAX = 8; // percent vertical counter-shift inside each plate frame
// ---------------------------------------------------------------------------------------------

const leftStack = document.querySelector('[data-left]');
const rightStack = document.querySelector('[data-right]');
const plateImgs = gsap.utils.toArray('[data-plate-img]');
const progressLabel = document.querySelector('[data-progress]');
const seamNum = document.querySelector('[data-seam-num]');

const count = leftStack.children.length;
const travelPercent = ((count - 1) / count) * 100;

// Set starting positions before building the scrubbed timeline so scroll 0 renders Pair 01 cleanly.
gsap.set(leftStack, { yPercent: 0 });
gsap.set(rightStack, { yPercent: -travelPercent });
gsap.set(plateImgs, { yPercent: -IMAGE_PARALLAX });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const idx = Math.min(count, Math.max(1, Math.round(self.progress * (count - 1)) + 1));
      const pad = String(idx).padStart(2, '0');
      progressLabel.textContent = `PAIR ${pad} / 0${count}`;
      seamNum.textContent = pad;
    },
  },
});

tl.to(leftStack, { yPercent: -travelPercent }, 0)
  .to(rightStack, { yPercent: 0 }, 0)
  .to(plateImgs, { yPercent: IMAGE_PARALLAX }, 0);
