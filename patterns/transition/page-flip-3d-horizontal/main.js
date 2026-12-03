/**
 * 3D horizontal card flip page transition: the viewport pulls back into a perspective studio
 * stage, rotates 180 degrees around the vertical axis with a brief whip across the edge-on
 * midpoint, and settles full-bleed on the reverse face.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULLBACK_Z = -280; // px depth pullback at mid-flip so corners stay cleanly framed
const MID_SCALE = 0.86; // card scale at mid-flip
const TILT_X = 5; // degrees of subtle X-axis pitch during the turn
const MID_RADIUS = 22; // px corner radius while the card is airborne
const LEAD_DURATION = 0.95; // seconds for initial pullback and turn toward 58 degrees
const WHIP_DURATION = 0.42; // seconds to cross the 90-degree edge-on midpoint briskly
const SETTLE_DURATION = 0.95; // seconds for the reverse face to swing in and push forward
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const frontFace = document.querySelector('[data-face="front"]');
const backFace = document.querySelector('[data-face="back"]');
const frontSheen = document.querySelector('[data-sheen="front"]');
const backSheen = document.querySelector('[data-sheen="back"]');
const shadow = document.querySelector('[data-shadow]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

let flipped = false;
let isAnimating = false;

function setInteractiveFace(isBack) {
  frontFace.style.pointerEvents = isBack ? 'none' : 'auto';
  backFace.style.pointerEvents = isBack ? 'auto' : 'none';
  frontFace.style.zIndex = isBack ? '1' : '2';
  backFace.style.zIndex = isBack ? '2' : '1';
}

function flipTo(toBack) {
  if (isAnimating || toBack === flipped) return;
  isAnimating = true;

  const fromDeg = flipped ? -180 : 0;
  const leadDeg = toBack ? -58 : -122;
  const postDeg = toBack ? -128 : -52;
  const endDeg = toBack ? -180 : 0;
  const outSheen = toBack ? frontSheen : backSheen;
  const inSheen = toBack ? backSheen : frontSheen;

  const tl = gsap.timeline({
    onComplete() {
      flipped = toBack;
      isAnimating = false;
      setInteractiveFace(flipped);
    },
  });

  // Beat 1: Pull back and turn the active face into dramatic 3D perspective.
  tl.to(
    card,
    {
      rotationY: leadDeg,
      rotationX: TILT_X,
      z: PULLBACK_Z,
      scale: MID_SCALE,
      duration: LEAD_DURATION,
      ease: 'power2.out',
    },
    0
  )
    .to([frontFace, backFace], { borderRadius: MID_RADIUS, duration: LEAD_DURATION * 0.7, ease: 'power2.out' }, 0)
    .to(outSheen, { opacity: 0.75, duration: LEAD_DURATION, ease: 'power2.out' }, 0)
    .to(shadow, { opacity: 0.9, scaleX: 0.65, duration: LEAD_DURATION, ease: 'power2.out' }, 0);

  // Beat 2: Cross the 90-degree edge quickly so the flip keeps physical weight.
  const whipAt = LEAD_DURATION;
  tl.to(card, { rotationY: postDeg, duration: WHIP_DURATION, ease: 'power2.inOut' }, whipAt)
    .to(shadow, { scaleX: 0.28, opacity: 0.55, duration: WHIP_DURATION * 0.5, yoyo: true, repeat: 1 }, whipAt)
    .set(inSheen, { opacity: 0.75 }, whipAt + WHIP_DURATION * 0.5)
    .call(() => setInteractiveFace(toBack), null, whipAt + WHIP_DURATION * 0.5);

  // Beat 3: Swing the incoming face flat and push back to full bleed.
  const settleAt = LEAD_DURATION + WHIP_DURATION;
  tl.to(
    card,
    {
      rotationY: endDeg,
      rotationX: 0,
      z: 0,
      scale: 1,
      duration: SETTLE_DURATION,
      ease: 'power3.out',
    },
    settleAt
  )
    .to([frontFace, backFace], { borderRadius: 0, duration: SETTLE_DURATION * 0.85, ease: 'power2.out' }, settleAt)
    .to(inSheen, { opacity: 0, duration: SETTLE_DURATION * 0.9, ease: 'power2.out' }, settleAt)
    .set(outSheen, { opacity: 0 }, settleAt)
    .to(shadow, { opacity: 0, scaleX: 0.9, duration: SETTLE_DURATION * 0.8, ease: 'power2.out' }, settleAt);

  // Ensure initial state is exact if triggered from rest.
  gsap.set(card, { rotationY: fromDeg });
}

setInteractiveFace(false);
triggerBtn.addEventListener('click', () => flipTo(true));
backBtn.addEventListener('click', () => flipTo(false));
