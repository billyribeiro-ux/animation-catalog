/**
 * Avatar group fan. A team stack of overlapping avatar discs fans apart in a smooth arc
 * when the pointer rests on it: each card travels to its own slot, straightens, and a
 * name / role label rises beneath it. On leave the stack folds back into the overlap.
 * Idle motion is a gentle per-card bob so the group never sits perfectly still.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FAN_X = 268; // px between neighbouring slots in the open fan
const FAN_ROT = [-7, -3.5, 0, 3.5, 7]; // per-card rotation in the open fan
const FAN_Y = [16, 5, 0, 5, 16]; // per-card vertical arc in the open fan
const OPEN_DURATION = 1.05; // seconds for the fan to open
const OPEN_EASE = 'back.out(1.5)';
const IDLE_STEP = 22; // px offset between avatars in the closed stack
const IDLE_ROT = [-9, -4, 0, 4, 9]; // per-card tilt in the closed stack
// ---------------------------------------------------------------------------------------------

const MEMBERS = [
  { initials: 'ME', name: 'Mara Ellison', role: 'Creative director', tint: ['#c2502a', '#e8a87c'] },
  { initials: 'JA', name: 'Jules Aoki', role: 'Motion lead', tint: ['#31435c', '#7f9cc0'] },
  { initials: 'PN', name: 'Priya Nair', role: 'Producer', tint: ['#5c6f4c', '#a8bb90'] },
  { initials: 'TR', name: 'Tomás Rivera', role: 'Senior animator', tint: ['#6d4a9e', '#b9a0d8'] },
  { initials: 'AL', name: 'Ada Lindqvist', role: 'Type designer', tint: ['#b8862d', '#e6c878'] },
];

const stack = document.querySelector('[data-stack]');
const slots = [];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

MEMBERS.forEach((member, index) => {
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.style.setProperty('--bob', `${((index * 0.55) % 2.2).toFixed(2)}s`);
  slot.innerHTML = `
    <figure>
      <div class="avatar" style="background:linear-gradient(150deg, ${member.tint[0]}, ${member.tint[1]})">
        <span>${member.initials}</span>
      </div>
    </figure>
    <div class="label" data-label><b>${member.name}</b><i>${member.role}</i></div>`;
  stack.appendChild(slot);
  slots.push(slot);
});

const avatars = slots.map((slot) => slot.querySelector('.avatar'));
const labels = slots.map((slot) => slot.querySelector('[data-label]'));
const fanX = [-2, -1, 0, 1, 2].map((step) => step * FAN_X);

gsap.set(slots, { x: (i) => fanX[i] });
gsap.set(avatars, { x: (i) => (i - 2) * IDLE_STEP, rotation: (i) => IDLE_ROT[i] });
gsap.set(labels, { autoAlpha: 0, y: 14 });
// While stacked, the centre card sits on top of its neighbours.
avatars.forEach((el, i) => {
  el.style.zIndex = String(5 - Math.abs(i - 2));
});

let open = false;
function setOpen(state) {
  if (state === open) return;
  open = state;
  if (state) {
    gsap.to(avatars, {
      x: 0,
      y: (i) => FAN_Y[i],
      rotation: (i) => FAN_ROT[i],
      duration: OPEN_DURATION,
      ease: OPEN_EASE,
      stagger: { each: 0.05, from: 'center' },
      overwrite: 'auto',
    });
    gsap.to(labels, {
      autoAlpha: 1,
      y: 0,
      duration: 0.55,
      delay: 0.18,
      ease: 'power3.out',
      stagger: { each: 0.07, from: 'center' },
      overwrite: 'auto',
    });
  } else {
    gsap.to(avatars, {
      x: (i) => (i - 2) * IDLE_STEP,
      y: 0,
      rotation: (i) => IDLE_ROT[i],
      duration: 0.6,
      ease: 'power3.inOut',
      stagger: { each: 0.035, from: 'edges' },
      overwrite: 'auto',
    });
    gsap.to(labels, { autoAlpha: 0, y: 10, duration: 0.3, ease: 'power2.in', overwrite: 'auto' });
  }
}

if (reduced) {
  gsap.set(avatars, { x: 0, y: (i) => FAN_Y[i], rotation: (i) => FAN_ROT[i] });
  gsap.set(labels, { autoAlpha: 1, y: 0 });
} else {
  stack.addEventListener('pointerenter', () => setOpen(true));
  stack.addEventListener('pointerleave', () => setOpen(false));
}
