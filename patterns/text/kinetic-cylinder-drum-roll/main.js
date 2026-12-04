/**
 * Cylinder drum roll. The phrases are faces of a horizontal cylinder: each sits at i×(360/n)
 * around the X axis and is pushed out by a radius computed from the row height, so the ring
 * of faces tiles perfectly. Rolling the drum by one rotateX carries every face through the
 * flat front position in turn; backfaces are hidden and fades shade the curvature.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PHRASES = ['Design systems', 'Kinetic type', 'Live prototypes', 'Motion audits', 'Field research', 'Team coaching'];
const SPEED_DEG = 34; // degrees per second of drum rotation
const ROW_PX = 128; // height of one drum face; the radius follows from it
// ---------------------------------------------------------------------------------------------

const drum = document.querySelector('[data-drum]');
const current = document.querySelector('[data-current]');
const N = PHRASES.length;
const STEP = 360 / N;
const RADIUS = (ROW_PX / 2) / Math.tan(Math.PI / N); // faces tile the cylinder exactly

drum.style.setProperty('--row', `${ROW_PX}px`);
drum.style.setProperty('--r', `${RADIUS.toFixed(1)}px`);

PHRASES.forEach((text, index) => {
  const phrase = document.createElement('div');
  phrase.className = 'phrase';
  phrase.style.setProperty('--a', `${index * STEP}deg`);
  const idx = document.createElement('span');
  idx.className = 'idx';
  idx.textContent = String(index + 1).padStart(2, '0');
  const label = document.createElement('span');
  label.className = 'txt';
  label.textContent = text;
  phrase.append(idx, label);
  drum.appendChild(phrase);
});

let rotation = 0;
let last = performance.now();
let activeIndex = -1;

function frame(now) {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  rotation += SPEED_DEG * dt;
  drum.style.transform = `rotateX(${(rotation % 360).toFixed(2)}deg)`;

  // The front face is the one whose own angle plus the drum rotation lands on 0°.
  const index = Math.round((((-rotation % 360) + 360) % 360) / STEP) % N;
  if (index !== activeIndex) {
    activeIndex = index;
    current.textContent = PHRASES[index];
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
