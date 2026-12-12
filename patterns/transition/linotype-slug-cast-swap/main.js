/**
 * Linotype slug-cast page transition. Brass matrices drop from the magazine, the lead pot
 * squirts, and a smoking hot-metal slug ejects carrying the incoming headline; it stamps
 * centre page as the old galley slides away and the new edition is revealed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EJECT_AT = 0.87; // seconds after the click the slug leaves the machine
const STAMP_AT = 1.37; // seconds after the click the slug lands centre page
const MATRICES = 12;   // brass matrices that drop from the magazine
const COOL = 0.6;      // seconds the slug's molten glow takes to fade
// ---------------------------------------------------------------------------------------------

const oldPieces = [...document.querySelectorAll('[data-old]')];
const machine = document.querySelector('[data-machine]');
const magazine = document.querySelector('[data-magazine]');
const mouth = document.querySelector('[data-mouth]');
const pot = document.querySelector('[data-pot]');
const squirt = document.querySelector('[data-squirt]');
const slug = document.querySelector('[data-slug]');
const heat = document.querySelector('[data-heat]');
const wisps = [...document.querySelectorAll('[data-wisp]')];
const ring = document.querySelector('[data-ring]');
const flyLayer = document.querySelector('[data-fly]');
const edition = document.querySelector('[data-edition]');
const newPieces = [...document.querySelectorAll('[data-new]')];
const trigger = document.querySelector('.cast-trigger');
const back = document.querySelector('.cast-back');

let pass = null;
let spawned = [];

function toStart() {
  if (pass) {
    pass.kill();
    pass = null;
  }
  spawned.forEach((m) => m.remove());
  spawned = [];
  gsap.set(oldPieces, { autoAlpha: 1, x: 0 });
  gsap.set(machine, { autoAlpha: 1, x: 0 });
  gsap.set(pot, { filter: 'brightness(1)' });
  gsap.set(squirt, { autoAlpha: 0, scaleY: 0 });
  gsap.set(slug, { autoAlpha: 0, scale: 1, rotation: 0 });
  gsap.set(heat, { opacity: 0 });
  gsap.set(wisps, { autoAlpha: 0, y: 0, scale: 0.7 });
  gsap.set(ring, { autoAlpha: 0, scale: 0.5 });
  gsap.set(edition, { autoAlpha: 0 });
  gsap.set(newPieces, { autoAlpha: 0, y: 16 });
}

gsap.set(slug, { xPercent: -50, yPercent: -50 });
toStart();

function runPass() {
  if (pass) return;
  const mouthBox = mouth.getBoundingClientRect();
  const magBox = magazine.getBoundingClientRect();
  const potBox = pot.getBoundingClientRect();
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight * 0.6;
  const mouthX = mouthBox.left + mouthBox.width * 0.5;
  const mouthY = mouthBox.top + mouthBox.height * 0.5;

  gsap.set(slug, {
    x: mouthBox.left + mouthBox.width * 0.25 - centerX,
    y: mouthY - centerY,
    rotation: -6,
  });
  gsap.set(squirt, {
    x: potBox.left + potBox.width * 0.5 - 2,
    y: potBox.top - 96,
    height: 96,
    scaleY: 0,
    transformOrigin: '50% 100%',
  });

  pass = gsap.timeline({
    onComplete() {
      pass = null;
      spawned.forEach((m) => m.remove());
      spawned = [];
    },
  });

  // The old galley slides away.
  pass.to(oldPieces, { autoAlpha: 0, x: -48, duration: 0.3, ease: 'power2.in', stagger: 0.045 }, 0);

  // Brass matrices drop from the magazine into the assembler.
  for (let i = 0; i < MATRICES; i++) {
    const m = document.createElement('i');
    m.className = 'matrix';
    flyLayer.appendChild(m);
    spawned.push(m);
    const x0 = magBox.left + magBox.width * (0.08 + 0.84 * (i / (MATRICES - 1)));
    gsap.set(m, { x: x0, y: -30, rotation: gsap.utils.random(-36, 36), autoAlpha: 1 });
    const at = 0.35 + i * 0.02;
    pass.to(m, { x: mouthX + (x0 - mouthX) * 0.25, y: mouthY, duration: 0.32, ease: 'power1.in' }, at)
      .to(m, { autoAlpha: 0, duration: 0.06 }, at + 0.28);
  }

  // The lead pot squirts.
  pass.to(pot, { filter: 'brightness(2)', duration: 0.1, ease: 'power1.out' }, 0.66)
    .to(squirt, { autoAlpha: 1, scaleY: 1, duration: 0.09, ease: 'power2.out' }, 0.68)
    .to(squirt, { autoAlpha: 0, scaleY: 0.4, duration: 0.12, ease: 'power2.in' }, 0.77)
    .to(pot, { filter: 'brightness(1.25)', duration: 0.3 }, 0.78);

  // The slug ejects and flies to centre page, cooling as it travels.
  pass.set(slug, { autoAlpha: 1 }, EJECT_AT - 0.02)
    .to(slug, { x: 0, y: -34, rotation: -2, duration: 0.18, ease: 'power2.out' }, EJECT_AT)
    .to(slug, { x: 0, y: 0, rotation: 0, duration: 0.18, ease: 'power2.in' }, EJECT_AT + 0.18)
    .fromTo(heat, { opacity: 0.95 }, { opacity: 0.16, duration: COOL, ease: 'power1.out' }, EJECT_AT);

  // Steam trails the hot slug, then rises off the stamp.
  wisps.forEach((w, i) => {
    pass.fromTo(w,
      { autoAlpha: 0, y: 0, scale: 0.7 },
      { autoAlpha: 0.85, y: -16, scale: 1.05, duration: 0.2, ease: 'power1.out' },
      EJECT_AT + 0.05 + i * 0.06
    )
      .to(w, { autoAlpha: 0, y: -50, scale: 1.3, duration: 0.32, ease: 'power1.in' }, EJECT_AT + 0.26 + i * 0.06)
      .to(w, { autoAlpha: 0.5, y: -20, scale: 1.1, duration: 0.16, ease: 'power1.out' }, STAMP_AT + 0.05 + i * 0.05)
      .to(w, { autoAlpha: 0, y: -64, scale: 1.45, duration: 0.3, ease: 'power1.in' }, STAMP_AT + 0.22 + i * 0.05);
  });

  // The machine slides off with the old view once the slug is clear.
  pass.to(machine, { autoAlpha: 0, x: 90, duration: 0.3, ease: 'power2.in' }, EJECT_AT + 0.24);

  // The slug stamps home.
  pass.to(slug, { scaleY: 0.9, duration: 0.06, ease: 'power2.in' }, STAMP_AT)
    .to(slug, { scaleY: 1, duration: 0.16, ease: 'back.out(2.4)' }, STAMP_AT + 0.06)
    .fromTo(ring, { autoAlpha: 0.9, scale: 0.5 }, { autoAlpha: 0, scale: 1.6, duration: 0.24, ease: 'power1.out' }, STAMP_AT + 0.03);

  // The stamped plate becomes the new edition, rising in under the stamp.
  pass.to(slug, { autoAlpha: 0, scale: 1.07, duration: 0.24, ease: 'power1.in' }, STAMP_AT + 0.1)
    .to(edition, { autoAlpha: 1, duration: 0.4, ease: 'power1.out' }, EJECT_AT + 0.2)
    .to(newPieces, { autoAlpha: 1, y: 0, duration: 0.3, stagger: 0.06, ease: 'power2.out' }, STAMP_AT - 0.02);
}

trigger.addEventListener('click', runPass);
back.addEventListener('click', toStart);
