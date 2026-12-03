/**
 * Read-Time ETA Countdown.
 *
 * Counts the article's words at load time, converts them to minutes using `WORDS_PER_MINUTE`,
 * and counts down remaining reading time as ScrollTrigger tracks scroll progress through the essay.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORDS_PER_MINUTE = 75; // calibrated reading pace for careful long-form prose
const SCRUB = 0.2; // seconds of smoothing on the remaining-time bar
// ---------------------------------------------------------------------------------------------

const article = document.querySelector('[data-article]');
const etaPill = document.querySelector('[data-eta-pill]');
const etaText = document.querySelector('[data-eta-text]');
const etaMeta = document.querySelector('[data-eta-meta]');
const etaMeter = document.querySelector('[data-eta-meter]');
const wordSummary = document.querySelector('[data-word-summary]');

const words = (article.textContent || '').trim().split(/\s+/).filter(Boolean).length;
const totalMinutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
wordSummary.textContent = `${words} words · ${totalMinutes} min read`;

function renderEta(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const remaining = 1 - clamped;
  const secondsLeft = Math.round(remaining * totalMinutes * 60);
  const minsLeft = Math.ceil(secondsLeft / 60);
  const pctRead = Math.round(clamped * 100);

  if (clamped >= 0.98) {
    etaText.textContent = '0 min left · Done';
    etaMeta.textContent = '100% read';
    etaPill.classList.add('is-complete');
  } else {
    etaText.textContent = `${minsLeft} min left`;
    etaMeta.textContent = `${pctRead}% read`;
    etaPill.classList.remove('is-complete');
  }
}

const proxy = { progress: 0 };

gsap.to(proxy, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderEta(proxy.progress);
    gsap.set(etaMeter, { scaleX: Math.max(0, 1 - proxy.progress) });
  },
});

renderEta(0);
