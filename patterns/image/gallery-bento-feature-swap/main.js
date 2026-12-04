/**
 * Bento feature swap. Clicking a thumbnail trades places with the print in the
 * large feature slot: a Flip state is taken on the two figures, their DOM parents
 * are swapped, and Flip.from animates each one from its old rect to the new one,
 * so both prints physically travel across the grid while their cover crops adjust.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP = 2.2; // seconds one thumbnail-to-feature swap takes
const EASE = 'power3.inOut'; // travel curve; in-out reads as a deliberate swap
// ---------------------------------------------------------------------------------------------

const cells = gsap.utils.toArray('.cell');
let busy = false;

cells.forEach((cell) => {
  cell.addEventListener('click', () => {
    if (busy || cell.classList.contains('feature')) return;
    busy = true;

    const featureCell = document.querySelector('.cell.feature');
    const incoming = cell.querySelector('.print');
    const outgoing = featureCell.querySelector('.print');

    const state = Flip.getState([incoming, outgoing]);
    featureCell.appendChild(incoming);
    cell.appendChild(outgoing);

    incoming.style.zIndex = '6';
    outgoing.style.zIndex = '5';

    Flip.from(state, {
      duration: SWAP,
      ease: EASE,
      onComplete() {
        incoming.style.zIndex = '';
        outgoing.style.zIndex = '';
        busy = false;
      },
    });
  });
});

gsap.from(cells, { autoAlpha: 0, y: 22, duration: 0.7, ease: 'power2.out', stagger: 0.06 });
