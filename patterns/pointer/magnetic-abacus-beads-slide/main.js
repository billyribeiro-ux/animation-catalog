/**
 * Magnetic abacus beads. The pointer's column is an attractor: on every rod the slots
 * nearest that column are claimed, beads slide into them through a damped spring, and
 * a small velocity squash sells the soft click as each bead seats into its group.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RODS = 5; // horizontal rods in the frame
const SLOTS = 12; // slots per rod
const BEADS = 9; // beads per rod (empty slots left over give groups room to pack)
const STIFFNESS = 170; // spring pull toward the claimed slot
const DAMPING = 9.5; // per-second velocity decay; lower overshoots harder
const FOLLOW = 9; // how fast the attractor column catches the pointer
const SQUASH = 0.16; // squash at the moment of seating
const PAD = 30; // inner padding of the frame, px
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const readout = document.querySelector('[data-readout]');

const tones = ['walnut', 'oak', 'teak', 'rose', 'ebony'];
const rods = [];
for (let r = 0; r < RODS; r++) {
  const rod = document.createElement('div');
  rod.className = 'rod';
  const beads = [];
  for (let b = 0; b < BEADS; b++) {
    const el = document.createElement('div');
    el.className = `bead ${tones[r % tones.length]}`;
    rod.appendChild(el);
    beads.push({ el, x: 0, v: 0, target: 0 });
  }
  frame.appendChild(rod);
  rods.push(beads);
}

let rect = null;
let slotW = 1;
let beadW = 46;

function measure() {
  rect = frame.getBoundingClientRect();
  slotW = (rect.width - PAD * 2) / SLOTS;
  beadW = Math.min(54, slotW * 0.8);
  for (const rod of rods) for (const bead of rod) bead.el.style.width = `${beadW}px`;
}
const slotX = (slot) => PAD + (slot + 0.5) * slotW;

const pointer = { x: null, p: SLOTS / 2, target: SLOTS / 2 };
window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
});

const claimOrder = [...Array(SLOTS).keys()];
function assign(attractor) {
  for (const rod of rods) {
    // Slots nearest the attractor are claimed first, then beads fill them in order,
    // so every row packs around the column like a counted group.
    const claimed = claimOrder
      .slice()
      .sort((a, b) => Math.abs(a + 0.5 - attractor) - Math.abs(b + 0.5 - attractor))
      .slice(0, BEADS)
      .sort((a, b) => a - b);
    rod.forEach((bead, index) => {
      bead.target = slotX(claimed[index]);
    });
  }
}

function paint(bead) {
  const s = Math.min(1, Math.abs(bead.v) / 2400) * SQUASH;
  bead.el.style.transform = `translate3d(${bead.x - beadW / 2}px, -50%, 0) scale(${1 + s}, ${1 - s * 0.7})`;
}

let last = 0;
function loop(now) {
  const dt = last ? Math.min(0.033, (now - last) / 1000) : 0.016;
  last = now;
  if (rect) {
    if (pointer.x !== null) {
      pointer.target = Math.max(0.05, Math.min(SLOTS - 0.05, (pointer.x - rect.left - PAD) / slotW));
    }
    pointer.p += (pointer.target - pointer.p) * (1 - Math.exp(-FOLLOW * dt));
    assign(pointer.p);
    for (const rod of rods) {
      for (const bead of rod) {
        bead.v += (bead.target - bead.x) * STIFFNESS * dt;
        bead.v *= Math.exp(-DAMPING * dt);
        bead.x += bead.v * dt;
        paint(bead);
      }
    }
    const shown = Math.round(Math.max(0.5, Math.min(SLOTS - 0.5, pointer.p)));
    readout.textContent = `column ${String(shown).padStart(2, '0')}`;
  }
  requestAnimationFrame(loop);
}

measure();
assign(SLOTS / 2);
for (const rod of rods) {
  for (const bead of rod) {
    bead.x = bead.target;
    paint(bead);
  }
}
window.addEventListener('resize', measure);
requestAnimationFrame(loop);
