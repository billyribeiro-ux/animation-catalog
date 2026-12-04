/**
 * Safe dial crack open: the dial spins left, right, then left again, the needle flashes at
 * each stop, the handle turns and the bolts withdraw, and the whole steel door swings open
 * on its left hinge to reveal the reserve room behind it. Sealing runs the same moves back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DIAL_TURNS = [-150, 105, -80]; // degrees of each dial spin, left / right / left
const HANDLE_TURN = -90; // degrees the handle turns to withdraw the bolts
const SWING_DEGREES = -100; // how far the door swings on its hinge
const SWING_SECONDS = 0.95; // duration of the door swing
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const door = document.querySelector('[data-door]');
const dialRot = document.querySelector('[data-dial-rot]');
const needle = document.querySelector('[data-needle]');
const handle = document.querySelector('[data-handle]');
const bolts = [...document.querySelectorAll('.bolt')];
let busy = false;
let open = false;

// Build the dial face: one hundred ticks with numbers every five, all inside the rotating group.
for (let i = 0; i < 100; i++) {
  const angle = (i / 100) * Math.PI * 2;
  const major = i % 5 === 0;
  const r1 = major ? 160 : 170;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', 200 + Math.sin(angle) * r1);
  line.setAttribute('y1', 200 - Math.cos(angle) * r1);
  line.setAttribute('x2', 200 + Math.sin(angle) * 186);
  line.setAttribute('y2', 200 - Math.cos(angle) * 186);
  line.setAttribute('stroke', major ? '#c9a35c' : '#8a94a0');
  line.setAttribute('stroke-width', major ? 3 : 2);
  dialRot.appendChild(line);
  if (major) {
    const text = document.createElementNS(NS, 'text');
    text.setAttribute('x', 200 + Math.sin(angle) * 143);
    text.setAttribute('y', 200 - Math.cos(angle) * 143 + 6);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('font-family', 'ui-monospace, Menlo, monospace');
    text.setAttribute('font-size', '17');
    text.setAttribute('fill', '#c3ccd6');
    text.textContent = String(i);
    dialRot.appendChild(text);
  }
}
gsap.set(dialRot, { svgOrigin: '200 200', rotation: 0 });
gsap.set(handle, { svgOrigin: '100 100', rotation: 0 });

function crack() {
  if (busy || open) return;
  busy = true;
  const flash = { backgroundColor: '#ffd98a', duration: 0.06, yoyo: true, repeat: 1 };
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      open = true;
    },
  });
  tl.to(dialRot, { rotation: DIAL_TURNS[0], duration: 0.3, ease: 'power2.inOut' }, 0)
    .to(needle, flash, 0.3)
    .to(dialRot, { rotation: DIAL_TURNS[1], duration: 0.34, ease: 'power2.inOut' }, 0.42)
    .to(needle, flash, 0.76)
    .to(dialRot, { rotation: DIAL_TURNS[2], duration: 0.38, ease: 'power2.inOut' }, 0.88)
    .to(needle, flash, 1.26)
    .to(handle, { rotation: HANDLE_TURN, duration: 0.36, ease: 'power2.inOut' }, 1.3)
    .fromTo(door, { x: 0 }, { x: 5, duration: 0.05, repeat: 5, yoyo: true, ease: 'none' }, 1.34)
    .to(bolts, { xPercent: -140, duration: 0.35, ease: 'power2.in', stagger: 0.035 }, 1.4)
    .to(door, { rotationY: SWING_DEGREES, duration: SWING_SECONDS, ease: 'power2.inOut' }, 1.56)
    .set(door, { autoAlpha: 0 }, 1.56 + SWING_SECONDS);
}

function seal() {
  if (busy || !open) return;
  busy = true;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
      open = false;
    },
  });
  tl.set(door, { autoAlpha: 1 })
    .to(door, { rotationY: 0, duration: 0.9, ease: 'power2.inOut' })
    .to(handle, { rotation: 0, duration: 0.4, ease: 'power2.inOut' }, '-=0.15')
    .to(bolts, { xPercent: 0, duration: 0.3, stagger: 0.03, ease: 'power2.out' }, '-=0.1');
}

document.querySelector('[data-crack]').addEventListener('click', crack);
document.querySelector('[data-seal]').addEventListener('click', seal);
