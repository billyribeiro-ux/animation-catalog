/**
 * Hero morph to header: a shared image container reparents from a split-screen hero frame into
 * the full-bleed top header of the next view while GSAP Flip interpolates bounds and radius.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 1.38; // seconds the shared hero image takes to morph into the header
const COPY_EXIT = 0.52; // seconds for outgoing copy to clear
const BODY_ENTER = 0.56; // seconds for the next view body to arrive
const BODY_DELAY = 0.86; // seconds into the morph when the next view body begins entering
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const heroView = document.querySelector('[data-view-hero]');
const heroCopy = document.querySelector('[data-hero-copy]');
const heroSlot = document.querySelector('[data-hero-slot]');
const articleView = document.querySelector('[data-view-article]');
const headerSlot = document.querySelector('[data-header-slot]');
const articleBody = document.querySelector('[data-article-body]');
const sharedMedia = document.querySelector('[data-shared]');
const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

let inArticle = false;
let busy = false;

function toArticle() {
  if (busy || inArticle) return;
  busy = true;
  inArticle = true;

  const state = Flip.getState(sharedMedia, { props: 'borderRadius' });

  articleView.classList.add('is-active');
  articleView.setAttribute('aria-hidden', 'false');
  headerSlot.appendChild(sharedMedia);
  sharedMedia.classList.add('is-header');

  const tl = gsap.timeline({
    onComplete() {
      heroView.style.visibility = 'hidden';
      heroView.style.pointerEvents = 'none';
      busy = false;
    },
  });

  tl.to(heroCopy, { autoAlpha: 0, y: -28, duration: COPY_EXIT, ease: 'power2.in' }, 0);
  tl.add(
    Flip.from(state, {
      duration: MORPH_DURATION,
      ease: EASE,
      absolute: true,
      prune: true,
    }),
    0
  );
  tl.fromTo(
    articleBody,
    { autoAlpha: 0, y: 34 },
    { autoAlpha: 1, y: 0, duration: BODY_ENTER, ease: 'power3.out' },
    BODY_DELAY
  );
}

function toHero() {
  if (busy || !inArticle) return;
  busy = true;
  inArticle = false;

  const state = Flip.getState(sharedMedia, { props: 'borderRadius' });

  heroView.style.visibility = 'visible';
  heroView.style.pointerEvents = 'auto';
  heroSlot.appendChild(sharedMedia);
  sharedMedia.classList.remove('is-header');

  const tl = gsap.timeline({
    onComplete() {
      articleView.classList.remove('is-active');
      articleView.setAttribute('aria-hidden', 'true');
      busy = false;
    },
  });

  tl.to(articleBody, { autoAlpha: 0, y: 24, duration: COPY_EXIT, ease: 'power2.in' }, 0);
  tl.add(
    Flip.from(state, {
      duration: MORPH_DURATION,
      ease: EASE,
      absolute: true,
      prune: true,
    }),
    0
  );
  tl.fromTo(
    heroCopy,
    { autoAlpha: 0, y: -24 },
    { autoAlpha: 1, y: 0, duration: BODY_ENTER, ease: 'power3.out' },
    BODY_DELAY
  );
}

triggerBtn.addEventListener('click', toArticle);
backBtn.addEventListener('click', toHero);
