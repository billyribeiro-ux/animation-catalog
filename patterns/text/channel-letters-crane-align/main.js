/**
 * Channel letters, craned onto a facade at dusk: five dark letter shells dangle from the
 * jib on cables, rise to the layout lines, are bolted flush to the band, and their LED
 * cores ignite warm one by one while the band catches the spill. A single scrubbed
 * ScrollTrigger timeline drives the whole install, so the three scroll stops read as
 * dangling / aligned / lit.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the install lags behind the scroll
const WORD = 'LUMEN';
const SLOT_XS = [0.205, 0.3525, 0.5, 0.6475, 0.795]; // letter centres, shares of width
const LETTER_CENTRE_VH = 55; // letter centre on the band, vh
const DANGLE_VH = 26; // how far the shells hang below the band
const RISE_AT = 0.3; // timeline moment the lift begins
const RISE_SPAN = 0.2; // seconds the lift takes on the 0-1 timeline
const IGNITE_AT = 0.72; // first LED core fires
const IGNITE_STAGGER = 0.055; // seconds between cores
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rig = document.querySelector('[data-rig]');
const guides = document.querySelector('[data-guides]');
const bandglow = document.querySelector('[data-bandglow]');

const vh = (v) => (v * stage.clientHeight) / 100;

const letters = [];
const cables = [];
const cores = [];
const halos = [];
const bolts = [];

SLOT_XS.forEach((slotX) => {
  const cable = document.createElement('i');
  cable.className = 'cable';
  cable.style.left = `${slotX * 100}%`;
  stage.appendChild(cable);
  cables.push(cable);

  const letter = document.createElement('div');
  letter.className = 'letter';
  letter.style.left = `${slotX * 100}%`;
  letter.style.top = `${LETTER_CENTRE_VH}vh`;

  const face = document.createElement('span');
  face.className = 'face';
  face.textContent = WORD[SLOT_XS.indexOf(slotX)];
  const core = document.createElement('span');
  core.className = 'core';
  core.textContent = WORD[SLOT_XS.indexOf(slotX)];
  const halo = document.createElement('i');
  halo.className = 'halo';
  const b1 = document.createElement('i');
  b1.className = 'bolt b1';
  const b2 = document.createElement('i');
  b2.className = 'bolt b2';
  letter.append(face, core, halo, b1, b2);
  rig.appendChild(letter);
  letters.push(letter);
  cores.push(core);
  halos.push(halo);
  bolts.push(b1, b2);
});

let timeline = null;

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
  }
  gsap.set(letters, { xPercent: -50, yPercent: -50, y: vh(DANGLE_VH), rotation: 0, transformOrigin: '50% -30%' });
  gsap.set(cables, { scaleY: 1, transformOrigin: '50% 0' });
  gsap.set(guides, { autoAlpha: 0 });
  gsap.set(bolts, { scale: 0 });
  gsap.set(cores, { opacity: 0 });
  gsap.set(halos, { opacity: 0 });
  gsap.set(bandglow, { opacity: 0 });

  timeline = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  // The shells sway on their cables while the rigging is checked.
  timeline.to(letters, { rotation: 2.3, duration: 0.07, ease: 'sine.inOut' }, 0.02);
  timeline.to(letters, { rotation: -1.7, duration: 0.1, ease: 'sine.inOut' }, 0.09);
  timeline.to(letters, { rotation: 0, duration: 0.08, ease: 'sine.inOut' }, 0.19);

  // The lift: letters rise to the layout lines as the cables are taken in.
  timeline.to(letters, { y: 0, duration: RISE_SPAN, ease: 'power2.inOut', stagger: 0.02 }, RISE_AT);
  timeline.to(cables, { scaleY: 0, duration: RISE_SPAN, ease: 'power2.inOut', stagger: 0.02 }, RISE_AT);
  timeline.to(guides, { autoAlpha: 1, duration: 0.04, ease: 'none' }, RISE_AT + 0.02);

  // Bolted flush; the guides come down.
  timeline.to(bolts, { scale: 1, duration: 0.05, ease: 'back.out(2.4)', stagger: 0.01 }, 0.48);
  timeline.to(guides, { autoAlpha: 0, duration: 0.06, ease: 'none' }, 0.58);

  // The LED cores ignite, one by one, and the band catches the spill.
  timeline.to(cores, { opacity: 1, duration: 0.05, ease: 'none', stagger: IGNITE_STAGGER }, IGNITE_AT);
  timeline.to(halos, { opacity: 1, duration: 0.07, ease: 'power1.out', stagger: IGNITE_STAGGER }, IGNITE_AT);
  timeline.to(bandglow, { opacity: 0.6, duration: 0.18, ease: 'power1.out' }, IGNITE_AT + 0.08);
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 180);
});

document.fonts.ready.then(build);
