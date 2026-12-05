/**
 * Clipboard history stack. Copying something (a Copy button in the document, or clicking a
 * card in the tray) pushes it to the top of the stack: the clicked card pulses with a teal
 * ring, bounces, and rises to first place with a Flip move while the other cards slide down
 * to make room, a "Copied" chip flashes above it, and the tray badge ticks. The tray loads
 * with the stack sliding in from the top.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const RISE_TIME = 0.68; // seconds for the stack reorder
const PULSE_TIME = 1.2; // seconds for the expanding teal ring
const CHIP_HOLD = 1.3; // seconds the Copied chip stays visible
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const countEl = document.querySelector('[data-count]');

const cards = () => [...stack.querySelectorAll('.card')];

gsap.from(cards(), { y: -18, autoAlpha: 0, duration: 0.5, ease: 'power3.out', stagger: 0.09, delay: 0.15 });

function recopy(card) {
  const wasTop = card === stack.firstElementChild;
  const timeEl = card.querySelector('.ctime');
  const copies = Number((timeEl.textContent.match(/copied (\d+)×/) || [0, 1])[1]) + 1;
  timeEl.textContent = wasTop ? `just now · copied ${copies}×` : 'just now';
  if (!wasTop) {
    const state = Flip.getState(cards());
    stack.prepend(card);
    Flip.from(state, { duration: RISE_TIME, ease: 'power2.inOut' });
  }
  gsap.timeline()
    .to(card, { scale: 1.05, duration: 0.16, ease: 'power2.out' })
    .to(card, { scale: 1, duration: 0.55, ease: 'elastic.out(1, 0.45)' });
  gsap.fromTo(
    card,
    { boxShadow: '0 0 0 0 rgba(94, 234, 212, 0.5)' },
    { boxShadow: '0 0 0 20px rgba(94, 234, 212, 0)', duration: PULSE_TIME, ease: 'power2.out', clearProps: 'boxShadow' }
  );
  const chip = card.querySelector('[data-chip]');
  gsap.killTweensOf(chip);
  gsap.fromTo(chip, { autoAlpha: 0, y: 7 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' });
  gsap.to(chip, { autoAlpha: 0, y: -5, duration: 0.4, delay: CHIP_HOLD });
  gsap.fromTo(countEl, { scale: 1 }, { scale: 1.28, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' });
}

stack.addEventListener('click', (event) => {
  const card = event.target.closest('.card');
  if (card) recopy(card);
});

// Copy buttons in the document push a fresh card into the tray.
const ICONS = {
  code: '<svg viewBox="0 0 24 24"><path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4"/></svg>',
  quote: '<svg viewBox="0 0 24 24"><path d="M7.5 7h4v4a4 4 0 0 1-4 4zM14.5 7h4v4a4 4 0 0 1-4 4z"/></svg>',
};

document.querySelectorAll('[data-copy]').forEach((block) => {
  const kind = block.dataset.copy;
  block.querySelector('.copy-btn').addEventListener('click', () => {
    const text = kind === 'code' ? '.launch-card { radius 12 }' : '“Move the launch a week later…”';
    const state = Flip.getState(cards());
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.dataset.card = 'new';
    card.innerHTML = `
      <span class="cicon ci-code">${ICONS[kind]}</span>
      <span class="cbody"><b class="${kind === 'code' ? 'mono' : ''}">${text}</b><span class="ctime">just now · copied 1×</span></span>
      <span class="chip" data-chip>Copied ✓</span>`;
    stack.prepend(card);
    countEl.textContent = cards().length;
    Flip.from(state, { duration: RISE_TIME, ease: 'power2.inOut' });
    gsap.from(card, { y: -22, autoAlpha: 0, duration: 0.5, ease: 'power3.out' });
    gsap.fromTo(countEl, { scale: 1 }, { scale: 1.28, duration: 0.18, yoyo: true, repeat: 1, ease: 'power2.out' });
  });
});
