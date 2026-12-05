/**
 * Same-group toast cluster. Clicking the fanned stack zips the group down into one counter
 * chip whose count ticks up as the cards merge; clicking the chip re-fans the full stack.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIDE = 58; // px between fanned toasts
const MERGE_STAGGER = 0.09; // seconds between cards zipping into the group
const FAN_STAGGER = 0.06; // seconds between cards returning to their slots
// ---------------------------------------------------------------------------------------------

const cluster = document.querySelector('[data-cluster]');
const chip = cluster.querySelector('[data-chip]');
const countEl = chip.querySelector('[data-count]');

const NOTES = [
  ['MK', 'Mara Kess', '4:02 pm', 'pulled the Q4 forecast into the deck'],
  ['IR', 'Ilya Renner', '4:07 pm', 'flagged the CDN invoice as a duplicate'],
  ['SP', 'Sena Park', '4:11 pm', 'approved the pricing page copy'],
  ['TM', 'Theo Marsh', '4:15 pm', 'asked for one more pass on the intro'],
  ['AL', 'Ada Lune', '4:19 pm', 'attached the signed brief — v3'],
];

const toasts = NOTES.map(([initials, name, time, text]) => {
  const el = document.createElement('article');
  el.className = 'toast';
  el.innerHTML = `
    <header class="t-head">
      <span class="avatar">${initials}</span>
      <span class="t-who"><b>${name}</b><time>${time}</time></span>
      <span class="t-tag">#forecast</span>
    </header>
    <p class="t-body">${text}</p>`;
  cluster.insertBefore(el, chip);
  return el;
});

const seat = (i) => ({
  y: -(toasts.length - 1 - i) * STRIDE,
  rotation: (i - 2) * 1.6,
  scale: 1 - (toasts.length - 1 - i) * 0.016,
});
toasts.forEach((el, i) => gsap.set(el, { ...seat(i), transformOrigin: '50% 100%' }));

let collapsed = false;
let busy = false;

cluster.addEventListener('click', () => {
  if (busy) return;
  if (collapsed) expand();
  else collapse();
});

function collapse() {
  busy = true;
  const tick = { v: 1 };
  gsap
    .timeline({ onComplete: () => { busy = false; collapsed = true; } })
    .to(
      toasts.slice(0, 4),
      { y: 0, rotation: 0, scale: 0.9, autoAlpha: 0, duration: 0.5, stagger: MERGE_STAGGER, ease: 'power3.in' },
      0
    )
    .to(toasts[4], { scale: 0.92, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, 0.62)
    .add(() => {
      countEl.textContent = '1';
      chip.hidden = false;
    }, 0.92)
    .fromTo(
      chip,
      { autoAlpha: 0, y: 26, scale: 0.8 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.52, ease: 'back.out(2.2)' },
      0.94
    )
    .to(
      tick,
      {
        v: 5,
        duration: 0.55,
        ease: 'power2.out',
        onUpdate: () => {
          countEl.textContent = String(Math.round(tick.v));
        },
      },
      1.02
    );
}

function expand() {
  busy = true;
  const tl = gsap.timeline({ onComplete: () => { busy = false; collapsed = false; } });
  tl.to(chip, { autoAlpha: 0, y: 22, scale: 0.85, duration: 0.3, ease: 'power2.in' }, 0).add(() => {
    chip.hidden = true;
  }, 0.32);
  toasts.forEach((el, i) => {
    tl.fromTo(
      el,
      { y: 30, rotation: (i - 2) * 5, scale: 0.88, autoAlpha: 0 },
      { ...seat(i), autoAlpha: 1, duration: 0.62, ease: 'back.out(1.7)' },
      0.14 + i * FAN_STAGGER
    );
  });
}
