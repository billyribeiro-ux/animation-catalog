/**
 * Drag-to-reorder tab strip with live FLIP swaps.
 *
 * The pressed tab follows the pointer along the strip. Every time its center crosses a
 * neighbour's midpoint the two trade DOM slots and Flip animates the displaced tabs into their
 * new spots while the drag continues, so reordering is visible mid-drag, not only after
 * release. Dragging past either end meets rubber-band resistance, and on release the tab
 * eases back onto its slot. A press without movement is a normal tab click.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_TIME = 0.32; // seconds a displaced tab takes to reach its new slot
const SETTLE_TIME = 0.45; // seconds the dragged tab takes to land on release
const EDGE_RESIST = 0.3; // share of the overshoot kept while rubber-banding past an end
const CLICK_SLOP = 6; // pointer travel under this many px counts as a click
// ---------------------------------------------------------------------------------------------

const PAGES = {
  atlas: { domain: 'atlas.dev/spec', title: 'Atlas — Specification', body: 'The specification draft covers replay timing, easing presets and the export pipeline. Reviewers left twelve comments; three still block the merge.', img: '/assets/abstract-03.jpg' },
  mail: { domain: 'mail.studio/inbox', title: 'Inbox — 4 unread', body: 'Morning batch: the print vendor confirmed margins, legal wants one more pass on the licensing rider, and a reader wrote in about the spacing article.', img: '/assets/abstract-05.jpg' },
  board: { domain: 'board.studio/cover', title: 'Cover — Studio board', body: 'Cover exploration for the autumn issue. Two directions are on the table; the collage route needs a second pass on the grid rhythm before Friday.', img: '/assets/abstract-06.jpg' },
  cal: { domain: 'cal.studio/week', title: 'Week — Calendar', body: 'Print checks Tuesday, the motion review moved to Wednesday at two, and Thursday holds the whole afternoon for the spec read-through.', img: '/assets/abstract-07.jpg' },
  notes: { domain: 'notes.studio/standup', title: 'Standup — Notes', body: 'Yesterday: shipped the tab strip. Today: reorder physics and the overflow fold. Blockers: none — the font subset landed overnight.', img: '/assets/abstract-02.jpg' },
  radio: { domain: 'radio.tempo.fm', title: 'Radio — Tempo', body: 'Now playing a slow crate-digging session: three B-sides and a ambient cut from the archive queue, mixed live at half speed.', img: '/assets/abstract-08.jpg' },
};

const strip = document.querySelector('[data-strip]');
const address = document.querySelector('[data-address]');
const content = document.querySelector('[data-content]');
const titleEl = document.querySelector('[data-c-title]');
const bodyEl = document.querySelector('[data-c-body]');
const imgEl = document.querySelector('[data-c-img]');

const tabs = () => [...strip.querySelectorAll('.tab:not(.is-closed)')];
let drag = null;

function nearestTab(x) {
  let best = null;
  let bestDistance = Infinity;
  tabs().forEach((tab) => {
    const center = tab.offsetLeft + tab.offsetWidth / 2;
    const distance = Math.abs(center - x);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = tab;
    }
  });
  return best;
}

function setTabX(tab, x) {
  gsap.set(tab, { x });
}

// Trade the dragged tab with its neighbour and FLIP everyone else into place.
function reorder(tab, dir) {
  const others = tabs().filter((t) => t !== tab);
  const state = Flip.getState(others);
  const slotShift = tab.offsetWidth + 8;
  if (dir === 'left') {
    strip.insertBefore(tab, tab.previousElementSibling);
    drag.dx += slotShift;
  } else {
    strip.insertBefore(tab.nextElementSibling, tab);
    drag.dx -= slotShift;
  }
  Flip.from(state, { duration: SWAP_TIME, ease: 'power2.out' });
  setTabX(tab, drag.dx);
}

function swapCheck() {
  for (let guard = 0; guard < 8; guard++) {
    const list = tabs();
    const i = list.indexOf(drag.tab);
    if (i < 0) return;
    const center = drag.tab.offsetLeft + drag.tab.offsetWidth / 2 + drag.dx;
    const prev = list[i - 1];
    const next = list[i + 1];
    if (prev && center < prev.offsetLeft + prev.offsetWidth / 2) reorder(drag.tab, 'left');
    else if (next && center > next.offsetLeft + next.offsetWidth / 2) reorder(drag.tab, 'right');
    else return;
  }
}

strip.addEventListener('pointerdown', (event) => {
  if (event.target.closest('.x')) return;
  const localX = event.clientX - strip.getBoundingClientRect().left;
  const tab = event.target.closest('.tab') || nearestTab(localX);
  if (!tab) return;
  event.preventDefault();
  tab.setPointerCapture(event.pointerId);
  drag = { tab, startX: event.clientX, dx: 0, moved: false };
  tab.classList.add('is-dragging');
  gsap.killTweensOf(tab);
  gsap.to(tab, { scale: 1.04, duration: 0.2, ease: 'power2.out' });
});

strip.addEventListener('pointermove', (event) => {
  if (!drag) return;
  let dx = event.clientX - drag.startX;
  drag.moved = drag.moved || Math.abs(dx) > CLICK_SLOP;

  // Rubber-band past the first and last slots.
  const minX = 10 - drag.tab.offsetLeft;
  const maxX = strip.clientWidth - 10 - drag.tab.offsetWidth - drag.tab.offsetLeft;
  const over = dx < minX ? dx - minX : dx > maxX ? dx - maxX : 0;
  if (over) dx = (dx < minX ? minX : maxX) + over * EDGE_RESIST;

  drag.dx = dx;
  setTabX(drag.tab, dx);
  if (drag.moved) swapCheck();
});

function endDrag(event) {
  if (!drag) return;
  const { tab, moved } = drag;
  drag = null;
  tab.classList.remove('is-dragging');
  gsap.to(tab, { x: 0, scale: 1, duration: SETTLE_TIME, ease: 'power3.out' });
  if (!moved) activate(tab);
  void event;
}

strip.addEventListener('pointerup', endDrag);
strip.addEventListener('pointercancel', endDrag);

function activate(tab) {
  tabs().forEach((t) => t.classList.toggle('is-active', t === tab));
  const page = PAGES[tab.dataset.page];
  if (!page) return;
  address.textContent = page.domain;
  titleEl.textContent = page.title;
  bodyEl.textContent = page.body;
  imgEl.src = page.img;
  gsap.fromTo(content, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' });
}

// Closing a tab folds its slot shut with Flip.
strip.querySelectorAll('.x').forEach((btn) => {
  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    const tab = btn.closest('.tab');
    const open = tabs();
    if (open.length <= 1) return;
    const state = Flip.getState(open);
    const wasActive = tab.classList.contains('is-active');
    tab.classList.add('is-closed');
    Flip.from(state, {
      duration: 0.4,
      ease: 'power3.inOut',
      absolute: true,
      onLeave: (els) =>
        gsap.fromTo(els, { opacity: 1, transformOrigin: 'center bottom' }, { opacity: 0, scale: 0.5, duration: 0.25, ease: 'power2.in' }),
    });
    if (wasActive) {
      const rest = tabs();
      if (rest.length) activate(rest[0]);
    }
  });
});

const first = tabs()[0];
if (first && !first.classList.contains('is-active')) activate(first);
