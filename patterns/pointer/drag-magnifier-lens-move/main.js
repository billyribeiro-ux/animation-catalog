/**
 * Magnifier lens. The sheet's print layer is cloned once into the lens; each frame the
 * clone is counter-translated and scaled from the lens centre, so the region under the
 * glass always shows magnified. The lens follows a pointer drag on a lerp (with a small
 * scale pop while held), and stays clamped inside the sheet.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAG = 2.1; // magnification of the glass
const FOLLOW = 0.24; // how quickly the lens chases the pointer
const GRAB_POP = 1.05; // scale of the lens while it is held
const LENS = 210; // lens diameter, px — keep in step with the CSS
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const spec = document.querySelector('[data-spec]');
const zoom = document.querySelector('[data-zoom]');
const lens = document.querySelector('[data-lens]');

const R = LENS / 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

let width = 1;
let height = 1;

// A measuring ruler is generated first so the clone carries it too.
function buildRuler() {
  const ruler = document.createElement('div');
  ruler.className = 'ruler';
  for (let px = 0; px <= width; px += 20) {
    const major = px % 100 === 0;
    const tick = document.createElement('span');
    if (major) tick.className = 'major';
    tick.style.left = `${px}px`;
    ruler.appendChild(tick);
    if (major && px > 0) {
      const label = document.createElement('b');
      label.style.left = `${px + 4}px`;
      label.textContent = String(px);
      ruler.appendChild(label);
    }
  }
  spec.appendChild(ruler);
}

// The magnified copy of the print layer, same box as the sheet.
const clone = spec.cloneNode(true);
clone.removeAttribute('data-spec');
clone.style.transformOrigin = '0 0';
zoom.appendChild(clone);

function sizeZoom() {
  width = Math.max(1, sheet.clientWidth);
  height = Math.max(1, sheet.clientHeight);
  zoom.style.width = `${width}px`;
  zoom.style.height = `${height}px`;
}

let x = 0;
let y = 0;
let tx = 0;
let ty = 0;
let dragging = false;
let offX = 0;
let offY = 0;
let pop = 1;
let tPop = 1;

sizeZoom();
buildRuler();
// Start just right of the sheet's centre rule so a left drag carries the glass
// across the specimen glyphs instead of over empty dotted paper.
tx = x = width * 0.52;
ty = y = height * 0.33;

function apply() {
  lens.style.left = `${x.toFixed(1)}px`;
  lens.style.top = `${y.toFixed(1)}px`;
  lens.style.transform = `translate(-50%, -50%) scale(${pop.toFixed(3)})`;
  clone.style.transform = `translate(${(R - MAG * x).toFixed(2)}px, ${(R - MAG * y).toFixed(2)}px) scale(${MAG})`;
}

lens.addEventListener('pointerdown', (event) => {
  dragging = true;
  tPop = GRAB_POP;
  const rect = sheet.getBoundingClientRect();
  offX = x - (event.clientX - rect.left);
  offY = y - (event.clientY - rect.top);
  lens.setPointerCapture(event.pointerId);
  event.preventDefault();
});

lens.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const rect = sheet.getBoundingClientRect();
  tx = clamp(event.clientX - rect.left + offX, R, width - R);
  ty = clamp(event.clientY - rect.top + offY, R, height - R);
});

const release = () => {
  dragging = false;
  tPop = 1;
};
lens.addEventListener('pointerup', release);
lens.addEventListener('pointercancel', release);

function frame() {
  x += (tx - x) * FOLLOW;
  y += (ty - y) * FOLLOW;
  pop += (tPop - pop) * 0.2;
  apply();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  sizeZoom();
  tx = clamp(tx, R, width - R);
  ty = clamp(ty, R, height - R);
});
