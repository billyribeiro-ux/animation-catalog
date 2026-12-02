/**
 * Enter direction detect.
 *
 * Computes which of the four edges (top, right, bottom, left) the pointer crossed using the
 * aspect-ratio-corrected angle from the card's center to the entry coordinate. The caption veil
 * enters from that exact edge on `pointerenter` and exits through the departure edge on
 * `pointerleave`.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.44; // seconds for the veil to slide in
const LEAVE_DURATION = 0.34; // seconds for the veil to slide out
const ENTER_EASE = 'power3.out'; // arrival curve
const LEAVE_EASE = 'power2.in'; // departure curve
// ---------------------------------------------------------------------------------------------

const DIRS = [
  { name: 'top', label: 'ENTERED TOP', arrow: '↓', xPercent: 0, yPercent: -102 },
  { name: 'right', label: 'ENTERED RIGHT', arrow: '←', xPercent: 102, yPercent: 0 },
  { name: 'bottom', label: 'ENTERED BOTTOM', arrow: '↑', xPercent: 0, yPercent: 102 },
  { name: 'left', label: 'ENTERED LEFT', arrow: '→', xPercent: -102, yPercent: 0 },
];

const readout = document.querySelector('[data-readout]');
const cards = [...document.querySelectorAll('[data-card]')];

function detectEdge(event, element) {
  const rect = element.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  // Normalize coordinates to a square so tall/wide cards divide cleanly along their diagonals.
  const x = (event.clientX - rect.left - w / 2) * (w > h ? h / w : 1);
  const y = (event.clientY - rect.top - h / 2) * (h > w ? w / h : 1);
  const deg = Math.atan2(y, x) * (180 / Math.PI);
  return Math.round((deg + 180) / 90 + 3) % 4;
}

cards.forEach((card) => {
  const overlay = card.querySelector('[data-overlay]');
  const edgeBar = card.querySelector('[data-edge]');
  const arrowEl = card.querySelector('[data-arrow]');
  const labelEl = card.querySelector('[data-dir-label]');
  const title = card.dataset.name;

  gsap.set(overlay, { x: 0, y: 0, xPercent: -104, yPercent: 0 });

  card.addEventListener('pointerenter', (event) => {
    const dir = DIRS[detectEdge(event, card)];
    card.classList.add('is-active');
    arrowEl.textContent = dir.arrow;
    labelEl.textContent = dir.label;
    readout.innerHTML = `${title} · <b>${dir.label} ${dir.arrow}</b>`;

    edgeBar.className = `edge-bar ${dir.name}`;
    gsap.killTweensOf([overlay, edgeBar]);
    gsap.fromTo(edgeBar, { opacity: 1 }, { opacity: 0.9, duration: 0.3 });
    gsap.fromTo(
      overlay,
      { x: 0, y: 0, xPercent: dir.xPercent, yPercent: dir.yPercent },
      { x: 0, y: 0, xPercent: 0, yPercent: 0, duration: ENTER_DURATION, ease: ENTER_EASE }
    );
  });

  card.addEventListener('pointerleave', (event) => {
    const dir = DIRS[detectEdge(event, card)];
    card.classList.remove('is-active');
    gsap.killTweensOf([overlay, edgeBar]);
    gsap.to(edgeBar, { opacity: 0, duration: 0.2 });
    gsap.to(overlay, {
      x: 0,
      y: 0,
      xPercent: dir.xPercent,
      yPercent: dir.yPercent,
      duration: LEAVE_DURATION,
      ease: LEAVE_EASE,
    });
  });
});
