/**
 * Perspective book page turn transition.
 *
 * The active editorial spread lives on a 3D leaf hinged along the left viewport edge.
 * Clicking turns the leaf 180 degrees around the Y axis with dynamic page shading and a
 * shadow cast across the incoming spread underneath, then promotes the newly exposed
 * spread onto the hinge for seamless replay.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TURN_DURATION = 2.95; // seconds for the full 180-degree hardcover page turn
const TURN_EASE = 'power2.inOut';
const UNDER_SCALE = 0.965; // initial slight depth scale on the underlying page
const MAX_LEAF_SHADE = 0.68; // peak grazing shadow on the turning leaf
const MAX_CAST_SHADOW = 0.85; // peak shadow cast onto the revealed page
// ---------------------------------------------------------------------------------------------

const leaf = document.querySelector('[data-leaf]');
const leafFront = document.querySelector('[data-leaf-front]');
const leafShade = document.querySelector('[data-leaf-shade]');
const under = document.querySelector('[data-under]');
const castShadow = document.querySelector('[data-cast-shadow]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');

let frontSpread = leafFront.querySelector('[data-spread]');
let backSpread = under.querySelector('[data-spread]');
let activeIndex = 0;
let busy = false;

gsap.set(leaf, { rotateY: 0 });
gsap.set(under, { scale: UNDER_SCALE });

function runTransition() {
  if (busy) return;
  busy = true;

  gsap.set(under, { scale: UNDER_SCALE });
  gsap.set(castShadow, { opacity: MAX_CAST_SHADOW });
  gsap.set(leafShade, { opacity: 0 });

  const tl = gsap.timeline({
    onComplete() {
      // Promote the revealed spread onto the turning leaf and reset hinge without flash.
      leafFront.insertBefore(backSpread, leafShade);
      under.insertBefore(frontSpread, castShadow);
      const prev = frontSpread;
      frontSpread = backSpread;
      backSpread = prev;

      gsap.set(leaf, { rotateY: 0 });
      gsap.set(leafShade, { opacity: 0 });
      gsap.set(castShadow, { opacity: 0 });
      gsap.set(under, { scale: UNDER_SCALE });

      activeIndex = (activeIndex + 1) % 2;
      triggerLabel.textContent = activeIndex === 0 ? 'Turn Folio' : 'Turn Back';
      busy = false;
    },
  });

  // Swing the heavy page 180deg along the left spine edge.
  tl.to(leaf, { rotateY: -180, duration: TURN_DURATION, ease: TURN_EASE }, 0);

  // Darken the turning front face as its angle catches grazing spine light.
  tl.to(leafShade, { opacity: MAX_LEAF_SHADE, duration: TURN_DURATION * 0.48, ease: 'power1.in' }, 0);

  // Lift the revealed spread forward and sweep away the cast shadow as the leaf clears.
  tl.to(under, { scale: 1, duration: TURN_DURATION * 0.75, ease: 'power2.out' }, TURN_DURATION * 0.25);
  tl.to(castShadow, { opacity: 0, duration: TURN_DURATION * 0.68, ease: 'power2.out' }, TURN_DURATION * 0.28);
}

trigger.addEventListener('click', runTransition);
