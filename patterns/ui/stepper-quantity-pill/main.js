/**
 * Quantity pill: an "Add" pill morphs into a "− 1 +" stepper. The label rolls up and out,
 * the controls rise in from below while the pill's width eases to fit, and minus at one
 * collapses it back. Line totals and the bag summary update with each change.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the full Add → stepper morph
const EASE_WIDTH = 'power2.inOut'; // width easing
const STEP_STAGGER = 0.09; // seconds between the −, count and + arriving
const ADD_W = 94; // resting pill width in px
const QTY_W = 150; // expanded stepper width in px
const POP_DURATION = 0.5; // seconds for the count pop on each change
// ---------------------------------------------------------------------------------------------

const fmt = (n) => `$${n.toFixed(2)}`;

const state = { items: 0, subtotal: 0 };
const subtotalEl = document.querySelector('[data-subtotal]');
const itemsEl = document.querySelector('[data-items]');
const itemsLabel = document.querySelector('[data-items-label]');

function bump(delta, price) {
  state.items += delta;
  state.subtotal += delta * price;
  itemsEl.textContent = String(state.items);
  itemsLabel.textContent = state.items === 1 ? 'item' : 'items';
  subtotalEl.textContent = fmt(state.subtotal);
  gsap.fromTo(subtotalEl, { autoAlpha: 0.25, y: 5 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' });
}

function makePill(root, startOpen = false) {
  const price = Number(root.dataset.price);
  const addLabel = root.querySelector('[data-add-label]');
  const qty = root.querySelector('[data-qty]');
  const steps = [...root.querySelectorAll('.step')];
  const countEl = root.querySelector('[data-count]');
  const totalEl = root.closest('.line').querySelector('[data-line-total]');
  let count = 0;

  const tl = gsap.timeline({ paused: true });
  tl.to(root, { width: QTY_W, duration: DURATION, ease: EASE_WIDTH }, 0)
    .to(addLabel, { yPercent: -150, autoAlpha: 0, duration: DURATION * 0.42, ease: 'power2.in' }, 0)
    .to(qty, { autoAlpha: 1, duration: 0.01, ease: 'none' }, DURATION * 0.44)
    .fromTo(
      steps,
      { yPercent: 160, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: DURATION * 0.34, ease: 'power3.out', stagger: STEP_STAGGER },
      DURATION * 0.46
    );

  const setCount = (value) => {
    count = value;
    countEl.textContent = String(count);
    gsap.fromTo(countEl, { scale: 0.55 }, { scale: 1, duration: POP_DURATION, ease: 'back.out(2.4)' });
  };

  const apply = (delta) => {
    bump(delta, price);
    totalEl.textContent = count === 0 ? '—' : fmt(count * price);
    gsap.fromTo(totalEl, { autoAlpha: 0.3 }, { autoAlpha: 1, duration: 0.4, ease: 'power2.out' });
  };

  const open = () => {
    if (count > 0) return;
    count = 1;
    countEl.textContent = '1';
    apply(1);
    tl.timeScale(1).play();
  };
  const close = () => {
    count = 0;
    tl.timeScale(1.5).reverse();
  };

  root.addEventListener('click', open);
  root.querySelector('[data-plus]').addEventListener('click', (event) => {
    event.stopPropagation();
    if (count === 0) return;
    setCount(count + 1);
    apply(1);
  });
  root.querySelector('[data-minus]').addEventListener('click', (event) => {
    event.stopPropagation();
    if (count > 1) {
      setCount(count - 1);
      apply(-1);
    } else if (count === 1) {
      apply(-1);
      close();
    }
  });

  if (startOpen) {
    count = 1;
    countEl.textContent = '1';
    tl.progress(1);
    apply(1);
  }
}

const pills = [...document.querySelectorAll('[data-pill]')];
pills.forEach((pill, index) => makePill(pill, index === 1));
