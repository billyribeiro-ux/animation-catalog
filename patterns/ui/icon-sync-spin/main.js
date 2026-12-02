/**
 * Sync icon spin: clicking the sync button accelerates the dual-arc arrows through
 * multiple revolutions while a progress ring fills around the control and status
 * copy transitions from idle to syncing to up-to-date.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPIN_DURATION = 2.1; // seconds for the full refresh cycle
const TURNS = 3; // full 360-degree revolutions per sync
const EASE = 'power2.inOut'; // acceleration and deceleration curve for the rotor
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-sync-btn]');
const rotor = document.querySelector('[data-sync-rotor]');
const ring = document.querySelector('[data-ring-progress]');
const pill = document.querySelector('[data-pill]');
const pillText = document.querySelector('[data-pill-text]');
const heading = document.querySelector('[data-heading]');
const copy = document.querySelector('[data-copy]');
const last = document.querySelector('[data-last]');
const delta = document.querySelector('[data-delta]');
const rev = document.querySelector('[data-rev]');

const radius = 65;
const circumference = 2 * Math.PI * radius;
ring.setAttribute('stroke-dasharray', String(circumference));
ring.setAttribute('stroke-dashoffset', String(circumference));

gsap.set(rotor, { svgOrigin: '24 24', rotation: 0 });

let activeTl = null;
let revision = 4082;

function runSync() {
  if (activeTl && activeTl.isActive()) return;

  btn.dataset.state = 'syncing';
  pill.dataset.state = 'syncing';
  pillText.textContent = 'Syncing';
  heading.textContent = 'Syncing workspace…';
  copy.textContent = 'Pulling 18 remote changes and verifying local asset hashes.';
  delta.textContent = 'Transferring…';

  const progress = { value: 0 };
  activeTl = gsap.timeline({
    onComplete() {
      revision += 1;
      btn.dataset.state = 'done';
      pill.dataset.state = 'idle';
      pillText.textContent = 'Up to date';
      heading.textContent = 'All changes synced';
      copy.textContent = 'Every document and asset matches the remote snapshot.';
      last.textContent = 'Just now';
      delta.textContent = '0 pending';
      rev.textContent = `#${revision}`;
      gsap.fromTo(rotor, { scale: 0.88 }, { scale: 1, duration: 0.4, ease: 'back.out(2)' });
    },
  });

  activeTl
    .to(rotor, { rotation: `+=${360 * TURNS}`, duration: SPIN_DURATION, ease: EASE }, 0)
    .to(
      progress,
      {
        value: 1,
        duration: SPIN_DURATION,
        ease: 'power1.inOut',
        onUpdate() {
          const offset = circumference * (1 - progress.value);
          ring.setAttribute('stroke-dashoffset', String(offset));
        },
      },
      0,
    );
}

btn.addEventListener('click', runSync);
