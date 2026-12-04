/**
 * Vertical venetian blinds. The page is cut into seven tall shutter columns; each column is
 * a two-faced card — the current view on the front, the next view on the back — that flips
 * around its own vertical axis. Columns turn from the centre outward, so the two views pass
 * through each other like shutters tilting open. The full views are written once as
 * templates and stamped into every face, each clipped to its own slice of the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLUMNS = 7;
const FLIP_SECONDS = 1.0; // one column turning 180°
const STAGGER = 0.14; // seconds between columns, centre-out
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const blinds = document.querySelector('[data-blinds]');
const templateA = document.querySelector('[data-template="a"]');
const templateB = document.querySelector('[data-template="b"]');
const label = document.querySelector('[data-label]');
const arrow = document.querySelector('[data-arrow]');
const button = document.querySelector('[data-next]');

const flips = [];
const backs = []; // the back sheets, whose mirror origin depends on the column

for (let i = 0; i < COLUMNS; i++) {
  const col = document.createElement('div');
  col.className = 'col';
  const flip = document.createElement('div');
  flip.className = 'flip';
  for (const [side, template] of [
    ['front', templateA],
    ['back', templateB],
  ]) {
    const face = document.createElement('div');
    face.className = `face ${side}`;
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.appendChild(template.content.cloneNode(true));
    face.appendChild(sheet);
    flip.appendChild(face);
    if (side === 'back') backs.push(sheet);
  }
  col.appendChild(flip);
  blinds.appendChild(col);
  flips.push(flip);
}

function layout() {
  const width = window.innerWidth;
  const colW = width / COLUMNS;
  flips.forEach((_, i) => {
    const [front, back] = blinds.children[i].querySelectorAll('.sheet');
    for (const sheet of [front, back]) {
      sheet.style.width = `${width}px`;
      sheet.style.left = `${-i * colW}px`;
    }
    // Mirror the back sheet around the column's centre line so the back face reads upright.
    back.style.transformOrigin = `${i * colW + colW / 2}px 50%`;
  });
}

let onA = true;
let busy = false;
const order = [3, 2, 4, 1, 5, 0, 6]; // centre-out

function play() {
  if (busy) return;
  busy = true;
  const target = onA ? 180 : 0;
  gsap.to(flips, {
    rotationY: target,
    duration: FLIP_SECONDS,
    ease: EASE,
    stagger: (index) => order.indexOf(index) * STAGGER,
    onComplete() {
      busy = false;
      onA = !onA;
      label.textContent = onA ? 'Open Issue 21' : 'Back to the cover';
      arrow.textContent = onA ? '→' : '←';
    },
  });
}

window.addEventListener('resize', layout);
layout();
button.addEventListener('click', play);
