/**
 * Follow-pill morph. The filled dark "Follow" pill narrows and flips its palette to a white
 * outlined "Following" state: the labels swap through a vertical roll, the width, background
 * and border tween as one move, and a green check draws itself in as the pill settles.
 * Clicking again rolls everything back. Label widths are measured once so the width tween
 * lands exactly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 'power3.inOut'; // width curve; in-out keeps the morph readable mid-flight
const MORPH = 1.3; // seconds the width tween takes
const ROLL_OUT_AT = 0.1; // seconds in when the Follow label starts rolling away
const ROLL_IN_AT = 0.3; // seconds in when the Following label starts rising
const PALETTE_AT = 0.65; // seconds in when the dark-to-light palette flip starts
const FOLLOW_PAD = 26; // px horizontal padding around the Follow label
const FOLLOWING_PAD = 21; // tighter padding keeps the final state genuinely narrower
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-follow]');
const followLabel = button.querySelector('[data-label-follow]');
const followingLabel = button.querySelector('[data-label-following]');
const checkPath = button.querySelector('[data-check]');
const CHECK_LEN = checkPath.getTotalLength();
const followW = followLabel.querySelector('.inner').offsetWidth + FOLLOW_PAD * 2;
const followingW = followingLabel.querySelector('.inner').offsetWidth + FOLLOWING_PAD * 2;
let on = false;

gsap.set(button, { width: followW });
gsap.set(followingLabel, { autoAlpha: 0, yPercent: 130 });
gsap.set(checkPath, { attr: { 'stroke-dasharray': CHECK_LEN, 'stroke-dashoffset': CHECK_LEN } });

button.addEventListener('click', () => {
  on = !on;
  gsap.killTweensOf([button, followLabel, followingLabel, checkPath]);
  gsap.fromTo(button, { scale: 0.97 }, { scale: 1, duration: 0.35, ease: 'power2.out' });
  if (on) {
    // Roll the labels first while the pill is still dark, then flip the palette, then draw
    // the check — otherwise the label spends the middle of the move as grey on grey.
    gsap
      .timeline({ defaults: { ease: EASE } })
      .to(button, { width: followingW, duration: MORPH }, 0)
      .to(followLabel, { yPercent: -130, duration: 0.45, ease: 'power2.in' }, ROLL_OUT_AT)
      .set(followingLabel, { autoAlpha: 1 }, ROLL_IN_AT - 0.04)
      .fromTo(followingLabel, { yPercent: 130 }, { yPercent: 0, duration: 0.55, ease: 'power2.out' }, ROLL_IN_AT)
      .to(button, { backgroundColor: '#ffffff', color: '#16171c', borderColor: 'rgba(22, 23, 28, 0.22)', duration: 0.5, ease: 'power2.inOut' }, PALETTE_AT)
      .to(checkPath, { attr: { 'stroke-dashoffset': 0 }, duration: 0.45, ease: 'power2.out' }, PALETTE_AT + 0.4);
  } else {
    gsap
      .timeline()
      .to(button, { backgroundColor: '#16171c', color: '#f5f2ec', borderColor: 'rgba(22, 23, 28, 0)', duration: 0.5, ease: 'power2.inOut' }, 0)
      .to(button, { width: followW, duration: 1, ease: 'power3.inOut' }, 0.1)
      .to(checkPath, { attr: { 'stroke-dashoffset': CHECK_LEN }, duration: 0.25, ease: 'power2.in' }, 0.05)
      .to(followingLabel, { yPercent: 130, duration: 0.4, ease: 'power2.in', onComplete: () => gsap.set(followingLabel, { autoAlpha: 0 }) }, 0.15)
      .to(followLabel, { yPercent: 0, duration: 0.5, ease: 'power2.out' }, 0.4);
  }
});
