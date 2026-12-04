/**
 * Empty state to populated list. The dashed-circle illustration fades away cleanly while the
 * five data rows rise into place one after another; the counter pill flips from "0 issued"
 * to a live blue "5 issued", the primary button confirms and a Clear affordance appears so
 * the panel can be reset and the transition replayed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EMPTY_OUT = 0.6; // seconds for the empty illustration to fade away
const ROWS_AT = 0.3; // delay before the first data row arrives
const STAGGER = 0.11; // seconds between successive rows
const ROW = 0.6; // seconds each row takes to arrive
// ---------------------------------------------------------------------------------------------

const syncBtn = document.querySelector('[data-sync]');
const clearBtn = document.querySelector('[data-clear]');
const emptyLayer = document.querySelector('[data-empty]');
const rowsLayer = document.querySelector('[data-rows]');
const countEl = document.querySelector('[data-count]');
const rows = gsap.utils.toArray('.row', rowsLayer);
const syncLabel = syncBtn.querySelector('span');
let synced = false;

function sync() {
  if (synced) return;
  synced = true;
  gsap.killTweensOf([emptyLayer, rowsLayer, clearBtn].concat(rows));
  countEl.textContent = '5 issued';
  countEl.classList.add('live');
  gsap.fromTo(countEl, { scale: 0.85 }, { scale: 1, duration: 0.45, ease: 'back.out(2.5)' });
  gsap.to(emptyLayer, { autoAlpha: 0, scale: 0.96, y: -8, duration: EMPTY_OUT, ease: 'power2.inOut' });
  gsap.set(rowsLayer, { autoAlpha: 1 });
  gsap.fromTo(rows, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: ROW, ease: 'power3.out', stagger: STAGGER, delay: ROWS_AT });
  syncLabel.textContent = 'Synced ✓';
  syncBtn.classList.add('done');
  gsap.to(clearBtn, { autoAlpha: 1, duration: 0.4, delay: 0.5 });
}

function clearRows() {
  if (!synced) return;
  synced = false;
  gsap.killTweensOf([emptyLayer, rowsLayer, clearBtn].concat(rows));
  countEl.textContent = '0 issued';
  countEl.classList.remove('live');
  gsap.to(rows, { autoAlpha: 0, y: -12, duration: 0.3, ease: 'power2.in', stagger: 0.03 });
  gsap.to(rowsLayer, { autoAlpha: 0, duration: 0.3, delay: 0.25 });
  gsap.fromTo(emptyLayer, { autoAlpha: 0, scale: 0.98, y: 6 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.55, ease: 'power2.out', delay: 0.3 });
  syncLabel.textContent = 'Sync sample data';
  syncBtn.classList.remove('done');
  gsap.to(clearBtn, { autoAlpha: 0, duration: 0.25 });
}

syncBtn.addEventListener('click', sync);
clearBtn.addEventListener('click', clearRows);
