/**
 * Inline compose morph: clicking "New card" grows the button into a card-sized inline
 * composer (the label falls away, the editor rises in); pressing Enter drops the draft
 * into the lane as a card that springs in while the composer folds back into a button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_H = 152; // composer height in px
const GROW = 1.5; // seconds for the button-to-composer growth
const OWNER = 'BM'; // initials stamped on added cards
// ---------------------------------------------------------------------------------------------

const composer = document.querySelector('[data-composer]');
const face = document.querySelector('[data-face]');
const ui = document.querySelector('[data-ui]');
const ta = ui.querySelector('textarea');
const cancelBtn = ui.querySelector('[data-cancel]');
const cardsBox = document.querySelector('[data-cards]');
const countEl = document.querySelector('[data-count]');

let count = Number(countEl.textContent);
let open = false;

const morph = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } });
morph
  .to(composer, { height: OPEN_H, backgroundColor: '#1d2a22', borderColor: 'rgba(89,217,160,0.85)', duration: GROW }, 0)
  .to(face, { autoAlpha: 0, y: -8, duration: 0.35, ease: 'power2.in' }, 0)
  .fromTo(ui, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: GROW * 0.62, ease: 'power2.out' }, GROW * 0.36);

const openComposer = () => {
  if (open) return;
  open = true;
  morph.play();
  gsap.delayedCall(GROW * 0.4, () => {
    ui.style.pointerEvents = 'auto';
    ta.focus();
  });
};

const closeComposer = () => {
  if (!open) return;
  open = false;
  ta.blur();
  ui.style.pointerEvents = 'none';
  morph.reverse();
};

const addCard = () => {
  const title = ta.value.trim() || 'Untitled card';
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = `<div class="card-in"><h3></h3><p class="meta"><span class="tag new">New</span><span class="who">${OWNER}</span>· just now</p></div>`;
  card.querySelector('h3').textContent = title;
  cardsBox.prepend(card);
  gsap.from(card, { y: -16, scale: 0.94, autoAlpha: 0, duration: 0.7, ease: 'back.out(1.9)' });
  countEl.textContent = ++count;
  gsap.fromTo(countEl, { scale: 1.4, color: '#59d9a0' }, { scale: 1, color: '#7d938a', duration: 0.5, ease: 'power2.out' });
  ta.value = '';
  closeComposer();
};

composer.addEventListener('click', (e) => {
  if (!open) openComposer();
  else if (e.target.closest('[data-cancel]')) closeComposer();
});
composer.addEventListener('keydown', (e) => {
  if (!open && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    openComposer();
    return;
  }
  if (!open) return;
  if (e.key === 'Enter' && !e.shiftKey && e.target === ta) {
    e.preventDefault();
    addCard();
  } else if (e.key === 'Escape') {
    closeComposer();
  }
});

// Entrance.
gsap.from('.lane', { y: 16, autoAlpha: 0, duration: 0.6, stagger: 0.09, ease: 'power2.out' });
