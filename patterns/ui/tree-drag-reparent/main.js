/**
 * Drag a file row onto a folder row in a file tree. While pressed, the row lifts, tilts and
 * follows the pointer; the folder under the pointer lights up as a drop target; crossing the
 * folder's mid-line re-parents the file into that folder live (FLIP from the pointer position
 * into its new slot while both lists re-height smoothly). Releasing off-folder springs the
 * row back to its old slot.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SETTLE = 0.6; // seconds for the re-parented row to glide into its slot
const EXPAND = 0.45; // seconds for a folder's children to open or close
const TILT = 3.2; // degrees the row tilts while lifted
const DROP_ZONE = 10; // px of slack around a folder row that still counts as a hit
// ---------------------------------------------------------------------------------------------

const row = document.querySelector("[data-row='logo']");
const folderRows = [...document.querySelectorAll('.row.folder')];
const branches = new Map();
document.querySelectorAll('.branch').forEach((branch) => branches.set(branch.querySelector('.row.folder'), branch));

let drag = null;
let hoveredFolder = null;

const setHighlight = (folder) => {
  if (hoveredFolder === folder) return;
  if (hoveredFolder) hoveredFolder.classList.remove('drop-hot');
  hoveredFolder = folder;
  if (folder) folder.classList.add('drop-hot');
};

function folderAt(clientY) {
  let best = null;
  let bestDist = Infinity;
  for (const folder of folderRows) {
    const branch = branches.get(folder);
    if (branch.contains(row)) continue; // no dropping a file into its current parent
    const rect = folder.getBoundingClientRect();
    if (clientY < rect.top - DROP_ZONE || clientY > rect.bottom + DROP_ZONE) continue;
    const dist = Math.abs(clientY - (rect.top + rect.height / 2));
    if (dist < bestDist) {
      best = folder;
      bestDist = dist;
    }
  }
  return best;
}

row.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  row.setPointerCapture(event.pointerId);
  drag = { startY: event.clientY, dropped: false };
  row.classList.add('lifted');
  // A dashed outline marks the vacated slot; absolute, so nothing reflows.
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.style.height = `${row.offsetHeight}px`;
  slot.style.transform = `translateY(${row.offsetTop}px)`;
  row.parentElement.appendChild(slot);
});

row.addEventListener('pointermove', (event) => {
  if (!drag || drag.dropped) return;
  const dy = event.clientY - drag.startY;
  const tilt = Math.max(-TILT, Math.min(TILT, dy * 0.06)) - 1.4;
  gsap.set(row, { y: dy, rotation: tilt, scale: 1.03 });
  const folder = folderAt(event.clientY);
  setHighlight(folder);
  if (folder) {
    const rect = folder.getBoundingClientRect();
    if (event.clientY > rect.top + rect.height * 0.5) dropInto(folder);
  }
});

const finish = () => {
  if (!drag) return;
  const wasDropped = drag.dropped;
  drag = null;
  if (!wasDropped) {
    gsap.to(row, { y: 0, rotation: 0, scale: 1, duration: 0.7, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
  }
  setHighlight(null);
  row.classList.remove('lifted');
};

row.addEventListener('pointerup', finish);
row.addEventListener('pointercancel', finish);

function dropInto(folder) {
  drag.dropped = true;
  const oldParent = row.parentElement;
  const ghost = row.getBoundingClientRect();
  const liftRotation = Number(gsap.getProperty(row, 'rotation')) || 0;

  // Pin the old list's height so removing the row cannot snap the rows below it.
  gsap.set(oldParent, { height: oldParent.getBoundingClientRect().height });
  const slot = oldParent.querySelector('.slot');
  if (slot) slot.remove();

  const branch = branches.get(folder);
  const kids = branch.querySelector('.kids');
  const count = folder.querySelector('.count');
  branch.classList.add('open');
  kids.insertBefore(row, kids.firstElementChild);
  row.classList.remove('lifted');
  row.style.transform = 'none';

  gsap.to(oldParent, { height: 'auto', duration: EXPAND, ease: 'power2.inOut' });
  gsap.to(kids, { height: 'auto', duration: EXPAND, ease: 'power2.inOut' });

  const final = row.getBoundingClientRect();
  gsap.fromTo(
    row,
    { x: ghost.left - final.left, y: ghost.top - final.top, rotation: liftRotation, scale: 1.04 },
    { x: 0, y: 0, rotation: 0, scale: 1, duration: SETTLE, ease: 'power3.out', overwrite: 'auto' }
  );

  const siblings = [...kids.children].filter((child) => child !== row);
  if (siblings.length) {
    gsap.from(siblings, { autoAlpha: 0, y: -8, duration: 0.32, stagger: 0.05, delay: 0.1, clearProps: 'all' });
  }

  count.textContent = `${kids.children.length} items`;
  const assetsCount = document.querySelector("[data-count='assets']");
  assetsCount.textContent = '2 items';
  gsap.fromTo(folder, { backgroundColor: 'rgba(47, 106, 224, 0.16)' }, { backgroundColor: 'rgba(47, 106, 224, 0)', duration: 1.2, ease: 'power2.out' });
}
