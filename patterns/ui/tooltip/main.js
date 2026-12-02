/**
 * Tooltip. One floating element serves every information icon. On enter it is placed from the
 * anchor's box (centred above it, clamped to the viewport, arrow pointing back at the icon),
 * its transform origin is moved to the arrow's tip, and it fades in while scaling up from
 * there, so it visibly grows out of its anchor. Leaving fades it out faster.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHOW = 0.28; // seconds to appear
const HIDE = 0.16; // seconds to disappear
const GAP = 10; // pixels between the anchor and the tooltip
const FROM_SCALE = 0.86; // scale the tooltip starts at
const FROM_DROP = 6; // pixels it starts below its resting place
const EDGE = 12; // pixels kept from the viewport edges
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const TIPS = {
  tax: ['Where it appears', 'Printed in the sender block of every invoice and credit note. Leave it blank if you are not VAT registered.'],
  cycle: ['Annual billing', 'Charged twelve months up front. Switching mid-term credits the unused months automatically.'],
  terms: ['Payment terms', 'How many days after the invoice date payment is due. Net 14 is the default for new customers.'],
  po: ['Purchase order', 'A reference your customer needs on the invoice in order to pay. Saved per customer.'],
  footer: ['Invoice footer', 'Printed under the total on every PDF. Keep it short: two lines fit above the page footer.'],
};

const box = document.querySelector('[data-tipbox]');
const title = box.querySelector('[data-tip-title]');
const text = box.querySelector('[data-tip-text]');
const anchors = gsap.utils.toArray('[data-tip]');
let restingY = 0;
let tween = null;

function show(anchor) {
  const [heading, copy] = TIPS[anchor.dataset.tip];
  title.textContent = heading;
  text.textContent = copy;

  const rect = anchor.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const left = gsap.utils.clamp(EDGE, window.innerWidth - box.offsetWidth - EDGE, centerX - box.offsetWidth / 2);
  const tipX = centerX - left; // where the arrow points, inside the tooltip
  restingY = rect.top - box.offsetHeight - GAP;

  tween?.kill();
  gsap.set(box, { x: left, '--ax': `${tipX}px`, transformOrigin: `${tipX}px 100%` });
  tween = gsap.fromTo(
    box,
    { autoAlpha: 0, scale: FROM_SCALE, y: restingY + FROM_DROP },
    { autoAlpha: 1, scale: 1, y: restingY, duration: SHOW, ease: EASE },
  );
}

function hide() {
  tween?.kill();
  tween = gsap.to(box, { autoAlpha: 0, scale: 0.94, duration: HIDE, ease: 'power2.in' });
}

anchors.forEach((anchor) => {
  anchor.addEventListener('mouseenter', () => show(anchor));
  anchor.addEventListener('mouseleave', hide);
  anchor.addEventListener('focus', () => show(anchor));
  anchor.addEventListener('blur', hide);
});
