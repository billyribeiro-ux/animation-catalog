/**
 * Paper stack. Each section is a sticky sheet that pins a little lower than the one before it,
 * so the pile shows its top edges; the next sheet then scrolls up over it in normal flow. The
 * stacking itself is CSS. ScrollTrigger only scrubs the depth cues of the sheet being covered:
 * it narrows slightly and takes a dark wash.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME = 16; // px of desk visible around the stack
const STAGGER = 14; // px each sheet sits lower than the one before, so the pile shows its edges
const SCRUB = 0.6; // seconds the depth cues lag behind the scroll
const COVER_SCALE = 0.94; // width a sheet shrinks to once the next one has covered it
const COVER_DIM = 0.5; // opacity of the dark wash on a covered sheet
// ---------------------------------------------------------------------------------------------

// The stylesheet reads the same two values, so CSS and JS always agree on where a sheet pins.
const root = document.documentElement;
root.style.setProperty('--frame', `${FRAME}px`);
root.style.setProperty('--stagger', `${STAGGER}px`);

const sheets = gsap.utils.toArray('.sheet');
sheets.forEach((sheet, index) => sheet.style.setProperty('--i', index));
const pinnedTop = (sheet) => FRAME + Number(sheet.style.getPropertyValue('--i')) * STAGGER;

sheets.forEach((sheet, index) => {
  const next = sheets[index + 1];
  if (!next) return;
  const cover = gsap.timeline({ defaults: { ease: 'none', duration: 1 } });
  cover.to(sheet, { scaleX: COVER_SCALE }, 0).to(sheet.querySelector('.shade'), { opacity: COVER_DIM }, 0);
  ScrollTrigger.create({
    trigger: next,
    start: 'top bottom', // the next sheet's top edge enters the viewport
    end: () => `top ${pinnedTop(next)}px`, // ...and reaches the offset where it pins
    animation: cover,
    scrub: SCRUB,
  });
});
