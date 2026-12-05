/**
 * Cassette transport. A fraction s of the tape sits on the right spool; conservation of tape
 * area gives both spool radii, so pressing play visibly winds the tape from the left reel to
 * the right. Both hubs rotate at tape speed divided by their spool radius (big spool turns
 * slower), and the tape speed itself wobbles, so the reels spin at shifting rates. The
 * play key eases a speed factor in and out, so the deck spools up and coasts to a stop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const R_MAX = 52; // full spool radius in viewBox units
const R_MIN = 21; // empty hub radius
const TRACK = 150; // seconds of tape on a side
const V_BASE = 26; // tape linear speed in viewBox units per second
const WOBBLE_A = 0.07; // slow speed wobble depth
const WOBBLE_B = 0.05; // faster wobble depth
// ---------------------------------------------------------------------------------------------

const DEG = 180 / Math.PI;
const AREA = R_MAX * R_MAX - R_MIN * R_MIN;

const spools = {
  left: document.querySelector('[data-spool="left"]'),
  right: document.querySelector('[data-spool="right"]'),
};
const teeth = {
  left: document.querySelector('[data-teeth="left"]'),
  right: document.querySelector('[data-teeth="right"]'),
};
const playKey = document.querySelector('[data-play]');
const rewKey = document.querySelector('[data-rew]');
const ffKey = document.querySelector('[data-ff]');
const counterEl = document.querySelector('[data-counter]');
const statusEl = document.querySelector('[data-status]');

const state = { s: 0.08, playing: false, sf: 0, angL: 0, angR: 0, counter: -1 };

function frame(now) {
  const t = now / 1000;
  const last = state.last || now;
  const dt = Math.min(0.25, (now - last) / 1000);
  state.last = now;

  state.sf += ((state.playing ? 1 : 0) - state.sf) * Math.min(1, dt * 6);
  if (state.playing) {
    state.s += (dt * state.sf) / TRACK;
    if (state.s >= 1) state.s -= 1;
  }
  const v =
    V_BASE * state.sf * (1 + WOBBLE_A * Math.sin(t * 2.1) + WOBBLE_B * Math.sin(t * 3.7 + 1.4));
  const rL = Math.sqrt(R_MIN * R_MIN + (1 - state.s) * AREA);
  const rR = Math.sqrt(R_MIN * R_MIN + state.s * AREA);
  state.angL = (state.angL + ((v / rL) * DEG * dt)) % 360;
  state.angR = (state.angR + ((v / rR) * DEG * dt)) % 360;

  const rl = Math.round(rL * 10) / 10;
  const rr = Math.round(rR * 10) / 10;
  if (rl !== state.rl) {
    state.rl = rl;
    spools.left.setAttribute('r', rl.toFixed(1));
  }
  if (rr !== state.rr) {
    state.rr = rr;
    spools.right.setAttribute('r', rr.toFixed(1));
  }
  if (state.sf > 0.002) {
    teeth.left.setAttribute('transform', `rotate(${state.angL.toFixed(2)} 70 70)`);
    teeth.right.setAttribute('transform', `rotate(${state.angR.toFixed(2)} 70 70)`);
  }

  const count = Math.min(998, Math.floor(state.s * 998));
  if (count !== state.counter) {
    state.counter = count;
    counterEl.textContent = String(count).padStart(3, '0');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function setPlaying(on) {
  state.playing = on;
  playKey.classList.toggle('is-on', on);
  statusEl.innerHTML = on ? 'Running · <b>rec safe</b>' : 'Paused';
  playKey.setAttribute('aria-label', on ? 'Stop' : 'Play');
}
playKey.addEventListener('click', () => setPlaying(!state.playing));
rewKey.addEventListener('click', () => {
  gsap.to(state, { s: (state.s - 0.09 + 1) % 1, duration: 0.55, ease: 'power2.inOut' });
  gsap.fromTo(rewKey, { y: 2 }, { y: 0, duration: 0.3, ease: 'back.out(2)' });
});
ffKey.addEventListener('click', () => {
  gsap.to(state, { s: (state.s + 0.09) % 1, duration: 0.55, ease: 'power2.inOut' });
  gsap.fromTo(ffKey, { y: 2 }, { y: 0, duration: 0.3, ease: 'back.out(2)' });
});
