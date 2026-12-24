/**
 * Inbox Morning Triage.
 *
 * One triage click orchestrates three overlapping moves with distinct timings:
 *   1. Newsletters sheet left into the Later drawer (staggered, tilted paper exit).
 *   2. Receipts shrink and drop into expense chips in the bottom tray.
 *   3. Two priority threads pin and rise via Flip into the Pinned band at the top.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const SHEET_START = 0.04; // seconds before first newsletter begins sheeting left
const SHEET_DURATION = 0.72; // seconds for each newsletter sheet flight
const SHEET_STAGGER = 0.42; // overlap between newsletter flights
const RECEIPT_START = 0.22; // seconds before first receipt shrinks to chip
const RECEIPT_DURATION = 0.74; // seconds for each receipt collapse
const RECEIPT_STAGGER = 0.44; // overlap between receipt flights
const PIN_START = 0.62; // seconds when priority threads lift and rise via Flip
const PIN_DURATION = 0.72; // seconds for pinned threads to settle on top
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const triageBtn = document.querySelector('[data-triage-btn]');
const btnLabel = document.querySelector('[data-btn-label]');
const statusPill = document.querySelector('[data-status-pill]');
const laterDrawer = document.querySelector('[data-later-drawer]');
const countInbox = document.querySelector('[data-count-inbox]');
const countPinned = document.querySelector('[data-count-pinned]');
const countLater = document.querySelector('[data-count-later]');
const countExpenses = document.querySelector('[data-count-expenses]');
const pinnedHeader = document.querySelector('[data-pinned-header]');
const pinnedZone = document.querySelector('[data-pinned-zone]');
const threadList = document.querySelector('[data-thread-list]');
const listMeta = document.querySelector('[data-list-meta]');
const expensesTray = document.querySelector('[data-expenses-tray]');
const trayEmpty = document.querySelector('[data-tray-empty]');
const trayTotal = document.querySelector('[data-tray-total]');
const flightLayer = document.querySelector('[data-flight-layer]');

const initialOrder = [...threadList.querySelectorAll('.mail-row')];
let triaged = false;
let busy = false;
let activeTl = null;

function setCounts({ inbox, pinned, later, expenses, total }) {
  countInbox.textContent = String(inbox);
  countPinned.textContent = String(pinned);
  countLater.textContent = String(later);
  countExpenses.textContent = String(expenses);
  trayTotal.innerHTML = `<span>Total</span>$${total.toFixed(2)}`;
}

function resetInbox() {
  if (activeTl) activeTl.kill();
  flightLayer.innerHTML = '';

  initialOrder.forEach((row) => {
    gsap.killTweensOf(row);
    gsap.set(row, { clearProps: 'all' });
    row.classList.remove('pinned-done', 'sheet-moving', 'receipt-moving');
    const stamp = row.querySelector('.sheet-stamp');
    if (stamp) gsap.set(stamp, { clearProps: 'all' });
    threadList.appendChild(row);
  });

  gsap.set(pinnedHeader, { clearProps: 'all' });
  laterDrawer.classList.remove('receiving');
  countLater.classList.remove('bumped');

  document.querySelectorAll('.expense-chip').forEach((chip) => {
    gsap.killTweensOf(chip);
    chip.classList.remove('visible');
    gsap.set(chip, { opacity: 0, scale: 0.75 });
  });
  trayEmpty.style.display = '';

  setCounts({ inbox: 7, pinned: 0, later: 2, expenses: 0, total: 0 });
  listMeta.textContent = '7 threads';
  statusPill.textContent = '7 messages waiting';
  statusPill.classList.remove('done');
  btnLabel.textContent = 'Triage inbox';
  triageBtn.classList.remove('settled');

  triaged = false;
  busy = false;
}

function makeFlightClone(row, extraClass) {
  const rect = row.getBoundingClientRect();
  const clone = row.cloneNode(true);
  clone.classList.add(extraClass);
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: '0',
    opacity: '1',
  });
  flightLayer.appendChild(clone);
  return { clone, rect };
}

function runTriage() {
  if (busy) return;
  if (triaged) {
    resetInbox();
    return;
  }

  busy = true;
  const newsletters = [...threadList.querySelectorAll('[data-kind="newsletter"]')];
  const receipts = [...threadList.querySelectorAll('[data-kind="receipt"]')];
  const pins = [...threadList.querySelectorAll('[data-kind="pin"]')];

  if (reduced) {
    newsletters.forEach((row) => {
      row.style.display = 'none';
    });
    receipts.forEach((row) => {
      row.style.display = 'none';
      const chip = document.querySelector(`[data-chip="${row.dataset.id}"]`);
      if (chip) {
        chip.classList.add('visible');
        gsap.set(chip, { opacity: 1, scale: 1 });
      }
    });
    trayEmpty.style.display = 'none';
    pins.forEach((row) => {
      row.classList.add('pinned-done');
      pinnedZone.appendChild(row);
    });
    gsap.set(pinnedHeader, { opacity: 1, height: 'auto' });
    countLater.classList.add('bumped');
    setCounts({ inbox: 3, pinned: 2, later: 4, expenses: 2, total: 92.5 });
    listMeta.textContent = '1 remaining';
    statusPill.textContent = 'Triaged · 2 pinned';
    statusPill.classList.add('done');
    btnLabel.textContent = 'Reset inbox';
    triageBtn.classList.add('settled');
    triaged = true;
    busy = false;
    return;
  }

  statusPill.textContent = 'Triaging inbox…';
  const drawerRect = laterDrawer.getBoundingClientRect();
  const trayRect = expensesTray.getBoundingClientRect();

  let currentInbox = 7;
  let currentLater = 2;
  let currentExpenses = 0;
  let currentTotal = 0;

  const tl = gsap.timeline({
    onComplete() {
      laterDrawer.classList.remove('receiving');
      listMeta.textContent = '1 remaining';
      statusPill.textContent = 'Triaged · 2 pinned';
      statusPill.classList.add('done');
      btnLabel.textContent = 'Reset inbox';
      triageBtn.classList.add('settled');
      triaged = true;
      busy = false;
    },
  });
  activeTl = tl;

  // Move 1: Newsletters sheet left into the Later drawer
  newsletters.forEach((row, index) => {
    const startAt = SHEET_START + index * SHEET_STAGGER;
    const h = row.getBoundingClientRect().height;

    tl.call(
      () => {
        const { clone, rect } = makeFlightClone(row, 'sheet-moving');
        const stamp = clone.querySelector('.sheet-stamp');
        laterDrawer.classList.add('receiving');

        // Hide original smoothly while the floating sheet travels left
        gsap.to(row, {
          height: 0,
          paddingTop: 0,
          paddingBottom: 0,
          marginTop: 0,
          marginBottom: 0,
          borderWidth: 0,
          opacity: 0,
          duration: 0.34,
          ease: 'power2.inOut',
          onComplete() {
            row.style.display = 'none';
          },
        });

        const dx = drawerRect.left + drawerRect.width * 0.45 - (rect.left + rect.width * 0.5);
        const dy = drawerRect.top + drawerRect.height * 0.5 - (rect.top + rect.height * 0.5);

        const flight = gsap.timeline({
          onComplete() {
            clone.remove();
            currentLater += 1;
            currentInbox -= 1;
            countLater.textContent = String(currentLater);
            countInbox.textContent = String(currentInbox);
            listMeta.textContent = `${Math.max(1, currentInbox - 2)} threads`;
            countLater.classList.add('bumped');
            gsap.fromTo(countLater, { scale: 1.32 }, { scale: 1, duration: 0.28, ease: 'back.out(2)' });
          },
        });

        if (stamp) {
          flight.to(stamp, { opacity: 1, duration: 0.16 }, 0.04);
        }
        flight.to(
          clone,
          {
            x: dx * 0.48,
            y: dy * 0.22 - 8,
            rotation: -2.2,
            scale: 0.94,
            duration: SHEET_DURATION * 0.48,
            ease: 'power2.out',
          },
          0
        );
        flight.to(
          clone,
          {
            x: dx,
            y: dy,
            rotation: -4.5,
            scale: 0.42,
            opacity: 0.12,
            duration: SHEET_DURATION * 0.52,
            ease: 'power3.in',
          },
          SHEET_DURATION * 0.48
        );
      },
      null,
      startAt
    );

    // Keep row height measured cleanly
    void h;
  });

  // Move 2: Receipts shrink into chips in the Expenses tray
  receipts.forEach((row, index) => {
    const startAt = RECEIPT_START + index * RECEIPT_STAGGER;
    const chip = document.querySelector(`[data-chip="${row.dataset.id}"]`);
    const amount = Number(row.dataset.amount || 0);

    tl.call(
      () => {
        const { clone, rect } = makeFlightClone(row, 'receipt-moving');

        gsap.to(row, {
          height: 0,
          paddingTop: 0,
          paddingBottom: 0,
          borderWidth: 0,
          opacity: 0,
          duration: 0.34,
          ease: 'power2.inOut',
          onComplete() {
            row.style.display = 'none';
          },
        });

        const targetX = trayRect.left + 175 + index * 195;
        const targetY = trayRect.top + trayRect.height * 0.5;
        const dx = targetX - (rect.left + rect.width * 0.5);
        const dy = targetY - (rect.top + rect.height * 0.5);

        const flight = gsap.timeline({
          onComplete() {
            clone.remove();
            trayEmpty.style.display = 'none';
            if (chip) {
              chip.classList.add('visible');
              gsap.fromTo(
                chip,
                { opacity: 0, scale: 0.65, y: -6 },
                { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: 'back.out(2)' }
              );
            }
            currentExpenses += 1;
            currentInbox -= 1;
            currentTotal += amount;
            countExpenses.textContent = String(currentExpenses);
            countInbox.textContent = String(currentInbox);
            trayTotal.innerHTML = `<span>Total</span>$${currentTotal.toFixed(2)}`;
          },
        });

        flight.to(
          clone,
          {
            x: dx * 0.45,
            y: dy * 0.45,
            scaleX: 0.52,
            scaleY: 0.72,
            borderRadius: '28px',
            duration: RECEIPT_DURATION * 0.5,
            ease: 'power2.inOut',
          },
          0
        );
        flight.to(
          clone,
          {
            x: dx,
            y: dy,
            scaleX: 0.24,
            scaleY: 0.52,
            opacity: 0.15,
            duration: RECEIPT_DURATION * 0.5,
            ease: 'power3.in',
          },
          RECEIPT_DURATION * 0.5
        );
      },
      null,
      startAt
    );
  });

  // Move 3: Priority threads pin and rise to the top via Flip
  tl.call(
    () => {
      const state = Flip.getState([...pins, ...threadList.querySelectorAll('[data-kind="regular"]')]);
      gsap.to(pinnedHeader, {
        opacity: 1,
        height: 20,
        duration: 0.32,
        ease: 'power2.out',
      });

      pins.forEach((row) => {
        row.classList.add('pinned-done');
        pinnedZone.appendChild(row);
      });

      countPinned.textContent = String(pins.length);

      Flip.from(state, {
        duration: PIN_DURATION,
        ease: 'power3.inOut',
        stagger: 0.08,
        absolute: false,
      });
    },
    null,
    PIN_START
  );

  // Anchor timeline end after all three overlapping moves settle
  const endTime = Math.max(
    SHEET_START + SHEET_STAGGER + SHEET_DURATION + 0.15,
    RECEIPT_START + RECEIPT_STAGGER + RECEIPT_DURATION + 0.15,
    PIN_START + PIN_DURATION + 0.12
  );
  tl.to(triageBtn, { opacity: 1, duration: 0.01 }, endTime);
}

triageBtn.addEventListener('click', runTriage);
