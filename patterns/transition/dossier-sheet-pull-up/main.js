/**
 * Dossier sheet pull up: slides the incoming archival sheet smoothly upward from the bottom
 * viewport edge with a crisp top border and deep cast shadow while the departing view gently
 * recedes in scale and dims behind it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.15; // seconds for the incoming sheet to glide up to full viewport height
const RECEDE_SCALE = 0.93; // subtle scale-back of the outgoing view as it dims behind the sheet
const RECEDE_Y = -4; // percent upward drift on the receding view
const MAX_DIM = 0.62; // peak opacity of the darkening veil over the outgoing view
const SHEET_RADIUS = 22; // px top corner radius on the sheet while gliding up
const EASE = 'power2.inOut'; // smooth tactile pull-up curve
// ---------------------------------------------------------------------------------------------

const sheets = [...document.querySelectorAll('[data-sheet]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const labels = ['Pull Up Field Brief', 'Pull Up Case Record'];
let current = 0;
let activeTimeline = null;

// Initial resting state: sheet 0 active, sheet 1 parked below the bottom edge.
gsap.set(sheets[0], { zIndex: 2, yPercent: 0, scale: 1, borderRadius: '0px' });
gsap.set(sheets[1], { zIndex: 1, yPercent: 100, scale: 1, borderRadius: `${SHEET_RADIUS}px ${SHEET_RADIUS}px 0 0` });
sheets[0].style.setProperty('--dim', '0');
sheets[1].style.setProperty('--dim', '0');

function pullUpNext() {
  if (activeTimeline) activeTimeline.kill();

  const outgoing = sheets[current];
  const next = current === 0 ? 1 : 0;
  const incoming = sheets[next];
  current = next;
  label.textContent = labels[current];

  outgoing.classList.remove('is-rising');
  incoming.classList.add('is-rising');

  gsap.set(outgoing, { zIndex: 2, yPercent: 0, scale: 1, borderRadius: '0px' });
  gsap.set(incoming, {
    zIndex: 4,
    yPercent: 100,
    scale: 1,
    borderRadius: `${SHEET_RADIUS}px ${SHEET_RADIUS}px 0 0`,
  });
  outgoing.style.setProperty('--dim', '0');
  incoming.style.setProperty('--dim', '0');

  const dimState = { value: 0 };

  activeTimeline = gsap.timeline({
    onComplete() {
      incoming.classList.remove('is-rising');
      gsap.set(outgoing, { zIndex: 1, yPercent: 100, scale: 1 });
      outgoing.style.setProperty('--dim', '0');
      gsap.set(incoming, { zIndex: 2, yPercent: 0, scale: 1, borderRadius: '0px' });
      activeTimeline = null;
    },
  });

  // Glide the incoming sheet smoothly up from the bottom edge.
  activeTimeline.to(
    incoming,
    {
      yPercent: 0,
      duration: DURATION,
      ease: EASE,
    },
    0,
  );

  // Flatten the rounded top corners right as the sheet locks flush to the top edge.
  activeTimeline.to(
    incoming,
    {
      borderRadius: '0px 0px 0px 0px',
      duration: DURATION * 0.32,
      ease: 'power2.out',
    },
    DURATION * 0.68,
  );

  // Gently recede and dim the outgoing view underneath.
  activeTimeline.to(
    outgoing,
    {
      scale: RECEDE_SCALE,
      yPercent: RECEDE_Y,
      duration: DURATION,
      ease: EASE,
    },
    0,
  );
  activeTimeline.to(
    dimState,
    {
      value: MAX_DIM,
      duration: DURATION,
      ease: EASE,
      onUpdate() {
        outgoing.style.setProperty('--dim', dimState.value.toFixed(3));
      },
    },
    0,
  );
}

trigger.addEventListener('click', pullUpNext);
