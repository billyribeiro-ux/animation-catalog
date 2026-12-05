/**
 * Hologram modal projection. Two light cones throw up from floor emitters while the dialog
 * flickers through opacity and focus steps — like a hologram locking on — before settling
 * sharp. Dismissal collapses the cones and lets the image decay.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CONE_RISE = 0.85; // seconds for the cones to reach full height
const FLICKER_AT = 0.3; // seconds into the timeline where the dialog starts materialising
const FOCUS_HOLD = 1.1; // seconds after flicker where the cones dim to their resting glow
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-project]');
const holo = document.querySelector('[data-holo]');
const scan = document.querySelector('[data-scan]');
const closeBtn = document.querySelector('[data-close]');
const cones = [...document.querySelectorAll('[data-cone]')];
const pads = [...document.querySelectorAll('[data-pad]')];

let open = false;
let busy = false;
let ambient = [];

gsap.set(holo, { xPercent: -50, yPercent: -50, autoAlpha: 0, y: 26, scale: 0.96, filter: 'blur(16px)' });
gsap.set(cones, { transformOrigin: '50% 100%' });

btn.addEventListener('click', () => {
  if (busy || open) return;
  busy = true;
  project();
});

closeBtn.addEventListener('click', () => {
  if (busy || !open) return;
  busy = true;
  dismiss();
});

function project() {
  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
      open = true;
      ambient = [
        gsap.to(holo, { y: '+=7', duration: 2.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
        gsap.to(cones, { opacity: '+=0.1', duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
      ];
    },
  });
  tl.fromTo(pads, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.18, stagger: 0.08, ease: 'power1.out' }, 0)
    .fromTo(cones, { scaleY: 0 }, { scaleY: 1, duration: CONE_RISE, ease: 'power2.out' }, 0.05)
    .to(
      cones,
      {
        keyframes: [
          { opacity: 0.9, duration: 0.12 },
          { opacity: 0.35, duration: 0.1 },
          { opacity: 1, duration: 0.14 },
          { opacity: 0.5, duration: 0.12 },
          { opacity: 0.85, duration: 0.2 },
        ],
      },
      0.15
    )
    .to(
      holo,
      {
        keyframes: [
          { autoAlpha: 0.5, filter: 'blur(9px)', y: 14, scale: 0.978, duration: 0.3 },
          { autoAlpha: 0.16, filter: 'blur(14px)', duration: 0.2 },
          { autoAlpha: 0.72, filter: 'blur(4px)', y: 5, scale: 0.99, duration: 0.26 },
          { autoAlpha: 0.38, filter: 'blur(7px)', duration: 0.16 },
          { autoAlpha: 1, filter: 'blur(0px)', y: 0, scale: 1, duration: 0.44, ease: 'power2.out' },
        ],
        ease: 'none',
      },
      FLICKER_AT
    )
    .fromTo(scan, { opacity: 0.55 }, { opacity: 0.16, duration: 1.2, ease: 'power1.out' }, 0.5)
    .to(cones, { opacity: 0.38, duration: FOCUS_HOLD, ease: 'sine.inOut' }, FLICKER_AT + 1.1)
    .to(pads, { autoAlpha: 0.75, duration: 0.6 }, FLICKER_AT + 1.1);
}

function dismiss() {
  ambient.forEach((t) => t.kill());
  ambient = [];
  gsap
    .timeline({
      onComplete: () => {
        open = false;
        busy = false;
        gsap.set(holo, { autoAlpha: 0, y: 26, scale: 0.96, filter: 'blur(16px)' });
        gsap.set(cones, { scaleY: 0, opacity: 0 });
        gsap.set(pads, { autoAlpha: 0 });
        gsap.set(scan, { opacity: 0 });
      },
    })
    .to(holo, { autoAlpha: 0, filter: 'blur(12px)', y: 18, scale: 0.97, duration: 0.4, ease: 'power2.in' }, 0)
    .to(cones, { scaleY: 0, opacity: 0, duration: 0.5, ease: 'power3.in' }, 0.05)
    .to(pads, { autoAlpha: 0, duration: 0.3 }, 0.2);
}
