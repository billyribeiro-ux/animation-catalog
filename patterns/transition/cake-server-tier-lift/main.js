/**
 * Cake-server tier lift. The server rises from the board, slides under the top tier, then
 * carries it away in two beats: a quick lift off the cake, then a slow glide out of frame.
 * Under it, the piped icing of layer 05 is the new page. One paused timeline holds every
 * value; .replay rewinds it to the top.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PARK_X = 340; // where the server rests at the cake's base, svg units
const PARK_Y = 508;
const RISE_DX = 18; // drift while it rises to tier height
const BLADE_Y = 280; // blade height while sliding under the tier
const SLIDE_DX = -183; // slide left so the tip leads under the tier
const LIFT_RISE = 150; // first beat: quick lift off the cake
const LIFT_GLIDE = 270; // second beat: slow glide out of frame
const GLIDE_DX = -30; // drift left while gliding away
// -----------------------------------------------------------------------------------------------

const paddle = document.querySelector('#paddle');
const tier = document.querySelector('#tier04');
const shadow = document.querySelector('#paddleshadow');
const liftOut = document.querySelector('[data-lift]');
const stateOut = document.querySelector('[data-state]');
const copyOld = document.querySelector('.copy.old');
const copyNew = document.querySelector('.copy.new');

const st = { rise: 0, slide: 0, up: 0, glide: 0 };

function applyRig() {
  const dy = -(LIFT_RISE * st.up + LIFT_GLIDE * st.glide);
  const y = PARK_Y + (BLADE_Y - PARK_Y) * st.rise + dy;
  const x = PARK_X + RISE_DX * st.rise + SLIDE_DX * st.slide + GLIDE_DX * st.glide;
  gsap.set(paddle, { x, y });
  gsap.set(tier, { x: GLIDE_DX * st.glide, y: dy });
  const pct = Math.round(((LIFT_RISE * st.up + LIFT_GLIDE * st.glide) / (LIFT_RISE + LIFT_GLIDE)) * 100);
  liftOut.textContent = String(pct).padStart(3, '0');
  stateOut.textContent = st.glide > 0.02 ? 'AWAY' : st.up > 0.02 || st.slide > 0.02 ? 'LIFTING' : 'SEATED';
}

applyRig();

const tl = gsap.timeline({ paused: true });
tl.fromTo(st, { rise: 0 }, { rise: 1, duration: 0.4, ease: 'power2.inOut', onUpdate: applyRig }, 0.1)
  .fromTo(st, { slide: 0 }, { slide: 1, duration: 0.35, ease: 'power2.inOut', onUpdate: applyRig }, 0.52)
  .fromTo(st, { up: 0 }, { up: 1, duration: 0.3, ease: 'power2.out', onUpdate: applyRig }, 0.9)
  .fromTo(st, { glide: 0 }, { glide: 1, duration: 0.7, ease: 'power1.inOut', onUpdate: applyRig }, 1.15)
  .fromTo(shadow, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4, ease: 'none', immediateRender: false }, 0.9)
  .fromTo(copyOld, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -12, duration: 0.32, ease: 'power1.in', immediateRender: false }, 1.35)
  .fromTo(copyNew, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power2.out', immediateRender: false }, 1.56);

document.querySelector('.go').addEventListener('click', () => {
  if (tl.isActive()) return;
  tl.restart();
});
document.querySelector('.replay').addEventListener('click', () => {
  tl.pause(0);
  applyRig();
});
