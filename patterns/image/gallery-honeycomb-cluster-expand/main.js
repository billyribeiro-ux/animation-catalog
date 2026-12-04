/**
 * Honeycomb expand. A wall of hexagonal photo cells drifts gently and quietly swaps prints
 * between neighbours. Clicking anywhere in the comb resolves to the nearest cell, and that
 * cell expands into a full hero plate: a hexagonal clip-path unfurls to the viewport corners
 * while the photograph inside grows from the cell's crop to full bleed. Click the plate to
 * collapse it back into the comb.
 */
import gsap from 'gsap';

// The shared gate renders this page at a few fps; advance every tween by true wall-clock
// time so long frame gaps do not stretch the expansion behind real time.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const CELL_W = 240;       // px width of one hexagonal cell
const CELL_H = 261;       // px height of one hexagonal cell
const ROW_STEP = 196;     // vertical rhythm (0.75 of the hex height tiles the comb)
const OPEN_TIME = 2.1;    // seconds for the cell-to-hero expansion
const SHUFFLE_MS = 2100;  // pause between quiet print swaps in the comb
// ---------------------------------------------------------------------------------------------

const POOL = [
  ['/assets/abstract-01.jpg', 'Comb Relief'],
  ['/assets/abstract-02.jpg', 'Tidal Study'],
  ['/assets/abstract-03.jpg', 'Vermilion Fold'],
  ['/assets/abstract-04.jpg', 'Nielsen Deep'],
  ['/assets/abstract-05.jpg', 'Quarry Garden'],
  ['/assets/abstract-06.jpg', 'Salt Meridian'],
  ['/assets/abstract-07.jpg', 'North Window'],
  ['/assets/abstract-08.jpg', 'Copper Season'],
  ['/assets/depth-color.jpg', 'Dune Section'],
];

const hive = document.querySelector('[data-hive]');
const veil = document.querySelector('[data-veil]');
const plate = document.querySelector('[data-plate]');
const plateMedia = document.querySelector('[data-plate-media]');
const plateImg = document.querySelector('[data-plate-img]');
const plateNo = document.querySelector('[data-plate-no]');
const plateTitle = document.querySelector('[data-plate-title]');
const bar = document.querySelector('[data-plate-bar]');

const cols = Math.ceil(window.innerWidth / CELL_W) + 2;
const rows = Math.ceil(window.innerHeight / ROW_STEP) + 2;
const cells = [];

for (let row = 0; row < rows; row++) {
  for (let col = 0; col < cols; col++) {
    const [src, title] = POOL[(row * cols + col) % POOL.length];
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    cell.dataset.title = title;
    cell.dataset.no = String(cells.length + 1).padStart(2, '0');
    cell.style.left = `${col * CELL_W + (row % 2) * (CELL_W / 2) - CELL_W / 2}px`;
    cell.style.top = `${row * ROW_STEP - CELL_H * 0.25}px`;
    cell.innerHTML =
      `<span class="cell-inner"><img src="${src}" alt="" /></span>` +
      `<i class="no">${cell.dataset.no}</i>`;
    hive.appendChild(cell);
    cells.push({ el: cell, img: cell.querySelector('img') });
  }
}

// Gentle drift: every cell sways on its own sine loop, so the comb never sits still.
cells.forEach((cell, i) => {
  const ax = gsap.utils.random(-5, 5);
  const ay = gsap.utils.random(-4, 4);
  const ar = gsap.utils.random(-1.1, 1.1);
  gsap.fromTo(cell.el, { x: -ax, y: -ay, rotation: -ar }, {
    x: ax,
    y: ay,
    rotation: ar,
    duration: gsap.utils.random(2.2, 3.8),
    delay: (i % 12) * 0.17,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
  });
});

// Quiet shuffle: two neighbours swap prints now and then.
setInterval(() => {
  if (busy || openState) return;
  const a = cells[(Math.random() * cells.length) | 0];
  let b = a;
  while (b === a) b = cells[(Math.random() * cells.length) | 0];
  gsap.timeline()
    .to([a.img, b.img], { opacity: 0.25, duration: 0.22, ease: 'power1.in' })
    .add(() => {
      const tmp = a.img.getAttribute('src');
      a.img.setAttribute('src', b.img.getAttribute('src'));
      b.img.setAttribute('src', tmp);
    })
    .to([a.img, b.img], { opacity: 1, duration: 0.3, ease: 'power1.out' });
}, SHUFFLE_MS);

const polygon = (pts) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;

function nearest(x, y) {
  let best = cells[0];
  let dist = Infinity;
  cells.forEach((cell) => {
    const box = cell.el.getBoundingClientRect();
    const dx = x - (box.left + box.width / 2);
    const dy = y - (box.top + box.height / 2);
    const d = dx * dx + dy * dy;
    if (d < dist) {
      dist = d;
      best = cell;
    }
  });
  return best;
}

function hexPoints(box) {
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const rx = box.width * 0.55;
  const ry = box.height * 0.58;
  return [
    [cx, cy - ry],
    [cx + rx * 0.866, cy - ry / 2],
    [cx + rx * 0.866, cy + ry / 2],
    [cx, cy + ry],
    [cx - rx * 0.866, cy + ry / 2],
    [cx - rx * 0.866, cy - ry / 2],
  ];
}

let openState = null; // { hex, box } of the plate currently (or last) open
let busy = false;

gsap.set(bar, { autoAlpha: 0, yPercent: 8 });

function openPlate(cell) {
  busy = true;
  const box = cell.el.getBoundingClientRect();
  const hex = hexPoints(box);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const full = [[w, 0], [w, 0], [w, h], [w, h], [0, h], [0, 0]];
  plateImg.src = cell.img.getAttribute('src');
  plateNo.textContent = `№ ${cell.el.dataset.no}`;
  plateTitle.textContent = cell.el.dataset.title;
  openState = { hex, box };

  gsap.timeline({ onComplete: () => { busy = false; } })
    .set(plate, { visibility: 'visible' })
    .set(plateMedia, { left: box.left, top: box.top, width: box.width, height: box.height })
    .set(plate, { clipPath: polygon(hex) })
    .to(plate, { clipPath: polygon(full), duration: OPEN_TIME, ease: 'power2.inOut' }, 0)
    .to(plateMedia, { left: 0, top: 0, width: w, height: h, duration: OPEN_TIME, ease: 'power2.inOut' }, 0)
    .to(veil, { autoAlpha: 1, duration: OPEN_TIME * 0.7, ease: 'power1.inOut' }, 0)
    .to(bar, { autoAlpha: 1, yPercent: 0, duration: 0.5, ease: 'power2.out' }, OPEN_TIME * 0.55);
}

function closePlate() {
  if (!openState) return;
  busy = true;
  const { hex, box } = openState;
  openState = null;
  gsap.timeline({ onComplete: () => {
    plate.style.visibility = 'hidden';
    busy = false;
  } })
    .to(bar, { autoAlpha: 0, yPercent: 8, duration: 0.3, ease: 'power2.in' })
    .to(plate, { clipPath: polygon(hex), duration: OPEN_TIME * 0.8, ease: 'power2.inOut' }, 0)
    .to(plateMedia, { left: box.left, top: box.top, width: box.width, height: box.height, duration: OPEN_TIME * 0.8, ease: 'power2.inOut' }, 0)
    .to(veil, { autoAlpha: 0, duration: OPEN_TIME * 0.5, ease: 'power1.inOut' }, OPEN_TIME * 0.3);
}

hive.addEventListener('click', (event) => {
  if (busy || openState) return;
  openPlate(nearest(event.clientX, event.clientY));
});
plate.addEventListener('click', () => {
  if (busy || !openState) return;
  closePlate();
});
