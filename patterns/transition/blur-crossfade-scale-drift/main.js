/**
 * Blur crossfade with opposing scale drift: the outgoing view gently expands and softens into
 * optical blur as it fades out, while the incoming view pulls inward from a recessed scale and
 * resolves from soft blur to tack-sharp focus.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // total seconds for the optical crossfade transition
const OVERLAP_START = 0.22; // normalized fraction when the incoming view begins resolving
const OUT_SCALE = 1.1; // final scale of the outgoing view as it drifts outward
const IN_SCALE = 0.91; // starting scale of the incoming view before drifting to 1
const MAX_BLUR = 18; // peak Gaussian optical blur radius in pixels
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const focal = document.querySelector('[data-focal]');

const LABELS = ['Focus · Golden Hour', 'Focus · Nocturne Lens'];
const FOCAL_REST = ['35mm · f/8.0', '85mm · f/8.0'];

let current = 0;
let busy = false;

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outgoing = views[current];
  const incoming = views[next];

  const outState = { p: 0 };
  const inState = { p: 0 };

  gsap.set(outgoing, { zIndex: 2, visibility: 'visible', opacity: 1, scale: 1, filter: 'blur(0px)' });
  gsap.set(incoming, {
    zIndex: 3,
    visibility: 'visible',
    opacity: 0,
    scale: IN_SCALE,
    filter: `blur(${MAX_BLUR}px)`,
  });

  const outDuration = DURATION * (1 - OVERLAP_START * 0.45);
  const inStart = DURATION * OVERLAP_START;
  const inDuration = DURATION - inStart;

  const tl = gsap.timeline({
    onUpdate() {
      const mid = Math.sin(tl.progress() * Math.PI);
      const stop = (8 - mid * 6.6).toFixed(1);
      focal.textContent = `${next === 1 ? '85mm' : '35mm'} · f/${stop}`;
    },
    onComplete() {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      gsap.set(outgoing, {
        visibility: 'hidden',
        opacity: 0,
        scale: 1,
        filter: 'none',
        zIndex: 1,
      });
      gsap.set(incoming, {
        visibility: 'visible',
        opacity: 1,
        scale: 1,
        filter: 'none',
        zIndex: 2,
      });
      current = next;
      label.textContent = LABELS[current];
      focal.textContent = FOCAL_REST[current];
      busy = false;
    },
  });

  tl.call(
    () => {
      trigger.classList.toggle('is-amber', next === 1);
      label.textContent = LABELS[next];
    },
    [],
    DURATION * 0.55
  );

  tl.to(
    outState,
    {
      p: 1,
      duration: outDuration,
      ease: EASE,
      onUpdate() {
        const p = outState.p;
        outgoing.style.opacity = String(1 - p);
        outgoing.style.transform = `scale(${(1 + (OUT_SCALE - 1) * p).toFixed(4)})`;
        outgoing.style.filter = `blur(${(p * MAX_BLUR).toFixed(2)}px)`;
      },
    },
    0
  ).to(
    inState,
    {
      p: 1,
      duration: inDuration,
      ease: EASE,
      onUpdate() {
        const p = inState.p;
        incoming.style.opacity = String(p);
        incoming.style.transform = `scale(${(IN_SCALE + (1 - IN_SCALE) * p).toFixed(4)})`;
        incoming.style.filter = `blur(${((1 - p) * MAX_BLUR).toFixed(2)}px)`;
      },
    },
    inStart
  );
}

trigger.addEventListener('click', () => {
  transitionTo(1 - current);
});
