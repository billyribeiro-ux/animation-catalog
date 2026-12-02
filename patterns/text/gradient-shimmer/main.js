/**
 * Gradient shimmer. The display type carries its own gradient with background-clip: text and
 * a transparent fill; gsap slides background-position across an oversized background so a band
 * of light sweeps through the letters forever. The serif subline runs the same sweep, half a
 * cycle behind, so the page never rests.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 2.2; // seconds for one crossing of the light band
const STAGGER = 1.1; // seconds between the headline's sweep and the subline's
const FROM = '0% 0%'; // background-position at the start of a cycle
const TO = '100% 0%'; // background-position at the end; edges are dark, so the loop is seamless
// ---------------------------------------------------------------------------------------------

gsap.utils.toArray('[data-shimmer]').forEach((element, index) => {
  gsap.fromTo(
    element,
    { backgroundPosition: FROM },
    {
      backgroundPosition: TO,
      duration: SWEEP,
      ease: 'none',
      delay: index * STAGGER,
      repeat: -1,
    }
  );
});
