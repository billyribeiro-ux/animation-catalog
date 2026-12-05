/**
 * Typeahead ghost completion. Typing a prefix summons a gray ghost continuation that sits
 * exactly at the caret (measured with a hidden mirror span). Finish the phrase — or press
 * Tab — and the ghost vanishes, the query locks into crisp ink with an underline sweep, and
 * the matching row in the dropdown is flagged as the exact match.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_ROWS = 5;
const SUGGESTIONS = [
  { q: 'deploy staging', k: 'guide' },
  { q: 'deploy production', k: 'runbook' },
  { q: 'deploy preview', k: 'cli' },
  { q: 'deployment logs', k: 'reference' },
  { q: 'rollback a deploy', k: 'guide' },
  { q: 'staging database seed', k: 'api' },
  { q: 'staging vs production', k: 'compare' },
  { q: 'preview urls', k: 'cli' },
];
// ---------------------------------------------------------------------------------------------

const input = document.querySelector('[data-input]');
const mirror = document.querySelector('[data-mirror]');
const ghost = document.querySelector('[data-ghost]');
const rule = document.querySelector('[data-rule]');
const bar = document.querySelector('[data-bar]');
const drop = document.querySelector('[data-drop]');
const meta = document.querySelector('[data-meta]');

const esc = (s) =>
  s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

let locked = false;

function update() {
  const typed = input.value;
  mirror.textContent = typed;
  const width = mirror.getBoundingClientRect().width;
  const matches = typed ? SUGGESTIONS.filter((s) => s.q.startsWith(typed)) : SUGGESTIONS.slice();
  const best = typed
    ? matches.slice().sort((a, b) => a.q.length - b.q.length)[0]
    : null;
  const rest = best && best.q.length > typed.length ? best.q.slice(typed.length) : '';
  const exact = Boolean(best && typed.length > 0 && typed === best.q);

  ghost.textContent = rest;
  ghost.style.opacity = rest ? '1' : '0';
  ghost.style.transform = `translateX(${width + 1}px)`;
  bar.classList.toggle('predicting', Boolean(rest));
  rule.style.width = `${width}px`;

  if (exact && !locked) {
    locked = true;
    bar.classList.add('locked');
    gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.55, ease: 'power3.out' });
    gsap.fromTo(
      bar,
      { boxShadow: '0 0 0 0 rgba(184, 69, 26, 0.35)' },
      { boxShadow: '0 0 0 14px rgba(184, 69, 26, 0)', duration: 0.7, ease: 'power2.out', clearProps: 'boxShadow' }
    );
  } else if (!exact && locked) {
    locked = false;
    bar.classList.remove('locked');
    gsap.to(rule, { scaleX: 0, duration: 0.25, ease: 'power2.in' });
  }

  const rows = (typed ? matches : SUGGESTIONS).slice(0, MAX_ROWS);
  drop.innerHTML = rows.length
    ? rows
        .map((s) => {
          const isExact = exact && s.q === typed;
          const state = isExact ? ' exact' : s === best ? ' best' : '';
          const icon = isExact ? '✓' : '→';
          return `<div class="row${state}"><span class="ic">${icon}</span><span class="q"><b>${esc(
            s.q.slice(0, typed.length)
          )}</b>${esc(s.q.slice(typed.length))}</span><span class="k">${s.k}</span></div>`;
        })
        .join('')
    : '<div class="row"><span class="ic">·</span><span class="q">No matches — keep typing</span></div>';

  const verb = exact ? 'exact match locked' : typed ? `${matches.length} matching` : 'suggestions';
  meta.textContent = `${rows.length} shown · ${verb}`;
}

input.addEventListener('input', update);
input.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const typed = input.value;
  const best = SUGGESTIONS.filter((s) => s.q.startsWith(typed)).sort(
    (a, b) => a.q.length - b.q.length
  )[0];
  if (!best) return;
  e.preventDefault();
  input.value = best.q;
  update();
});

update();
