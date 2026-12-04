/**
 * Window snap-to-half. The panel follows the pointer while dragged, tilts with drag
 * velocity, and when its centre crosses a share of the screen the matching half lights up as
 * a snap zone (with a magnetic pull toward it). Releasing inside the zone glides the panel
 * into that half; releasing anywhere else just settles it back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SNAP_AT = 0.44; // centre crossing this share of the viewport arms the zone
const EDGE = 18; // inset of the snapped window, px
const GLIDE = 0.8; // seconds of the snap glide
const TILT = 5; // max drag tilt, degrees
const PULL = 0.12; // magnetic pull toward the armed zone
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('[data-panel]');
const zones = {
  left: document.querySelector('[data-zone="left"]'),
  right: document.querySelector('[data-zone="right"]'),
};
const clamp = gsap.utils.clamp;
const baseLeft = panel.offsetLeft;
const baseTop = panel.offsetTop;

let x = 0;
let y = 0;
let grabX = 0;
let grabY = 0;
let lastX = 0;
let side = null;
let dragging = false;

const tiltTo = gsap.quickTo(panel, 'rotation', { duration: 0.3, ease: 'power2.out' });

function setZone(which) {
  Object.entries(zones).forEach(([key, zone]) => {
    const on = key === which;
    gsap.to(zone, { opacity: on ? 1 : 0, scale: on ? 1 : 0.96, duration: 0.3, ease: 'power2.out' });
  });
}

panel.addEventListener('pointerdown', (event) => {
  dragging = true;
  panel.setPointerCapture(event.pointerId);
  grabX = event.clientX - x;
  grabY = event.clientY - y;
  lastX = event.clientX;
  panel.classList.add('is-drag');
});

panel.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  x = event.clientX - grabX;
  y = event.clientY - grabY;
  const r = panel.getBoundingClientRect();
  y = clamp(-(baseTop - 34), window.innerHeight - r.height - 14 - baseTop, y);
  x = clamp(-(baseLeft + r.width - 150), window.innerWidth - baseLeft - 150, x);
  tiltTo(clamp(-TILT, TILT, (event.clientX - lastX) * 0.55));
  lastX = event.clientX;
  const cx = r.left + r.width / 2;
  const next = cx < window.innerWidth * SNAP_AT ? 'left' : cx > window.innerWidth * (1 - SNAP_AT) ? 'right' : null;
  if (next === 'left') x -= clamp(0, 30, (window.innerWidth * SNAP_AT - cx) * PULL);
  if (next === 'right') x += clamp(0, 30, (cx - window.innerWidth * (1 - SNAP_AT)) * PULL);
  if (next !== side) {
    side = next;
    setZone(side);
  }
  gsap.set(panel, { x, y });
});

function release() {
  if (!dragging) return;
  dragging = false;
  panel.classList.remove('is-drag');
  tiltTo(0);
  if (side) snap(side);
  side = null;
}

function snap(which) {
  const r = panel.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = vw / 2 - EDGE - 6;
  const h = vh - 38 - 14;
  const left = which === 'left' ? EDGE : vw / 2 + 6;
  const top = 38;
  x += left - r.left;
  y += top - r.top;
  setZone(null);
  gsap.to(panel, {
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    duration: GLIDE,
    ease: 'power3.inOut',
  });
}

panel.addEventListener('pointerup', release);
panel.addEventListener('pointercancel', release);
