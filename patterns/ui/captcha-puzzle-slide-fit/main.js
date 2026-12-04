/**
 * Puzzle captcha. The jigsaw piece is a Draggable bound to the track under the image; the
 * amber fill tracks progress toward the dashed notch. Drop inside the seat band and the
 * piece snaps home, the cutout halo glows green, a check draws itself and the status flips
 * to Verified. Miss the band and the piece springs back to the start of the track.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

// --- Tunables ---------------------------------------------------------------------------------
const PIECE = 60; // px, piece and notch size
const PAD = 8; // px, piece resting offset from the track edge
const REQ_BASE = 300; // px of travel that seats the piece in the notch
const BAND_BEFORE = 26; // px of tolerance before the notch
const BAND_AFTER = 40; // px of tolerance past the notch
const SNAP_BACK = 0.55; // seconds for a failed drop to spring home
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const piece = document.querySelector('[data-piece]');
const fill = document.querySelector('[data-fill]');
const notch = document.querySelector('[data-notch]');
const halo = document.querySelector('[data-halo]');
const status = document.querySelector('[data-status]');
const checkPath = document.querySelector('[data-check] path');

let solved = false;
let maxX = 0;
let req = REQ_BASE;
let dragger = null;

gsap.set(checkPath, { opacity: 1, strokeDasharray: 26, strokeDashoffset: 26 });

function measure() {
  maxX = Math.max(60, track.clientWidth - PIECE - PAD * 2);
  req = Math.min(REQ_BASE, maxX - 40);
  notch.style.left = `${PAD + req}px`;
}

function arm() {
  if (dragger) dragger.kill();
  dragger = Draggable.create(piece, {
    type: 'x',
    bounds: { minX: 0, maxX },
    edgeResistance: 0.8,
    cursor: 'grab',
    activeCursor: 'grabbing',
    onPress() {
      if (!solved) gsap.to(piece, { scale: 1.06, duration: 0.2, ease: 'power2.out' });
    },
    onRelease() {
      if (!solved) gsap.to(piece, { scale: 1, duration: 0.3, ease: 'power2.out' });
    },
    onDrag() {
      gsap.set(fill, { scaleX: Math.max(0, Math.min(1, this.x / req)) });
      if (!solved && this.x >= req - BAND_BEFORE) seat();
    },
    onDragEnd() {
      if (solved) return;
      if (this.x >= req - BAND_BEFORE) {
        seat();
      } else {
        gsap.to(piece, { x: 0, scale: 1, duration: SNAP_BACK, ease: 'power2.out' });
        gsap.to(fill, { scaleX: 0, duration: SNAP_BACK, ease: 'power2.out' });
      }
    },
  });
}

function seat() {
  solved = true;
  dragger[0].disable();
  gsap.set(checkPath, { opacity: 1, strokeDasharray: 26, strokeDashoffset: 26 });
  gsap
    .timeline()
    .to(piece, { x: req, scale: 1, duration: 0.3, ease: 'power3.out' }, 0)
    .to(fill, { scaleX: Math.min(1, req / (maxX || 1)), backgroundColor: '#46d68a', duration: 0.3 }, 0)
    .to(halo, { opacity: 1, duration: 0.4, ease: 'power2.out' }, 0)
    .fromTo(piece, { rotation: -4 }, { rotation: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.5)' }, 0.1)
    .to(checkPath, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' }, 0.15)
    .to(halo, { opacity: 0.7, duration: 1.2, ease: 'power1.out' }, 0.4);
  status.textContent = 'Verified — one moment while we let you through.';
  status.classList.add('ok');
  notch.style.opacity = '0';
}

measure();
arm();
window.addEventListener('resize', () => {
  if (solved) return;
  measure();
  arm();
});
