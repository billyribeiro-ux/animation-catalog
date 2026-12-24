/**
 * Card expand with corner-shape morph: clicking the tomato-red squircle recipe card expands
 * it to the full viewport while its four corners morph continuously from squircle to concave
 * scoop to crisp square, its photograph sharpens from blur, and its title travels to the head.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.85; // total seconds for expansion + corner morph + settle
const SQUIRCLE_RADIUS = 46; // px corner radius in resting squircle card
const SCOOP_RADIUS = 78; // px concave corner scoop radius at mid-expansion
const INITIAL_BLUR = 8; // px blur on the card photograph before expansion
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const indexChrome = document.querySelector('[data-index-chrome]');
const siblings = [...document.querySelectorAll('[data-sibling]')];
const featured = document.querySelector('[data-featured]');
const cardPhoto = document.querySelector('[data-card-photo]');
const cardTitle = document.querySelector('[data-card-title]');

const sheet = document.querySelector('[data-sheet]');
const sheetTitle = document.querySelector('[data-sheet-title]');
const sheetPhoto = document.querySelector('[data-sheet-photo]');
const sheetImg = document.querySelector('[data-sheet-img]');
const sheetTopbar = document.querySelector('[data-sheet-topbar]');
const sheetDetails = document.querySelector('[data-sheet-details]');
const sheetCaption = document.querySelector('[data-sheet-caption]');
const backBtn = document.querySelector('[data-back]');

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Builds a closed CSS path() for a box (w × h) whose four corners interpolate smoothly
 * between a convex squircle (scoopMix = 0) and a concave circular scoop (scoopMix = 1),
 * with corner radius r (r = 0 yields a crisp square).
 */
function buildCornerPath(w, h, r, scoopMix) {
  const rad = Math.max(0, Math.min(r, w * 0.45, h * 0.45));
  if (rad <= 0.5) return 'none';

  // Superellipse squircle handles sit close to the corner (0.12*r); concave scoop handles
  // pull inward (0.552*r, r) and (r, 0.552*r) to carve a crisp quarter-circle notch.
  const sq = 0.12;
  const sc = 0.55228;

  // Normalized corner curve from (0, r) -> (r, 0) in top-left local space:
  const c1x = lerp(0, rad * sc, scoopMix);
  const c1y = lerp(rad * sq, rad, scoopMix);
  const c2x = lerp(rad * sq, rad, scoopMix);
  const c2y = lerp(0, rad * sc, scoopMix);

  const f = (n) => n.toFixed(1);

  return `path('M ${f(rad)} 0 ` +
    `L ${f(w - rad)} 0 ` +
    // Top-right corner: (w - r, 0) -> (w, r)
    `C ${f(w - c2x)} ${f(c2y)}, ${f(w - c1x)} ${f(c1y)}, ${f(w)} ${f(rad)} ` +
    `L ${f(w)} ${f(h - rad)} ` +
    // Bottom-right corner: (w, h - r) -> (w - r, h)
    `C ${f(w - c1x)} ${f(h - c1y)}, ${f(w - c2x)} ${f(h - c2y)}, ${f(w - rad)} ${f(h)} ` +
    `L ${f(rad)} ${f(h)} ` +
    // Bottom-left corner: (r, h) -> (0, h - r)
    `C ${f(c2x)} ${f(h - c2y)}, ${f(c1x)} ${f(h - c1y)}, 0 ${f(h - rad)} ` +
    `L 0 ${f(rad)} ` +
    // Top-left corner: (0, r) -> (r, 0)
    `C ${f(c1x)} ${f(c1y)}, ${f(c2x)} ${f(c2y)}, ${f(rad)} 0 Z')`;
}

// Apply crisp squircle silhouette to the resting featured card in the grid.
function styleRestingCard() {
  const rect = featured.getBoundingClientRect();
  featured.style.borderRadius = '0px';
  featured.style.clipPath = buildCornerPath(rect.width, rect.height, SQUIRCLE_RADIUS, 0);
}

const state = {
  p: 0,
  open: false,
  cardRect: null,
  photoRect: null,
  titleRect: null,
};

function measureStart() {
  const cardRect = featured.getBoundingClientRect();
  const photoRect = cardPhoto.getBoundingClientRect();
  const titleRect = cardTitle.getBoundingClientRect();
  state.cardRect = cardRect;
  state.photoRect = {
    x: photoRect.left - cardRect.left,
    y: photoRect.top - cardRect.top,
    w: photoRect.width,
    h: photoRect.height,
  };
  state.titleRect = {
    x: titleRect.left - cardRect.left,
    y: titleRect.top - cardRect.top,
    w: titleRect.width,
  };
}

function render() {
  if (!state.cardRect) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const p = gsap.utils.clamp(0, 1, state.p);

  // Smooth box expansion: at p = 0.5 the sheet sits generously inside the cream frame
  // (~74% of viewport) so all four dramatic scooped corners are unmistakably visible.
  const sizeT = p <= 0.5
    ? (p / 0.5) * 0.64
    : 0.64 + ((p - 0.5) / 0.5) * 0.36;

  const boxW = lerp(state.cardRect.width, vw, sizeT);
  const boxH = lerp(state.cardRect.height, vh, sizeT);
  const boxX = lerp(state.cardRect.left, 0, sizeT);
  const boxY = lerp(state.cardRect.top, 0, sizeT);

  sheet.style.left = `${boxX.toFixed(1)}px`;
  sheet.style.top = `${boxY.toFixed(1)}px`;
  sheet.style.width = `${boxW.toFixed(1)}px`;
  sheet.style.height = `${boxH.toFixed(1)}px`;

  // Corner morph: p = 0 -> squircle (r=46, mix=0), p = 0.5 -> scoop (r=78, mix=1), p = 1 -> square (r=0)
  let cornerR = 0;
  let scoopMix = 0;
  if (p <= 0.5) {
    const t = p / 0.5;
    const ease = t * t * (3 - 2 * t);
    cornerR = lerp(SQUIRCLE_RADIUS, SCOOP_RADIUS, ease);
    scoopMix = ease;
  } else {
    const t = (p - 0.5) / 0.5;
    const ease = t * t * (3 - 2 * t);
    cornerR = lerp(SCOOP_RADIUS, 0, ease);
    scoopMix = lerp(1, 0.35, ease);
  }
  sheet.style.clipPath = p >= 0.995 ? 'none' : buildCornerPath(boxW, boxH, cornerR, scoopMix);

  // Photograph travels from card slot to right-side hero frame while sharpening from blur.
  const targetPhotoW = Math.min(540, vw * 0.43);
  const targetPhotoH = Math.min(480, vh - 196);
  const targetPhotoX = vw - 56 - targetPhotoW;
  const targetPhotoY = 104;

  const phX = lerp(state.photoRect.x, targetPhotoX, sizeT);
  const phY = lerp(state.photoRect.y, targetPhotoY, sizeT);
  const phW = lerp(state.photoRect.w, targetPhotoW, sizeT);
  const phH = lerp(state.photoRect.h, targetPhotoH, sizeT);
  const phR = lerp(18, 12, p);

  sheetPhoto.style.left = `${phX.toFixed(1)}px`;
  sheetPhoto.style.top = `${phY.toFixed(1)}px`;
  sheetPhoto.style.width = `${phW.toFixed(1)}px`;
  sheetPhoto.style.height = `${phH.toFixed(1)}px`;
  sheetPhoto.style.borderRadius = `${phR.toFixed(1)}px`;

  const blurPx = INITIAL_BLUR * Math.pow(1 - p, 1.35);
  const imgScale = lerp(1.08, 1.0, p);
  sheetImg.style.filter = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px) saturate(1.12)` : 'none';
  sheetImg.style.transform = `scale(${imgScale.toFixed(3)})`;

  // Title travels from the card footer up to the head of the full recipe page.
  const targetTitleX = 56;
  const targetTitleY = 98;
  const titleX = lerp(state.titleRect.x, targetTitleX, p);
  const titleY = lerp(state.titleRect.y, targetTitleY, p);
  const titleScale = lerp(1, 1.72, p);
  const titleW = lerp(state.titleRect.w, 330, p);

  sheetTitle.style.left = `${titleX.toFixed(1)}px`;
  sheetTitle.style.top = `${titleY.toFixed(1)}px`;
  sheetTitle.style.width = `${titleW.toFixed(1)}px`;
  sheetTitle.style.transform = `scale(${titleScale.toFixed(3)})`;

  // Recipe body & topbar settle in smoothly during the final third of expansion.
  const detailAlpha = gsap.utils.clamp(0, 1, (p - 0.62) / 0.34);
  const detailY = (1 - detailAlpha) * 18;
  sheetTopbar.style.opacity = detailAlpha.toFixed(3);
  sheetDetails.style.opacity = detailAlpha.toFixed(3);
  sheetDetails.style.transform = `translateY(${detailY.toFixed(1)}px)`;
  sheetCaption.style.opacity = detailAlpha.toFixed(3);

  // Background grid softly recedes while keeping the cream ground visible around the scoop.
  const gridFade = gsap.utils.clamp(0, 1, 1 - p * 1.45);
  indexChrome.style.opacity = gridFade.toFixed(3);
  siblings.forEach((el) => {
    el.style.opacity = gridFade.toFixed(3);
  });
}

let activeTween = null;

function openRecipe() {
  if (state.open) return;
  state.open = true;
  measureStart();
  featured.style.visibility = 'hidden';
  sheet.classList.add('is-active');

  if (activeTween) activeTween.kill();

  if (reduced) {
    state.p = 1;
    render();
    return;
  }

  state.p = 0;
  render();

  // Pace so mid-capture (~1.05s) lands squarely at p = 0.50 (scooped corners clearly visible),
  // and full-page square settle completes by 1.85s (before ~2.0s end capture).
  activeTween = gsap.timeline();
  activeTween.to(state, {
    p: 0.5,
    duration: DURATION * 0.56,
    ease: 'power2.inOut',
    onUpdate: render,
  }, 0.04);
  activeTween.to(state, {
    p: 1,
    duration: DURATION * 0.44 - 0.04,
    ease: 'power2.inOut',
    onUpdate: render,
  }, DURATION * 0.56 + 0.04);
}

function closeRecipe() {
  if (!state.open) return;
  state.open = false;
  if (activeTween) activeTween.kill();

  if (reduced) {
    state.p = 0;
    render();
    sheet.classList.remove('is-active');
    featured.style.visibility = 'visible';
    return;
  }

  activeTween = gsap.to(state, {
    p: 0,
    duration: 1.05,
    ease: 'power3.inOut',
    onUpdate: render,
    onComplete() {
      sheet.classList.remove('is-active');
      featured.style.visibility = 'visible';
      indexChrome.style.opacity = '1';
      siblings.forEach((el) => {
        el.style.opacity = '1';
      });
    },
  });
}

featured.addEventListener('click', openRecipe);
backBtn.addEventListener('click', closeRecipe);
window.addEventListener('resize', () => {
  styleRestingCard();
  if (state.open) render();
});

styleRestingCard();
