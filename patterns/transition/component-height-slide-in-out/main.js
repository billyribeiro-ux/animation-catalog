/**
 * Component height slide-in and slide-out transition.
 *
 * Animates a collapsible wrapper from height: 0 to its measured scrollHeight with overflow hidden,
 * restores height: 'auto' on completion so responsive content never clips, and locks the live
 * pixel height before sliding smoothly back to zero on collapse—supporting mid-flight reversal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_DURATION = 2.1; // seconds to slide height from zero to full natural height
const CLOSE_DURATION = 1.7; // seconds to collapse from current height back to zero
const EASE = 'power2.inOut'; // smooth height curve keeping mid-expansion legible
const SLIDE_OFFSET = 22; // px subtle vertical travel of inner content inside the clip
// ---------------------------------------------------------------------------------------------

const panels = gsap.utils.toArray('[data-panel]').map((root) => {
  const index = root.dataset.panel;
  const trigger = root.querySelector(`[data-toggle-height="${index}"]`);
  const body = root.querySelector(`[data-body="${index}"]`);
  const inner = root.querySelector(`[data-inner="${index}"]`);
  const readout = root.querySelector(`[data-readout="${index}"]`);
  const label = root.querySelector(`[data-label="${index}"]`);
  const chevron = root.querySelector(`[data-chevron="${index}"]`);

  gsap.set(body, { height: 0 });
  gsap.set(inner, { autoAlpha: 0, y: -SLIDE_OFFSET });

  return { root, trigger, body, inner, readout, label, chevron, open: false, tl: null };
});

function syncReadout(panel) {
  const h = Math.round(panel.body.getBoundingClientRect().height);
  panel.readout.textContent = `height: ${h}px`;
}

function togglePanel(panel) {
  if (panel.tl) panel.tl.kill();

  panel.open = !panel.open;
  panel.trigger.setAttribute('aria-expanded', String(panel.open));
  panel.label.textContent = panel.open ? 'Collapse Sheet' : 'Expand Sheet';

  const currentHeight = panel.body.getBoundingClientRect().height;

  if (panel.open) {
    // Measure natural height cleanly without visual jump.
    gsap.set(panel.body, { height: 'auto' });
    const targetHeight = panel.body.getBoundingClientRect().height;
    gsap.set(panel.body, { height: currentHeight });

    panel.tl = gsap.timeline({
      onUpdate: () => syncReadout(panel),
      onComplete() {
        gsap.set(panel.body, { height: 'auto' });
        syncReadout(panel);
        panel.tl = null;
      },
    });

    panel.tl
      .to(panel.body, { height: targetHeight, duration: OPEN_DURATION, ease: EASE }, 0)
      .to(panel.inner, { autoAlpha: 1, y: 0, duration: OPEN_DURATION * 0.85, ease: 'power2.out' }, OPEN_DURATION * 0.12)
      .to(panel.chevron, { rotation: 180, duration: OPEN_DURATION * 0.65, ease: EASE }, 0);
  } else {
    gsap.set(panel.body, { height: currentHeight });

    panel.tl = gsap.timeline({
      onUpdate: () => syncReadout(panel),
      onComplete() {
        syncReadout(panel);
        panel.tl = null;
      },
    });

    panel.tl
      .to(panel.inner, { autoAlpha: 0, y: -SLIDE_OFFSET * 0.7, duration: CLOSE_DURATION * 0.55, ease: 'power2.in' }, 0)
      .to(panel.body, { height: 0, duration: CLOSE_DURATION, ease: EASE }, 0)
      .to(panel.chevron, { rotation: 0, duration: CLOSE_DURATION * 0.65, ease: EASE }, 0);
  }
}

panels.forEach((panel) => {
  panel.trigger.addEventListener('click', () => togglePanel(panel));
});
