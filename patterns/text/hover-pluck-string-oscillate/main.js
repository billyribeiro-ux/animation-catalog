/**
 * Plucked strings. Each letter hangs from a rail on a thread; hovering a letter kicks the
 * spring below it, and a semi-implicit Euler integrator turns the kick into a damped harmonic
 * wobble. Neighbouring strings ring in sympathy, a light draught sways them all, and the
 * pitch readout bends with the displacement.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'Timbre';
const NOTES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']; // one per letter
const HZ = { E2: 82.41, A2: 110.0, D3: 146.83, G3: 196.0, B3: 246.94, E4: 329.63 };
const STIFFNESS = 110; // spring constant; its square root sets the wobble rate
const DAMPING = 3.6; // velocity bleed; higher dies out sooner
const IMPULSE = 460; // px/second of downward kick per pluck
const NEIGHBOUR = 0.3; // share of the kick the adjacent strings receive
const SWAY = 1.8; // px of idle sway, as if a draught moved the strings
const REPLUCK_MS = 280; // quietest gap before the same string can be plucked again
// ---------------------------------------------------------------------------------------------

const harp = document.querySelector('[data-harp]');
const rail = document.querySelector('[data-rail]');
const noteOut = document.querySelector('[data-note]');
const hzOut = document.querySelector('[data-hz]');

harp.setAttribute('aria-label', WORD);
harp.textContent = '';
const notes = [];
for (const ch of WORD) {
  const el = document.createElement('span');
  el.className = 'note';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = ch;
  const thread = document.createElement('i');
  thread.className = 'thread';
  el.appendChild(thread);
  harp.appendChild(el);
  notes.push({ el, thread, y: 0, v: 0, base: 0, phase: Math.random() * Math.PI * 2, last: -1e4 });
}

// Tuning pegs sit on the rail above each string.
const pegs = notes.map(() => {
  const peg = document.createElement('i');
  peg.className = 'peg';
  rail.appendChild(peg);
  return peg;
});

function measure() {
  const railBox = rail.getBoundingClientRect();
  notes.forEach((n, i) => {
    const box = n.el.getBoundingClientRect();
    n.base = Math.max(4, box.top - railBox.bottom - n.y);
    n.thread.style.height = Math.max(2, n.base + n.y) + 'px';
    pegs[i].style.left = box.left + box.width / 2 - railBox.left - 4.5 + 'px';
  });
}

function pluck(n) {
  const now = performance.now();
  if (now - n.last < REPLUCK_MS) return;
  n.last = now;
  n.v += IMPULSE;
  const i = notes.indexOf(n);
  if (notes[i - 1]) notes[i - 1].v += IMPULSE * NEIGHBOUR;
  if (notes[i + 1]) notes[i + 1].v += IMPULSE * NEIGHBOUR;
  noteOut.textContent = NOTES[i] || '—';
}

notes.forEach((n) => {
  n.el.addEventListener('pointerenter', () => pluck(n));
  n.el.addEventListener('pointermove', () => pluck(n));
});

let lastT = null;
let plucked = null;

function frame(now) {
  const t = now / 1000;
  const dt = lastT === null ? 0.016 : Math.min(0.033, t - lastT);
  lastT = t;

  for (const n of notes) {
    // Semi-implicit Euler on y'' = -STIFFNESS*y - DAMPING*v.
    n.v += (-STIFFNESS * n.y - DAMPING * n.v) * dt;
    n.y += n.v * dt;
    const sway = Math.sin(t * 1.1 + n.phase) * SWAY;
    const y = n.y + sway;
    const rot = Math.max(-8, Math.min(8, n.v / 55));
    n.el.style.transform = 'translateY(' + y.toFixed(2) + 'px) rotate(' + rot.toFixed(2) + 'deg)';
    n.thread.style.height = Math.max(2, n.base + y).toFixed(1) + 'px';
    if (Math.abs(n.y) > 0.4 || Math.abs(n.v) > 2) plucked = n;
  }

  if (plucked) {
    const bend = Math.max(-0.35, Math.min(0.8, plucked.y / 500));
    hzOut.textContent = ((HZ[plucked.el.textContent] || 110) * (1 + bend)).toFixed(1) + ' Hz';
  }

  requestAnimationFrame(frame);
}

new ResizeObserver(measure).observe(harp);

document.fonts.ready.then(() => {
  measure();
  requestAnimationFrame(frame);
});
