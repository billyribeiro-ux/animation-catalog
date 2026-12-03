/**
 * Right-hand notification drawer that slides in with staggered alert rows and unread dots,
 * followed by a sweeping mark-all-read cascade that clears unread indicators in sequence.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAWER_DURATION = 0.62; // seconds for the drawer slide-in
const ROW_STAGGER = 0.08; // seconds between staggered alert row entrances
const SWEEP_DELAY = 1.45; // seconds after opening before the mark-all-read sweep plays
const SWEEP_STAGGER = 0.09; // seconds between each row clearing during the mark-all-read sweep
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-drawer-trigger]');
const scrim = document.querySelector('[data-scrim]');
const drawer = document.querySelector('[data-drawer]');
const drawerBody = document.querySelector('[data-drawer-body]');
const rows = [...document.querySelectorAll('[data-row]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const checks = [...document.querySelectorAll('[data-check]')];
const sweepBeam = document.querySelector('[data-sweep-beam]');
const markBtn = document.querySelector('[data-mark-all]');
const closeBtn = document.querySelector('[data-close]');
const restoreBtn = document.querySelector('[data-restore]');
const badge = document.querySelector('[data-badge]');
const drawerPill = document.querySelector('[data-drawer-pill]');
const footStatus = document.querySelector('[data-foot-status]');

let isOpen = false;
let autoSweepCall = null;
let openTl = null;
let sweepTl = null;

function setUnreadVisual() {
  if (sweepTl) sweepTl.kill();
  rows.forEach((row) => row.classList.remove('is-read'));
  gsap.set(rows, { backgroundColor: '#f5f8ff', borderColor: 'rgba(37, 99, 235, 0.16)' });
  gsap.set(dots, { scale: 1, opacity: 1 });
  gsap.set(checks, { scale: 0.5, opacity: 0 });
  gsap.set(sweepBeam, { opacity: 0, y: -40 });
  markBtn.classList.remove('is-sweeping');
  markBtn.textContent = 'Mark all read';
  badge.textContent = String(rows.length);
  badge.classList.remove('is-zero');
  drawerPill.textContent = `${rows.length} unread`;
  drawerPill.classList.remove('is-clear');
  footStatus.textContent = `${rows.length} unread alerts in inbox`;
}

function runMarkAllRead() {
  if (autoSweepCall) autoSweepCall.kill();
  if (sweepTl) sweepTl.kill();

  markBtn.classList.add('is-sweeping');
  markBtn.textContent = 'Cleared ✓';

  const bodyH = drawerBody.clientHeight || 460;
  sweepTl = gsap.timeline();

  sweepTl
    .fromTo(
      sweepBeam,
      { y: -40, opacity: 0.9 },
      { y: bodyH + 20, opacity: 0, duration: 0.55, ease: 'power2.inOut' },
      0
    )
    .to(
      dots,
      { scale: 0, opacity: 0, duration: 0.24, stagger: SWEEP_STAGGER, ease: 'back.in(2)' },
      0.04
    )
    .to(
      checks,
      { scale: 1, opacity: 1, duration: 0.28, stagger: SWEEP_STAGGER, ease: 'back.out(2.2)' },
      0.16
    )
    .to(
      rows,
      {
        backgroundColor: '#ffffff',
        borderColor: '#eceef2',
        duration: 0.34,
        stagger: SWEEP_STAGGER,
        ease: 'power2.out',
        onComplete() {
          rows.forEach((row) => row.classList.add('is-read'));
        },
      },
      0.08
    )
    .call(() => {
      badge.textContent = '0';
      badge.classList.add('is-zero');
      drawerPill.textContent = 'All caught up';
      drawerPill.classList.add('is-clear');
      footStatus.textContent = 'Inbox zero · all alerts acknowledged';
    }, null, 0.36);
}

function openDrawer() {
  if (isOpen) return;
  isOpen = true;
  if (openTl) openTl.kill();
  if (autoSweepCall) autoSweepCall.kill();

  setUnreadVisual();
  gsap.set(scrim, { pointerEvents: 'auto' });
  gsap.set(rows, { opacity: 0, x: 26 });

  openTl = gsap.timeline();
  openTl
    .to(scrim, { opacity: 1, duration: 0.35, ease: 'power2.out' }, 0)
    .to(drawer, { x: 0, xPercent: 0, duration: DRAWER_DURATION, ease: 'power3.out' }, 0)
    .to(
      rows,
      { opacity: 1, x: 0, duration: 0.44, stagger: ROW_STAGGER, ease: 'power3.out' },
      0.18
    );

  // Showcase the mark-all-read sweep smoothly after the rows settle.
  autoSweepCall = gsap.delayedCall(SWEEP_DELAY, runMarkAllRead);
}

function closeDrawer() {
  if (!isOpen) return;
  isOpen = false;
  if (autoSweepCall) autoSweepCall.kill();
  if (openTl) openTl.kill();
  gsap.to(drawer, { xPercent: 112, duration: 0.38, ease: 'power3.in' });
  gsap.to(scrim, {
    opacity: 0,
    duration: 0.3,
    ease: 'power2.in',
    onComplete: () => gsap.set(scrim, { pointerEvents: 'none' }),
  });
}

gsap.set(drawer, { xPercent: 112 });

trigger.addEventListener('click', () => (isOpen ? closeDrawer() : openDrawer()));
closeBtn.addEventListener('click', closeDrawer);
scrim.addEventListener('click', closeDrawer);
markBtn.addEventListener('click', runMarkAllRead);
restoreBtn.addEventListener('click', setUnreadVisual);
