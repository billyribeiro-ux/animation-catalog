/**
 * Swipe to dismiss: a card follows a sideways drag, leaning with it while its Keep or Clear
 * stamp fades in. Past a share of its width, or on a fast flick, it flies off and the cards
 * below slide up to close the gap; short of that it springs back. Delete and a clear button do
 * the same from the keyboard and the pointer. While the pointer rests on a card without
 * pressing, it sways gently as a hint.
 */
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

gsap.registerPlugin(Draggable);

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.4; // share of its width a card must travel to be dismissed
const FLICK = 650; // release speed in px/s that dismisses, however short the drag
const TILT = 14; // degrees a card leans when dragged its full width
const LABEL_AT = 0.55; // share of the threshold at which its stamp is fully shown
const SPRING = { duration: 0.7, ease: 'elastic.out(1, 0.55)' }; // back home under the threshold
const LEAVE = { duration: 0.34, ease: 'power2.in' }; // away past it
const CLOSE = { duration: 0.4, ease: 'power3.out' }; // the cards below closing the gap
const SWAY = 64; // px the resting card swings while hovered
const SWAY_TILT = 5; // degrees it leans at the end of a swing
const SWAY_OUT = 0.75; // seconds out to the right...
const SWAY_OVER = 0.63; // ...across to the left...
const SWAY_HOME = 0.55; // ...and back home
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const list = document.querySelector('[data-notes]');
const cards = [...list.querySelectorAll('[data-note]')];
const count = document.querySelector('[data-count]');
const empty = document.querySelector('[data-empty]');
const hint = document.querySelector('[data-hint]');
list.tabIndex = -1;

const remaining = () => cards.filter((card) => !card.dataset.gone);
const report = () => {
  count.textContent = `${remaining().length} new`;
  const none = remaining().length === 0;
  empty.hidden = !none;
  hint.hidden = none;
};

/** How far the card has made its mind up: the matching stamp takes over from the content. */
const reveal = (card, x) => {
  const width = card.offsetWidth || 1;
  const progress = gsap.utils.clamp(0, 1, Math.abs(x) / (width * THRESHOLD * LABEL_AT));
  gsap.set(card.querySelector('.note__body'), { opacity: 1 - progress });
  gsap.set(card.querySelector('.stamp--keep'), { opacity: x < 0 ? progress : 0 });
  gsap.set(card.querySelector('.stamp--clear'), { opacity: x > 0 ? progress : 0 });
};
/** The lean, held from a point below the card so it swings rather than spins. */
const pose = (card, rotation) => gsap.set(card, { rotation, transformOrigin: '50% 120%' });

cards.forEach((card) => {
  let sway = null;
  let hovered = false;
  let samples = [];

  const stopSway = (home) => {
    sway?.kill();
    sway = null;
    if (home) {
      gsap.to(card, {
        x: 0,
        rotation: 0,
        duration: reducedMotion ? 0 : 0.45,
        ease: 'power2.out',
        overwrite: 'auto',
        onUpdate: () => reveal(card, Number(gsap.getProperty(card, 'x'))),
      });
    }
  };

  // Hover hint: the card swings out, across and home again until the pointer leaves or presses.
  const startSway = () => {
    if (reducedMotion || !finePointer || sway || drag.isPressed || card.dataset.gone) return;
    sway = gsap
      .timeline({ repeat: -1, onUpdate: () => reveal(card, Number(gsap.getProperty(card, 'x'))) })
      .to(card, { x: SWAY, rotation: SWAY_TILT, duration: SWAY_OUT, ease: 'sine.inOut' })
      .to(card, { x: -SWAY, rotation: -SWAY_TILT, duration: SWAY_OVER, ease: 'sine.inOut' })
      .to(card, { x: 0, rotation: 0, duration: SWAY_HOME, ease: 'sine.inOut' });
  };

  const dismiss = (direction) => {
    if (card.dataset.gone) return;
    card.dataset.gone = '';
    stopSway(false);
    gsap.killTweensOf(card);
    // Focus does not go with a card that leaves.
    if (card.contains(document.activeElement)) (remaining()[0] ?? list).focus?.();
    const width = card.getBoundingClientRect().width;
    gsap.to(card, {
      x: direction * (width * 1.4 + 60),
      rotation: direction * 26,
      autoAlpha: 0,
      duration: reducedMotion ? 0 : LEAVE.duration,
      ease: LEAVE.ease,
      onComplete: () => {
        // Close the gap: take the card out of the flow, then slide the rest up from where they were.
        const below = remaining();
        const tops = below.map((other) => other.getBoundingClientRect().top);
        card.style.display = 'none';
        below.forEach((other, index) => {
          const shift = tops[index] - other.getBoundingClientRect().top;
          if (shift) {
            gsap.fromTo(other, { y: shift }, { y: 0, duration: reducedMotion ? 0 : CLOSE.duration, ease: CLOSE.ease, overwrite: 'auto' });
          }
        });
        report();
      },
    });
  };

  // Release speed, from pointer samples over the last ~100 ms of the drag.
  const speed = () => {
    const first = samples[0];
    const last = samples[samples.length - 1];
    return first && last && last[1] > first[1] ? ((last[0] - first[0]) / (last[1] - first[1])) * 1000 : 0;
  };

  const drag = Draggable.create(card, {
    type: 'x',
    inertia: false,
    zIndexBoost: false,
    dragClickables: false, // the clear button is pressed, not dragged
    cursor: 'grab',
    activeCursor: 'grabbing',
    onPress() {
      stopSway(false);
      samples = [];
    },
    onDrag() {
      pose(card, (this.x / (card.offsetWidth || 1)) * TILT);
      reveal(card, this.x);
    },
    onRelease() {
      const width = card.offsetWidth || 1;
      const velocity = speed();
      const far = Math.abs(this.x) > width * THRESHOLD;
      const fast = Math.abs(velocity) > FLICK && Math.sign(velocity) === Math.sign(this.x);
      if (this.x && (far || fast)) {
        dismiss(this.x > 0 ? 1 : -1);
      } else {
        gsap.to(card, {
          x: 0,
          rotation: 0,
          duration: reducedMotion ? 0 : SPRING.duration,
          ease: SPRING.ease,
          overwrite: 'auto',
          onUpdate: () => reveal(card, Number(gsap.getProperty(card, 'x'))),
          onComplete: () => {
            if (hovered) startSway();
          },
        });
      }
    },
  })[0];

  card.addEventListener('pointerdown', () => {
    samples = [];
  });
  card.addEventListener(
    'pointermove',
    (event) => {
      samples.push([event.clientX, event.timeStamp]);
      // Only the last ~100 ms count toward a flick.
      while (samples.length > 2 && event.timeStamp - samples[0][1] > 100) samples.shift();
    },
    { passive: true },
  );

  card.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    startSway();
  });
  card.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    hovered = false;
    if (!drag.isPressed) stopSway(true);
  });

  // Keyboard and pointer: the clear button, or Delete and Backspace on the focused card.
  card.querySelector('[data-clear]').addEventListener('click', () => dismiss(1));
  card.addEventListener('keydown', (event) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    event.preventDefault();
    dismiss(1);
  });
});

// The empty state offers a way back: every card returns to where it was.
document.querySelector('[data-restore]').addEventListener('click', () => {
  cards.forEach((card) => {
    delete card.dataset.gone;
    gsap.set(card, { clearProps: 'all' });
    card.style.display = '';
    pose(card, 0);
    reveal(card, 0);
  });
  report();
});

report();
cards.forEach((card) => {
  pose(card, 0);
  reveal(card, 0);
});
