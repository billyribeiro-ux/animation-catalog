/**
 * Grid reorder with the View Transitions API.
 *
 * Each plate owns a unique `view-transition-name`, so the browser captures every card as its
 * own layer. Shuffling only changes the grid `order` inside `document.startViewTransition`;
 * the groups then animate each card from its old slot to the new one — no measuring, no
 * bookkeeping. Clicking again reshuffles; clicks are ignored while a transition is running.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_DURATION = 2.2; // seconds a plate takes to reach its new slot
const MOVE_EASE = 'cubic-bezier(0.68, 0, 0.26, 1)'; // travel curve of every plate
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
root.style.setProperty('--move-duration', `${MOVE_DURATION}s`);
root.style.setProperty('--move-ease', MOVE_EASE);

const grid = document.querySelector('[data-grid]');
const cards = [...grid.querySelectorAll('.plate')];
const orderNo = document.querySelector('[data-order-no]');
const shuffleButton = document.querySelector('[data-shuffle]');
let running = false;
let shuffles = 1;

shuffleButton.addEventListener('click', () => {
  if (running) return;
  // Fisher–Yates until the arrangement really changes.
  let permutation;
  do {
    permutation = cards.map((_, index) => index);
    for (let index = permutation.length - 1; index > 0; index--) {
      const swap = Math.floor(Math.random() * (index + 1));
      [permutation[index], permutation[swap]] = [permutation[swap], permutation[index]];
    }
  } while (permutation.every((value, index) => value === index));

  const apply = () => {
    cards.forEach((card, index) => {
      card.style.order = permutation[index];
    });
    shuffles += 1;
    orderNo.textContent = `No. ${shuffles}`;
  };
  if (!document.startViewTransition) {
    apply();
    return;
  }
  running = true;
  const t = document.startViewTransition(apply);
  t.ready.catch(() => {});
  t.finished
    .then(() => {
      running = false;
    })
    .catch(() => {
      running = false;
    });
});
