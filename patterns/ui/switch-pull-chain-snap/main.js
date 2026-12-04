/**
 * Pull-chain switch. The beaded cord stretches under the pointer; crossing the pull
 * threshold trips the contact with an elastic kick, the bulb and the room answer, and
 * the handle rebounds elastically when the pointer lets go.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_PULL = 150; // px the handle can travel while held
const THRESHOLD = 40; // pull distance that trips the switch
const BEADS = 12; // beads redistributing along the stretching cord
const REST_LEN = 168; // cord length at rest, in svg units
const SWAY = 4; // idle sway amplitude at the handle
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const body = document.body;
const lamp = document.querySelector('[data-lamp]');
const pullGroup = document.querySelector('[data-pull]');
const chain = document.querySelector('[data-chain]');
const beadsGroup = document.querySelector('[data-beads]');
const knob = document.querySelector('[data-knob]');
const hit = document.querySelector('[data-hit]');

const ANCHOR_X = 300;
const ANCHOR_Y = 242;

const beads = [];
for (let i = 0; i < BEADS; i++) {
  const bead = document.createElementNS(NS, 'circle');
  bead.setAttribute('class', i % 2 ? 'bead small' : 'bead');
  bead.setAttribute('r', i % 2 ? '3' : '4.4');
  beadsGroup.appendChild(bead);
  beads.push(bead);
}

const state = { pull: 0, kick: 0, swayAmp: 1, phase: Math.random() * 6 };
let pulling = false;
let grabY = 0;
let fired = false;
let lit = false;

function toggle() {
  lit = !lit;
  body.classList.toggle('lit', lit);
  // the contact snaps home: a short extra yank that springs back
  gsap.fromTo(state, { kick: 13 }, { kick: 0, duration: 0.75, ease: 'elastic.out(1.1, 0.4)', overwrite: true });
}

// any press on the lamp grabs the cord, so the pull works wherever the pointer lands
lamp.addEventListener('pointerdown', (event) => {
  pulling = true;
  grabY = event.clientY;
  fired = false;
  pullGroup.classList.add('grabbing');
  gsap.killTweensOf(state, 'pull');
  event.preventDefault();
});

window.addEventListener('pointermove', (event) => {
  if (!pulling) return;
  state.pull = Math.max(-10, Math.min(MAX_PULL, event.clientY - grabY));
  if (!fired && state.pull > THRESHOLD) {
    fired = true;
    toggle();
  }
});

function release() {
  if (!pulling) return;
  pulling = false;
  fired = false;
  pullGroup.classList.remove('grabbing');
  gsap.to(state, { pull: 0, duration: 1.15, ease: 'elastic.out(1, 0.42)', overwrite: true });
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

function draw(now) {
  const t = now / 1000;
  const want = pulling ? 0.12 : 1;
  state.swayAmp += (want - state.swayAmp) * 0.07;
  const sway = Math.sin(t * 1.2 + state.phase) * SWAY * state.swayAmp;
  const hy = ANCHOR_Y + REST_LEN + state.pull + state.kick;
  const hx = ANCHOR_X + sway;

  chain.setAttribute('x2', hx.toFixed(1));
  chain.setAttribute('y2', hy.toFixed(1));
  knob.setAttribute('cx', hx.toFixed(1));
  knob.setAttribute('cy', hy.toFixed(1));
  hit.setAttribute('cx', hx.toFixed(1));
  hit.setAttribute('cy', hy.toFixed(1));
  for (let i = 0; i < BEADS; i++) {
    const f = (i + 1) / (BEADS + 1);
    beads[i].setAttribute('cx', (ANCHOR_X + sway * f).toFixed(1));
    beads[i].setAttribute('cy', (ANCHOR_Y + (hy - ANCHOR_Y) * f).toFixed(1));
  }
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
