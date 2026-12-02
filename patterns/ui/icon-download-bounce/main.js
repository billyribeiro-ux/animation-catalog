/**
 * Download arrow bounce: clicking the download control drives a rhythmic elastic bounce
 * of the arrow into the tray with subtle squash-and-stretch on impact while a bottom
 * progress bar tracks transfer completion.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BOUNCE_DROP = 9; // px the arrow travels downward on each bounce
const BOUNCE_COUNT = 3; // number of bounces during the transfer
const CYCLE_DURATION = 1.9; // total seconds for the download sequence
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-download-btn]');
const arrow = document.querySelector('[data-arrow]');
const tray = document.querySelector('[data-tray]');
const bar = document.querySelector('[data-bar]');
const statusEl = document.querySelector('[data-status]');
const pctEl = document.querySelector('[data-pct]');

gsap.set(arrow, { transformOrigin: '24px 20px', y: 0 });
gsap.set(tray, { transformOrigin: '24px 38px', scaleX: 1, scaleY: 1 });

let activeTl = null;

function startDownload() {
  if (activeTl && activeTl.isActive()) return;

  btn.dataset.state = 'downloading';
  statusEl.textContent = 'Downloading package…';
  gsap.set(bar, { scaleX: 0, backgroundColor: '#3b82f6' });

  const step = CYCLE_DURATION / BOUNCE_COUNT;
  const counter = { p: 0 };

  activeTl = gsap.timeline({
    onComplete() {
      btn.dataset.state = 'done';
      statusEl.textContent = 'Saved to ~/Downloads';
      pctEl.textContent = '100%';
      gsap.to(bar, { backgroundColor: '#22c55e', duration: 0.3 });
    },
  });

  for (let i = 0; i < BOUNCE_COUNT; i++) {
    const start = i * step;
    activeTl
      .to(arrow, { y: -4, duration: step * 0.25, ease: 'power1.out' }, start)
      .to(arrow, { y: BOUNCE_DROP, duration: step * 0.35, ease: 'power3.in' }, start + step * 0.25)
      .to(tray, { scaleX: 1.09, scaleY: 0.88, duration: step * 0.14, ease: 'power2.out' }, start + step * 0.56)
      .to(tray, { scaleX: 1, scaleY: 1, duration: step * 0.26, ease: 'elastic.out(1, 0.45)' }, start + step * 0.7)
      .to(arrow, { y: 0, duration: step * 0.4, ease: 'back.out(1.8)' }, start + step * 0.6);
  }

  activeTl.to(
    counter,
    {
      p: 100,
      duration: CYCLE_DURATION,
      ease: 'power1.inOut',
      onUpdate() {
        const val = Math.round(counter.p);
        pctEl.textContent = `${val}%`;
        gsap.set(bar, { scaleX: counter.p / 100 });
      },
    },
    0,
  );
}

btn.addEventListener('click', startDownload);
