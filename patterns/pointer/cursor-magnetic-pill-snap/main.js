/**
 * Magnetic pill cursor: a small ring follows the pointer; over any [data-magnetic]
 * control it stretches into an outline pill that wraps the control's bounds, while
 * the control itself leans a few pixels toward the pointer. On leave, both spring back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 15; // how quickly the free cursor catches up with the pointer
const PAD = 12; // gap between the pill outline and the control it wraps
const MORPH = 0.45; // seconds for the dot-to-pill morph
const PULL = 0.16; // fraction of the pointer offset the control leans by (max 16px)
const IDLE_SIZE = 34; // px diameter of the free cursor
// ---------------------------------------------------------------------------------------------

const cursor = document.querySelector('[data-cursor]');
const shape = document.querySelector('[data-shape]');
const dot = document.querySelector('[data-dot]');
const controls = Array.from(document.querySelectorAll('[data-magnetic]'));

const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const pos = { x: pointer.x, y: pointer.y };
let locked = null; // the control whose pill the cursor currently wears
const home = { x: pointer.x, y: pointer.y }; // centre of that control

gsap.set(shape, { width: IDLE_SIZE, height: IDLE_SIZE });

window.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
});

controls.forEach((el) => {
  el.addEventListener('pointerenter', () => {
    const r = el.getBoundingClientRect();
    home.x = r.left + r.width / 2;
    home.y = r.top + r.height / 2;
    locked = el;
    gsap.to(shape, {
      width: r.width + PAD,
      height: r.height + PAD,
      backgroundColor: 'rgba(255, 178, 87, 0.08)',
      duration: MORPH,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(dot, { opacity: 0, scale: 0.3, duration: 0.25, overwrite: 'auto' });
  });

  el.addEventListener('pointerleave', () => {
    locked = null;
    gsap.to(shape, {
      width: IDLE_SIZE,
      height: IDLE_SIZE,
      backgroundColor: 'rgba(255, 178, 87, 0)',
      duration: MORPH,
      ease: 'power3.out',
      overwrite: 'auto',
    });
    gsap.to(dot, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
    gsap.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.5)', overwrite: 'auto' });
  });

  el.addEventListener('pointermove', (event) => {
    const r = el.getBoundingClientRect();
    const dx = gsap.utils.clamp(-16, 16, (event.clientX - (r.left + r.width / 2)) * PULL);
    const dy = gsap.utils.clamp(-16, 16, (event.clientY - (r.top + r.height / 2)) * PULL);
    gsap.to(el, { x: dx, y: dy, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
  });
});

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;
  const target = locked ? home : pointer;
  const a = 1 - Math.exp(-FOLLOW * dt);
  pos.x += (target.x - pos.x) * a;
  pos.y += (target.y - pos.y) * a;
  cursor.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
