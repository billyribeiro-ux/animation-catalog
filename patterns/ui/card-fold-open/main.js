/**
 * Card fold open: a hinged lower panel unfolds along its top crease in 3D perspective,
 * with dynamic crease shading and staggered detail reveal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.7; // seconds for the hinge to unfold completely
const CLOSED_ANGLE = -105; // degrees the lower leaf starts folded behind the cover
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-fold-trigger]');
const cardTop = document.querySelector('[data-fold-card]');
const flapWrap = document.querySelector('[data-flap-wrap]');
const flap = document.querySelector('[data-flap]');
const shade = document.querySelector('[data-shade]');
const details = gsap.utils.toArray('[data-detail]');

let isOpen = false;
let anim = null;

gsap.set(flapWrap, { height: 0 });
gsap.set(flap, { rotateX: CLOSED_ANGLE, opacity: 0 });
gsap.set(shade, { opacity: 1 });
gsap.set(details, { y: 12, opacity: 0 });

function toggle() {
  if (anim) anim.kill();
  isOpen = !isOpen;
  trigger.textContent = isOpen ? 'Fold closed' : 'Unfold details';

  const targetHeight = flap.offsetHeight;
  anim = gsap.timeline({ defaults: { ease: EASE } });

  if (isOpen) {
    anim
      .to(flapWrap, { height: targetHeight, duration: DURATION * 0.85 }, 0)
      .to(flap, { rotateX: 0, opacity: 1, duration: DURATION }, 0)
      .to(shade, { opacity: 0, duration: DURATION * 0.9 }, 0.1)
      .to(details, { y: 0, opacity: 1, duration: 0.65, stagger: 0.12, ease: 'power2.out' }, DURATION * 0.45);
  } else {
    anim
      .to(details, { y: 10, opacity: 0, duration: 0.35, stagger: 0.05 }, 0)
      .to(shade, { opacity: 1, duration: DURATION * 0.6 }, 0.1)
      .to(flap, { rotateX: CLOSED_ANGLE, opacity: 0, duration: DURATION * 0.75 }, 0.1)
      .to(flapWrap, { height: 0, duration: DURATION * 0.7 }, 0.18);
  }
}

trigger.addEventListener('click', toggle);
cardTop.addEventListener('click', toggle);
