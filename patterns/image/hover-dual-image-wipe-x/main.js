/**
 * Dual-image horizontal wipe. A positive print sits clipped to zero width over its own
 * negative; hovering expands the clip-path inset from the left so the print wipes across
 * with a crisp edge, and an amber leading-edge line travels with the wipe front and fades
 * out at both ends of the travel. Reverses, faster, on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 1.9; // seconds for the full wipe
const LEAVE_SPEED = 2.0; // how much faster the wipe-back runs
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('.plate');
const pos = plate.querySelector('.pos');
const edge = plate.querySelector('.edge');

const wipe = gsap.timeline({ paused: true });
wipe.to(pos, {
  clipPath: 'inset(0% 0% 0% 0%)',
  duration: WIPE,
  ease: 'power3.inOut',
  onUpdate() {
    const progress = this.progress();
    edge.style.left = `${(progress * 100).toFixed(2)}%`;
    edge.style.opacity = progress > 0.004 && progress < 0.996 ? '1' : '0';
  },
}, 0);

plate.addEventListener('pointerenter', () => wipe.timeScale(1).play());
plate.addEventListener('pointerleave', () => wipe.timeScale(LEAVE_SPEED).reverse());
