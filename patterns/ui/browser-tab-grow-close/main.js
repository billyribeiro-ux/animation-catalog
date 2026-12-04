/**
 * Browser tab grow/close. A new tab springs open from zero width with a back ease — the flex
 * strip reflows every frame, so its neighbours visibly slide to make room — the active tab
 * holds a little more width, and closing collapses the tab to nothing while the neighbours
 * glide shut over the gap.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TAB_W = 190; // resting width of an inactive tab
const ACTIVE_W = 216; // resting width of the active tab
const GROW = 1.9; // seconds for a new tab to open — long enough to stay mid-flight
const GROW_EASE = 'power3.inOut'; // the width ease; slow start, gentle settle
const CLOSE = 0.42; // seconds for a tab to collapse
const MAX_TABS = 5; // the strip only fits this many before the + button shakes
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-tabs]');
const addBtn = document.querySelector('[data-add]');
const urlEl = document.querySelector('[data-url]');
const clockEl = document.querySelector('[data-clock]');
const pages = [...document.querySelectorAll('.page')];

const URLS = {
  overview: 'atlas.studio/overview',
  fieldwork: 'atlas.studio/fieldwork',
  gallery: 'atlas.studio/gallery',
  newtab: 'New Tab',
};

const activeTab = () => strip.querySelector('.is-active');

// Park the initial widths (all widths live inline so GSAP owns the property).
gsap.set('[data-tabs] .tab', { width: (i, el) => (el.classList.contains('is-active') ? ACTIVE_W : TAB_W) });

function switchPage(name) {
  pages.forEach((page) => page.classList.toggle('is-active', page.dataset.page === name));
  const shown = pages.find((page) => page.dataset.page === name);
  gsap.fromTo(shown, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' });
  urlEl.textContent = URLS[name] || name;
}

function activate(tab) {
  const old = activeTab();
  if (old === tab) return;
  old.classList.remove('is-active');
  tab.classList.add('is-active');
  gsap.to(old, { width: TAB_W, duration: 0.32, ease: 'power2.out' });
  gsap.to(tab, { width: ACTIVE_W, duration: 0.32, ease: 'power2.out' });
  switchPage(tab.dataset.page);
}

function addTab() {
  if (strip.children.length >= MAX_TABS) {
    gsap.fromTo(addBtn, { x: 0 }, { x: -4, duration: 0.06, repeat: 5, yoyo: true, ease: 'none', clearProps: 'x' });
    return;
  }
  const tab = document.createElement('div');
  tab.className = 'tab';
  tab.dataset.page = 'newtab';
  tab.innerHTML =
    '<span class="fav" style="background: #c9a227"></span><span class="lbl">New Tab</span><button class="x" aria-label="Close tab">×</button>';
  const old = activeTab();
  if (old) {
    old.classList.remove('is-active');
    gsap.to(old, { width: TAB_W, duration: 0.32, ease: 'power2.out' });
  }
  tab.classList.add('is-active');
  strip.appendChild(tab);
  // The spring: width 0 to the active width; flex reflows the neighbours every frame.
  gsap.fromTo(tab, { width: 0, opacity: 0 }, { width: ACTIVE_W, opacity: 1, duration: GROW, ease: GROW_EASE });
  switchPage('newtab');
}

function closeTab(tab) {
  if (strip.children.length === 1) {
    gsap.fromTo(tab, { x: 0 }, { x: -4, duration: 0.06, repeat: 5, yoyo: true, ease: 'none', clearProps: 'x' });
    return;
  }
  const wasActive = tab.classList.contains('is-active');
  const index = [...strip.children].indexOf(tab);
  gsap.to(tab, {
    width: 0,
    paddingLeft: 0,
    paddingRight: 0,
    marginLeft: 0,
    marginRight: 0,
    opacity: 0,
    duration: CLOSE,
    ease: 'power2.in',
    onComplete: () => tab.remove(),
  });
  if (wasActive) {
    const next = strip.children[Math.max(0, index - 1)] || strip.children[0];
    activate(next);
  }
}

strip.addEventListener('click', (event) => {
  const tab = event.target.closest('.tab');
  if (!tab) return;
  if (event.target.closest('.x')) closeTab(tab);
  else if (!tab.classList.contains('is-active')) activate(tab);
});
addBtn.addEventListener('click', addTab);

// The new tab page keeps a live clock so an open tab never sits still for long.
function tick() {
  const now = new Date();
  clockEl.firstChild.textContent = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
}
tick();
setInterval(tick, 1000);
