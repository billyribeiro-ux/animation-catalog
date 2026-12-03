/**
 * Sticky section titles dock.
 *
 * Each chapter renders a sticky header inside its own section block so the header docks at
 * the top edge while its body scrolls underneath and is pushed off smoothly by the incoming
 * section. ScrollTrigger enriches each docked bar with elevation, a fill rail and live progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HEAD_HEIGHT = 84; // sticky title bar height in px
const HANDOFF_DIM = 0.52; // minimum opacity applied to an outgoing header as the next pushes it
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-chapter]');

chapters.forEach((chapter, index) => {
  const head = chapter.querySelector('[data-head]');
  const rail = chapter.querySelector('[data-rail]');
  const pct = chapter.querySelector('[data-pct]');
  const isLast = index === chapters.length - 1;

  gsap.set(rail, { scaleX: 0 });
  gsap.set(head, { opacity: 1 });

  ScrollTrigger.create({
    trigger: chapter,
    start: 'top top',
    end: isLast ? 'bottom bottom' : `bottom ${HEAD_HEIGHT}px`,
    onToggle(self) {
      head.classList.toggle('is-docked', self.isActive);
    },
    onUpdate(self) {
      gsap.set(rail, { scaleX: self.progress });
      pct.textContent = `${String(Math.round(self.progress * 100)).padStart(2, '0')}%`;
    },
  });

  // Gently dim the outgoing docked title during the exact window the next title pushes it up.
  if (!isLast) {
    gsap.to(head, {
      opacity: HANDOFF_DIM,
      ease: 'none',
      scrollTrigger: {
        trigger: chapter,
        start: `bottom ${HEAD_HEIGHT}px`,
        end: 'bottom top',
        scrub: true,
      },
    });
  }
});
