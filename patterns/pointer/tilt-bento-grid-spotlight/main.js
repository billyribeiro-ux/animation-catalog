/**
 * Shared border glow across a bento grid. Every card reads the same pointer position and
 * paints a radial border ring and interior sheen at that exact point, so the light runs
 * continuously under the gaps instead of restarting on each card. Opacity falls off with
 * the pointer's distance outside each card, which is what makes neighbouring cards hand
 * the glow over to each other. The whole grid also tilts gently toward the pointer, and
 * the "Edge map" band is drawn once as a dot-density field with live region markers.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NEAR = 260;       // px of falloff outside a card before the glow dies out
const RING_SIZE = 320;  // px diameter of the border ring gradient
const SHEEN_SIZE = 420; // px diameter of the interior sheen
const TILT = 3.4;       // deg of grid tilt at the viewport edges
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('.card')];
const grid = document.querySelector('[data-grid]');
const mapSvg = document.querySelector('[data-map]');
let mx = window.innerWidth / 2;
let my = window.innerHeight / 2;
let nx = 0;
let ny = 0;
let dirty = true;

window.addEventListener('pointermove', (event) => {
  mx = event.clientX;
  my = event.clientY;
  nx = (mx / window.innerWidth) * 2 - 1;
  ny = (my / window.innerHeight) * 2 - 1;
  dirty = true;
});

function buildMap(svg) {
  const W = 1140;
  const H = 150;
  const SP = 14;
  const BLOBS = [
    [150, 74, 62], [330, 112, 50], [500, 44, 66], [742, 98, 56],
    [928, 52, 64], [1062, 116, 44], [640, 132, 40],
  ];
  const REGIONS = [
    [92, 96], [188, 44], [301, 84], [410, 118], [497, 52], [623, 102],
    [704, 38], [818, 88], [902, 120], [1004, 62], [1076, 104], [1124, 36],
  ];
  let s = `<defs><linearGradient id="mapbg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#111a34"/><stop offset="1" stop-color="#0b0e1c"/>
    </linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#mapbg)"/>`;
  for (let y = SP / 2; y < H; y += SP) {
    for (let x = SP / 2; x < W; x += SP) {
      let d = 0;
      for (const [bx, by, br] of BLOBS) {
        const dx = (x - bx) / br;
        const dy = (y - by) / br;
        d += Math.exp(-(dx * dx + dy * dy) * 1.6);
      }
      const a = Math.min(0.5, d * 0.5);
      if (a < 0.06) continue;
      s += `<circle cx="${x}" cy="${y}" r="${(0.8 + d * 1.4).toFixed(2)}" fill="rgba(150,166,224,${a.toFixed(2)})"/>`;
    }
  }
  let path = '';
  for (let i = 0; i < REGIONS.length; i++) {
    const [x, y] = REGIONS[i];
    const [px, py] = REGIONS[(i + 1) % REGIONS.length];
    path += `M${x},${y} L${px},${py} `;
  }
  s += `<path d="${path}" fill="none" stroke="rgba(94,234,146,0.18)" stroke-width="1"/>`;
  for (const [x, y] of REGIONS) {
    s += `<circle cx="${x}" cy="${y}" r="7" fill="rgba(94,234,146,0.14)"/>`;
    s += `<circle cx="${x}" cy="${y}" r="2.6" fill="#5eea92"/>`;
  }
  svg.innerHTML = s;
}
if (mapSvg) buildMap(mapSvg);

function frame() {
  if (dirty) {
    grid.style.transform = `rotateY(${(nx * TILT).toFixed(3)}deg) rotateX(${(-ny * TILT).toFixed(3)}deg)`;
    for (const card of cards) {
      const r = card.getBoundingClientRect();
      const outX = Math.max(r.left - mx, 0, mx - r.right);
      const outY = Math.max(r.top - my, 0, my - r.bottom);
      const glow = Math.max(0, 1 - Math.hypot(outX, outY) / NEAR);
      card.style.setProperty('--mx', `${(mx - r.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(my - r.top).toFixed(1)}px`);
      card.style.setProperty('--glow', glow.toFixed(3));
    }
    dirty = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
