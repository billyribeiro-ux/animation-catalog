/**
 * Chips dragged between groups.
 *
 * A chip leaves its list the moment it is pressed (position: fixed) and follows the pointer.
 * When the pointer enters the other group, a flashing landing slot opens there — the group's
 * chips shuffle down with Flip — and the chip flies onto the slot while both count badges
 * preview the swap live. Release commits with a final Flip into the slot; releasing anywhere
 * else Flips the chip back into the ghost it left behind.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLY_STIFFNESS = 10; // 1/s: how fast the chip homes onto the slot while hovering the target
const FOLLOW_STIFFNESS = 26; // 1/s: how tightly the chip tracks the pointer in free space
const SLOT_S = 0.38; // seconds for the Flip that opens the landing slot
const SETTLE_S = 0.52; // seconds for the final Flip into the receiving list
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

const SETLIST = [
  ['Night ferry', '4:12', '#7fd1ff'],
  ['Cold open', '2:58', '#ffb35c'],
];
const BOARD = [
  ['Signal fade', '3:41', '#9fe870'],
  ['Rust and rhyme', '5:06', '#ff8a5c'],
  ['Half light', '3:22', '#7fd1ff'],
  ['Undertow', '4:47', '#c99cff'],
  ['Last bus', '2:35', '#ffd35c'],
];

const lists = {
  setlist: document.querySelector('[data-list="setlist"]'),
  board: document.querySelector('[data-list="board"]'),
};
const badges = {
  setlist: document.querySelector('[data-badge="setlist"]'),
  board: document.querySelector('[data-badge="board"]'),
};
const groups = {};
document.querySelectorAll('[data-group]').forEach((el) => {
  groups[el.dataset.group] = el;
});

const makeChip = ([name, time, dot], key, lead) => {
  const chip = document.createElement('div');
  chip.className = 'chip';
  chip.dataset.chip = '';
  if (lead) chip.dataset.lead = '';
  chip.style.setProperty('--dot', dot);
  chip.innerHTML = `<i></i><b>${name}</b><span>${time}</span>`;
  lists[key].appendChild(chip);
  return chip;
};
SETLIST.forEach((c) => makeChip(c, 'setlist', false));
BOARD.forEach((c, i) => makeChip(c, 'board', i === 0));

const countChips = (key) => lists[key].querySelectorAll('[data-chip]').length;
const setCounts = (preview) => {
  badges.setlist.textContent = countChips('setlist') + (preview ? 1 : 0);
  badges.board.textContent = countChips('board') - (preview ? 1 : 0);
  badges.setlist.classList.toggle('add', !!preview);
  badges.board.classList.toggle('rm', !!preview);
};

let drag = null;

const groupRects = () => ({
  setlist: groups.setlist.getBoundingClientRect(),
  board: groups.board.getBoundingClientRect(),
});

const seat = (key) => {
  groups[key].classList.add('over');
  const state = Flip.getState(lists[key].children);
  const slot = document.createElement('div');
  slot.className = 'slot';
  lists[key].appendChild(slot);
  drag.slot = slot;
  Flip.from(state, { duration: SLOT_S, ease: 'power2.out' });
};

const unseat = (key) => {
  groups[key].classList.remove('over');
  if (!drag.slot) return;
  const state = Flip.getState(lists[key].children);
  drag.slot.remove();
  drag.slot = null;
  Flip.from(state, { duration: SLOT_S, ease: 'power2.out' });
};

document.querySelectorAll('[data-chip]').forEach((chip) => {
  chip.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    chip.setPointerCapture(event.pointerId);
    const rect = chip.getBoundingClientRect();
    drag = {
      chip,
      originKey: chip.closest('[data-list]').dataset.list,
      ox: rect.left,
      oy: rect.top,
      grabX: event.clientX - rect.left,
      grabY: event.clientY - rect.top,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      over: null,
      ghost: null,
      slot: null,
    };
    chip.classList.add('dragging');
    chip.style.width = `${rect.width}px`;
    chip.style.left = `${rect.left}px`;
    chip.style.top = `${rect.top}px`;
    gsap.set(chip, { x: 0, y: 0, scale: 1.03 });
    const state = Flip.getState(lists[drag.originKey].children);
    drag.ghost = document.createElement('div');
    drag.ghost.className = 'ghost';
    lists[drag.originKey].insertBefore(drag.ghost, chip);
    Flip.from(state, { duration: 0.32, ease: 'power2.out' });
    setCounts(false);
  });
});

document.addEventListener('pointermove', (event) => {
  if (!drag) return;
  const rects = groupRects();
  let over = null;
  Object.keys(rects).forEach((key) => {
    if (key === drag.originKey) return;
    const r = rects[key];
    if (event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom) over = key;
  });
  drag.tx = event.clientX - drag.grabX - drag.ox;
  drag.ty = event.clientY - drag.grabY - drag.oy;
  if (over !== drag.over) {
    if (drag.over) unseat(drag.over);
    if (over) seat(over);
    drag.over = over;
    setCounts(!!over);
  }
  if (drag.over && drag.slot) {
    const sr = drag.slot.getBoundingClientRect();
    drag.tx = sr.left - drag.ox;
    drag.ty = sr.top - drag.oy;
  }
});

gsap.ticker.add((time, deltaMS) => {
  if (!drag) return;
  const dt = Math.min(0.05, Math.max(deltaMS, 1) / 1000);
  const k = 1 - Math.exp(-dt * (drag.over ? FLY_STIFFNESS : FOLLOW_STIFFNESS));
  drag.x += (drag.tx - drag.x) * k;
  drag.y += (drag.ty - drag.y) * k;
  gsap.set(drag.chip, { x: drag.x, y: drag.y });
});

const finish = () => {
  if (!drag) return;
  const { chip, originKey, over, ghost, slot } = drag;
  const landingKey = over || originKey;
  const state = Flip.getState(chip);
  chip.classList.remove('dragging');
  chip.style.width = '';
  chip.style.left = '';
  chip.style.top = '';
  gsap.set(chip, { clearProps: 'x,y,scale' });
  if (slot) slot.replaceWith(chip);
  else lists[landingKey].insertBefore(chip, ghost);
  if (ghost) ghost.remove();
  Object.values(groups).forEach((g) => g.classList.remove('over'));
  Flip.from(state, { duration: SETTLE_S, ease: over ? 'power2.inOut' : 'power3.inOut' });
  const badge = badges[landingKey];
  gsap.fromTo(badge, { scale: 1.25 }, { scale: 1, duration: 0.35, ease: 'power2.out' });
  drag = null;
  setCounts(false);
};

document.addEventListener('pointerup', finish);
document.addEventListener('pointercancel', finish);
