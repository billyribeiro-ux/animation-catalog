/**
 * Split-flap style clock. Each digit sits in a cell; when the digit changes, a hinged card
 * flips over it — rotateX through 180 degrees around the cell's horizontal centre line —
 * showing the new numeral on its reverse. The clock runs on the real wall clock, so the
 * seconds wheels flip every second. A change arriving mid-flip is queued and caught up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FLIP = 0.5; // seconds one flap takes to fall
const EASE = 'power2.in'; // an in-ease reads like gravity on the flap
// -----------------------------------------------------------------------------------------------

const clock = document.querySelector('[data-clock]');
const cells = [];

'HH:MM:SS'.split('').forEach((char) => {
  if (char === ':') {
    const colon = document.createElement('span');
    colon.className = 'colon';
    colon.textContent = ':';
    clock.appendChild(colon);
    return;
  }
  const cell = document.createElement('span');
  cell.className = 'cell';
  const digit = document.createElement('span');
  digit.className = 'digit';
  const flip = document.createElement('span');
  flip.className = 'flip';
  flip.innerHTML = '<span class="face"></span><span class="face back"></span>';
  cell.append(digit, flip);
  clock.appendChild(cell);
  cells.push({ digit, flip, front: flip.children[0], back: flip.children[1], shown: '', pending: '', busy: false });
});

const two = (n) => String(n).padStart(2, '0');
const stamp = () => {
  const now = new Date();
  return `${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
};

function setCell(cell, next) {
  cell.pending = next;
  if (cell.busy) return; // finish the current flap first; the loop catches up after it
  cell.busy = true;
  cell.front.textContent = cell.shown;
  cell.back.textContent = cell.pending;
  cell.flip.style.visibility = 'visible';
  gsap.fromTo(cell.flip, { rotateX: 0 }, {
    rotateX: -180,
    duration: FLIP,
    ease: EASE,
    onComplete() {
      cell.shown = cell.pending;
      cell.digit.textContent = cell.shown;
      cell.flip.style.visibility = 'hidden';
      gsap.set(cell.flip, { rotateX: 0 });
      cell.busy = false;
    },
  });
}

// Show the real time immediately, without flips.
const first = stamp();
cells.forEach((cell, index) => {
  cell.shown = first[index];
  cell.digit.textContent = cell.shown;
});

(function loop() {
  const str = stamp();
  cells.forEach((cell, index) => {
    if (str[index] !== cell.shown && str[index] !== cell.pending) setCell(cell, str[index]);
  });
  requestAnimationFrame(loop);
})();
