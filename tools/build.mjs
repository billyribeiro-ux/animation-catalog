#!/usr/bin/env node
// Builds catalog.json, index.html and the pattern list inside README.md from the
// pattern.json files. Run after adding or changing a pattern:
//   node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, listPatterns, patternProblems } from './lib.mjs';
import { renderTodo, survey } from './progress.mjs';

// Patterns still being written (bad metadata, missing files) are skipped with a warning
// rather than blocking the gallery; pass --strict to make them fail the build instead.
const all = listPatterns();
const broken = all.filter((pattern) => patternProblems(pattern).length);
if (broken.length && process.argv.includes('--strict')) {
  for (const pattern of broken) console.error(`✗ ${pattern.id}: ${patternProblems(pattern).join('; ')}`);
  process.exit(1);
}
for (const pattern of broken) console.error(`skipped ${pattern.id}: ${patternProblems(pattern).join('; ')}`);
const patterns = all.filter((pattern) => !broken.includes(pattern));
// Verified means the gate passed and no source file changed afterwards, so a pattern an
// author is still editing never appears in the gallery as finished.
const isVerified = (pattern) => {
  const reportFile = path.join(ROOT, 'reports', `${pattern.id}.json`);
  if (!fs.existsSync(reportFile)) return false;
  const report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
  const verifiedAt = Date.parse(report.verifiedAt ?? '');
  if (report.ok !== true || !Number.isFinite(verifiedAt)) return false;
  const dir = path.join(ROOT, pattern.dir);
  return fs.readdirSync(dir).every((name) => /^(?:preview-|thumb-)/.test(name) || fs.statSync(path.join(dir, name)).mtimeMs <= verifiedAt + 1000);
};
const entry = (pattern) => ({
  id: pattern.id,
  category: pattern.category,
  path: `/${pattern.dir}/`,
  summary: pattern.summary.trim(),
  tags: pattern.tags.map((tag) => tag.trim()),
  libs: pattern.libs,
  knobs: pattern.knobs ?? [],
  interaction: pattern.interaction ?? 'scroll',
  verified: isVerified(pattern),
});
const catalog = patterns.map(entry);
fs.writeFileSync(path.join(ROOT, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
// What is left, per category (TODO.md), and the counts shown in the gallery header.
const progress = survey();
fs.writeFileSync(path.join(ROOT, 'TODO.md'), renderTodo(progress));
const count = (value) => value.toLocaleString('en-US');

const escape = (text) => String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const categories = [...new Set(catalog.map((pattern) => pattern.category))];
const tags = [...new Set(catalog.flatMap((pattern) => pattern.tags))].sort();
// The gallery shows finished patterns only; the rest are counted, not previewed.
const shown = catalog.filter((pattern) => pattern.verified);
const pending = catalog.filter((pattern) => !pattern.verified);
// The gate proves a pattern at 1280×720. card-size.json holds the names of the patterns that
// did not run inside a card's live frame when every pattern was tried there (a check outside
// the gate, `cardsmoke`); those are played at full size in the gallery's viewer instead.
const cardSizeFile = path.join(ROOT, 'card-size.json');
// `phone` in the same file names the patterns that did not run inside a phone-sized card (a
// 358×201 strip): the gallery plays those in the viewer only while their card is that small.
const cardSize = fs.existsSync(cardSizeFile) ? JSON.parse(fs.readFileSync(cardSizeFile, 'utf8')) : {};
const fullSizeOnly = new Set(cardSize.failures ?? []);
const phoneFull = new Set(cardSize.phone?.failures ?? []);
const cards = shown.map((pattern) => `        <article class="card" data-id="${escape(pattern.id)}" data-path="${pattern.path}"${fullSizeOnly.has(pattern.id) ? ' data-live="full" title="Plays at full size in a viewer: this pattern is laid out for a 1280×720 stage"' : ''} data-tags="${escape(pattern.tags.join('|'))}" data-libs="${escape(pattern.libs.join('|'))}" data-text="${escape(`${pattern.id} ${pattern.summary} ${pattern.tags.join(' ')}`.toLowerCase())}">
          <div class="strip">
            ${[0, 1, 2].map((index) => `<img src="${pattern.path}preview-${index}.jpg" alt="" loading="lazy" />`).join('\n            ')}
          </div>
          <div class="body">
            <h2>${escape(pattern.id)}</h2>
            <p>${escape(pattern.summary)}</p>
            <div class="meta">
              <span class="libs">${pattern.libs.map(escape).join(' · ')}</span>
              <span class="badge ${pattern.verified ? 'ok' : 'no'}">${pattern.verified ? 'verified' : 'unverified'}</span>
            </div>
            <div class="tags">${pattern.tags.map((tag) => `<button class="tag" data-tag="${escape(tag)}">${escape(tag)}</button>`).join('')}</div>
          ${pattern.knobs.length ? `<details><summary>Tune</summary><ul>${pattern.knobs.map((knob) => `<li><code>${escape(knob.name)}</code> ${escape(knob.description)}</li>`).join('')}</ul></details>` : ''}
          <div class="actions">
              <a href="${pattern.path}" target="_blank" rel="noopener">Open ↗</a>
              <button class="play">${fullSizeOnly.has(pattern.id) ? 'Play full size' : 'Play live'}</button>
            </div>
          </div>
        </article>`).join('\n');

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Motion Catalog</title>
    <link rel="stylesheet" href="/shared/base.css" />
    <style>
      :root { color-scheme: dark; --line: #26262b; --mute: #9a978f; }
      body { background: #0b0b0c; }
      header { position: sticky; top: 0; z-index: 5; padding: 18px 28px 14px; background: rgba(11, 11, 12, .92); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }
      .row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
      h1 { margin: 0; font: 600 18px/1 var(--sans); letter-spacing: -.01em; }
      h1 span { color: var(--mute); font-weight: 400; margin-left: 8px; }
      input { flex: 1 1 260px; max-width: 460px; padding: 9px 12px; border-radius: 8px; border: 1px solid var(--line); background: #141416; color: var(--ink); font: 14px var(--sans); }
      select { padding: 9px 10px; border-radius: 8px; border: 1px solid var(--line); background: #141416; color: var(--ink); font: 13px var(--sans); }
      /* Tags: one scrollable rail of the commonest tags, the rest behind a button in a panel
         that overlays the grid instead of pushing it down. */
      .tagbar { position: relative; display: flex; align-items: center; gap: 10px; margin-top: 8px; font: 12px var(--sans); color: var(--mute); }
      .tags__label { flex: none; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
      .rail { flex: 1 1 auto; min-width: 0; display: flex; gap: 6px; padding: 2px; overflow-x: auto; white-space: nowrap; scrollbar-width: none; }
      .rail::-webkit-scrollbar { display: none; }
      .chip, .tag { flex: none; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--line); background: #141416; color: var(--mute); font: 12px var(--sans); cursor: pointer; }
      .chip:hover, .tag:hover { color: var(--ink); border-color: #3a3a40; }
      .chip.on { color: #0b0b0c; background: #ffb08a; border-color: #ffb08a; }
      .tags__more { flex: none; padding: 4px 12px; border-radius: 999px; border: 1px solid var(--line); background: #141416; color: var(--mute); font: 12px var(--sans); cursor: pointer; }
      .tags__more:hover, .tags__more[aria-expanded="true"] { color: #ffb08a; border-color: #6a4a3a; }
      .panel { position: absolute; left: 0; right: 0; top: calc(100% + 6px); z-index: 6; display: none; max-height: min(52vh, 440px); overflow-y: auto; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: #101012; box-shadow: 0 22px 44px -20px rgba(0, 0, 0, .9); flex-wrap: wrap; gap: 6px; align-content: flex-start; }
      .panel.open { display: flex; }
      .progress { margin: 10px 0 0; font: 12.5px/1.8 var(--sans); color: var(--mute); }
      .progress b { color: var(--ink); }
      .pcat { margin-right: 12px; white-space: nowrap; color: var(--mute); }
      .pcat:hover { color: var(--ink); text-decoration: underline; }
      .pcat.now { color: #ffb08a; font-weight: 600; }
      .pcat.fin { color: #8fd6a0; }
      main { padding: 22px 28px 60px; display: grid; gap: 22px; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); }
      .card { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #101012; }
      .strip { position: relative; aspect-ratio: 16 / 9; background: #000; overflow: hidden; }
      .strip img, .strip iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; object-fit: cover; }
      .strip img { opacity: 0; transition: opacity .6s; }
      .card:hover .strip img, .card:focus-within .strip img { animation: cycle 2.7s infinite; }
      .strip img:nth-child(1) { animation-delay: 0s; }
      .strip img:nth-child(2) { animation-delay: .9s; }
      .strip img:nth-child(3) { animation-delay: 1.8s; }
      .card:not(.playing) .strip img:first-child { opacity: 1; animation: none; }
      /* The live frame is added to the strip on Play and removed on Stop (see the script):
         a page is given a fixed number of frames, so the index cannot ship one per card. */
      .card.playing .strip img { display: none; }
      @keyframes cycle { 0%, 30% { opacity: 1; } 38%, 92% { opacity: 0; } 100% { opacity: 1; } }
      .body { padding: 14px 16px 16px; display: grid; gap: 8px; }
      h2 { margin: 0; font: 500 15px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--ink); }
      p { margin: 0; font: 13px/1.5 var(--sans); color: #c9c6be; }
      .meta { display: flex; justify-content: space-between; gap: 10px; font: 12px var(--sans); color: var(--mute); }
      .badge.ok { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #1b2a1f; color: #8fd6a0; }
      .badge.no { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #2a1f1b; color: #e0a080; }
      .tags { display: flex; flex-wrap: wrap; gap: 6px; }
      details { font: 12.5px/1.5 var(--sans); color: var(--mute); }
      summary { cursor: pointer; color: #c9c6be; }
      ul { margin: 6px 0 0; padding-left: 18px; }
      code { color: var(--ink); }
      .actions { display: flex; gap: 14px; font: 13px var(--sans); margin-top: 2px; }
      a, .play { color: #ffb08a; text-decoration: none; }
      a:hover, .play:hover { text-decoration: underline; }
      .empty { grid-column: 1 / -1; color: var(--mute); font: 14px var(--sans); }
      /* The viewer: one pattern at the size the gate proves it at (1280×720), scaled to fit. */
      .viewer { position: fixed; inset: 0; z-index: 20; display: grid; grid-template-rows: auto 1fr; background: rgba(9, 9, 11, .97); }
      .viewer[hidden] { display: none; }
      .viewer__bar { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: center; padding: 10px 20px; font: 13px/1.4 var(--sans); color: var(--mute); border-bottom: 1px solid var(--line); }
      .viewer__bar code { font: 500 14px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--ink); }
      .viewer__bar .spacer { flex: 1; }
      .viewer__bar button { background: #141418; color: #f4f2ec; border: 1px solid var(--line); border-radius: 6px; padding: 8px 14px; font: 13px/1 var(--sans); cursor: pointer; }
      .viewer__stage { position: relative; min-height: 0; }
      .viewer__stage iframe { position: absolute; left: 50%; top: 50%; width: 1280px; height: 720px; border: 0; background: #000; transform: translate(-50%, -50%) scale(var(--zoom, 1)); box-shadow: 0 0 0 1px var(--line), 0 30px 80px rgba(0, 0, 0, .6); }
      body.viewing { overflow: hidden; }
      /* On a narrow screen the category counts are in the select, and a sticky header a third
         of the screen tall is in the way: there the header scrolls away with the page. */
      @media (max-width: 700px) {
        header { position: static; }
        .progress { display: none; }
      }
      .wip { margin: 0 28px 40px; font: 13px/1.7 var(--sans); color: var(--mute); }
      .wip summary { cursor: pointer; color: #c9c6be; }
      .wip code { margin-right: 10px; }
      .pager { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 28px; font: 13px/1 var(--sans); color: var(--mute); }
      .pager__info { font-variant-numeric: tabular-nums; }
      .pager__btns { display: flex; gap: 8px; }
      .pager button { background: #141418; color: #f4f2ec; border: 1px solid var(--line); border-radius: 6px; padding: 8px 14px; font: 13px/1 var(--sans); cursor: pointer; }
      .pager button:hover:not(:disabled) { border-color: #4a4a55; background: #1b1b21; }
      .pager button:disabled { opacity: 0.35; cursor: default; }
    </style>
  </head>
  <body>
    <header>
      <div class="row">
        <h1>Motion Catalog<span id="count">${shown.length}</span></h1>
        <input id="search" type="search" placeholder="Search by name, effect or tag  ( / )" autocomplete="off" />
        <select id="category"><option value="">All categories</option>${categories.map((category) => `<option>${category}</option>`).join('')}</select>
        <select id="lib"><option value="">All libraries</option>${[...new Set(catalog.flatMap((pattern) => pattern.libs))].sort().map((lib) => `<option>${escape(lib)}</option>`).join('')}</select>
      </div>
      <p class="progress"><b>${count(progress.done)}</b> of ${count(progress.total)} verified · one category at a time: ${progress.categories.map((category) => `<a class="pcat${category.name === progress.current ? ' now' : category.done === category.total ? ' fin' : ''}" href="#" data-category="${category.name}">${category.name} ${count(category.done)}/${count(category.total)}</a>`).join(' ')} · <a href="/TODO.md">full checklist</a></p>
      <div class="tagbar">
        <span class="tags__label">Tags</span>
        <div class="rail" id="rail"></div>
        <button class="tags__more" id="more" type="button" aria-expanded="false" aria-controls="panel">All ${tags.length} tags ▾</button>
        <div class="panel" id="panel">${tags.map((tag) => `<button class="chip" data-tag="${escape(tag)}">${escape(tag)}</button>`).join('')}</div>
      </div>
    </header>
    <nav class="pager" aria-label="Pagination top">
      <span class="pager__info" data-pager-info></span>
      <div class="pager__btns">
        <button type="button" data-pager-prev>← Previous</button>
        <button type="button" data-pager-next>Next →</button>
      </div>
    </nav>
    <main id="grid">
${cards}
    </main>
    <nav class="pager" aria-label="Pagination bottom">
      <span class="pager__info" data-pager-info></span>
      <div class="pager__btns">
        <button type="button" data-pager-prev>← Previous</button>
        <button type="button" data-pager-next>Next →</button>
      </div>
    </nav>
${pending.length ? `    <details class="wip">
      <summary>${pending.length} ${pending.length === 1 ? 'pattern is' : 'patterns are'} still being written, hidden until verified</summary>
      <p>${pending.map((pattern) => `<code>${escape(pattern.id)}</code>`).join(' ')}</p>
    </details>` : ''}
    <div class="viewer" id="viewer" hidden>
      <div class="viewer__bar">
        <code id="viewer-name"></code>
        <span>1280 × 720, scaled to fit</span>
        <span class="spacer"></span>
        <a id="viewer-open" target="_blank" rel="noopener">Open full page ↗</a>
        <button id="viewer-close" type="button">Close (Esc)</button>
      </div>
      <div class="viewer__stage" id="viewer-stage"></div>
    </div>
    <script>
      const PAGE_SIZE = 50;
      const cards = [...document.querySelectorAll('.card')];
      const state = { q: '', tag: '', category: '', lib: '', page: 1 };
      const search = document.getElementById('search');
      const pagerInfos = [...document.querySelectorAll('[data-pager-info]')];
      const prevBtns = [...document.querySelectorAll('[data-pager-prev]')];
      const nextBtns = [...document.querySelectorAll('[data-pager-next]')];
      const apply = () => {
        const matched = [];
        for (const card of cards) {
          const ok = (!state.q || card.dataset.text.includes(state.q)) &&
            (!state.tag || card.dataset.tags.split('|').includes(state.tag)) &&
            (!state.category || card.dataset.id.startsWith(state.category + '.')) &&
            (!state.lib || card.dataset.libs.split('|').includes(state.lib));
          if (ok) matched.push(card);
          // A card that leaves the page stops playing: its pattern should not keep running unseen.
          if (card.classList.contains('playing')) stop(card);
          card.hidden = true;
        }
        const totalPages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
        if (state.page > totalPages) state.page = totalPages;
        if (state.page < 1) state.page = 1;
        const start = (state.page - 1) * PAGE_SIZE;
        const end = Math.min(start + PAGE_SIZE, matched.length);
        for (let i = start; i < end; i++) matched[i].hidden = false;
        document.getElementById('count').textContent = matched.length + ' of ${shown.length}';
        const info = matched.length
          ? 'Page ' + state.page + ' of ' + totalPages + ' · showing ' + (start + 1) + '–' + end + ' of ' + matched.length
          : 'No matching patterns';
        for (const el of pagerInfos) el.textContent = info;
        for (const btn of prevBtns) btn.disabled = state.page <= 1;
        for (const btn of nextBtns) btn.disabled = state.page >= totalPages;
        drawRail();
      };
      // The rail carries the commonest tags plus the active one; the panel behind the button has all of them.
      const rail = document.getElementById('rail');
      const panel = document.getElementById('panel');
      const more = document.getElementById('more');
      const counts = new Map();
      for (const card of cards) for (const tag of card.dataset.tags.split('|')) counts.set(tag, (counts.get(tag) ?? 0) + 1);
      const popular = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 18).map(([tag]) => tag);
      const drawRail = () => {
        const active = state.tag && !popular.includes(state.tag) ? [state.tag] : [];
        rail.replaceChildren(...[...active, ...popular].map((tag) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = state.tag === tag ? 'chip on' : 'chip';
          chip.dataset.tag = tag;
          chip.textContent = tag;
          return chip;
        }));
        [...panel.querySelectorAll('.chip')].forEach((chip) => { chip.className = state.tag === chip.dataset.tag ? 'chip on' : 'chip'; });
      };
      const setPanel = (open) => { panel.classList.toggle('open', open); more.setAttribute('aria-expanded', String(open)); };
      more.addEventListener('click', () => setPanel(!panel.classList.contains('open')));
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setPanel(false); });
      // The live frame is made on Play and removed on Stop. The index used to carry one frame
      // per card, but Chromium gives a page only its first thousand frames: every card after
      // those showed a black strip on Play. A frame that is only hidden also keeps its page
      // running, with its viewport shrunk to nothing, which some patterns draw badly.
      const stop = (card) => {
        card.classList.remove('playing');
        card.querySelector('iframe')?.remove();
        card.querySelector('.play').textContent = 'Play live';
      };
      // Patterns laid out for a full stage play in the viewer instead: the frame is 1280×720
      // whatever the window, and CSS scales the picture to fit.
      const viewer = document.getElementById('viewer');
      const viewerStage = document.getElementById('viewer-stage');
      let viewerFrame = null;
      let viewerReturn = null;
      const fitViewer = () => {
        if (!viewerFrame) return;
        const box = viewerStage.getBoundingClientRect();
        viewerStage.style.setProperty('--zoom', Math.max(0.2, Math.min((box.width - 24) / 1280, (box.height - 24) / 720)).toFixed(4));
      };
      const closeViewer = () => {
        viewerFrame?.remove();
        viewerFrame = null;
        viewer.hidden = true;
        document.body.classList.remove('viewing');
        viewerReturn?.focus();
      };
      const openViewer = (card, button) => {
        closeViewer();
        viewerReturn = button;
        document.getElementById('viewer-name').textContent = card.dataset.id;
        document.getElementById('viewer-open').href = card.dataset.path;
        viewerFrame = document.createElement('iframe');
        viewerFrame.title = card.dataset.id;
        viewerFrame.src = card.dataset.path;
        viewerStage.appendChild(viewerFrame);
        viewer.hidden = false;
        document.body.classList.add('viewing');
        fitViewer();
        document.getElementById('viewer-close').focus();
      };
      window.addEventListener('resize', fitViewer);
      document.getElementById('viewer-close').addEventListener('click', closeViewer);
      viewer.addEventListener('click', (event) => { if (event.target === viewer || event.target === viewerStage) closeViewer(); });
      document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !viewer.hidden) closeViewer(); });
      // A pattern that cannot show its effect inside a phone-sized card (card-size.json, "phone")
      // plays in the viewer while its card is that small, and inside the card at the desktop size.
      const phoneFull = new Set(${JSON.stringify([...phoneFull])});
      const toggle = (card, button) => {
        if (card.dataset.live === 'full' || (phoneFull.has(card.dataset.id) && card.querySelector('.strip').getBoundingClientRect().width < 380)) return openViewer(card, button);
        if (card.classList.contains('playing')) return stop(card);
        const frame = document.createElement('iframe');
        frame.title = card.dataset.id;
        frame.src = card.dataset.path;
        card.querySelector('.strip').appendChild(frame);
        card.classList.add('playing');
        card.querySelector('.play').textContent = 'Stop';
      };
      search.addEventListener('input', () => { state.q = search.value.trim().toLowerCase(); state.page = 1; apply(); });
      document.getElementById('category').addEventListener('change', (event) => { state.category = event.target.value; state.page = 1; apply(); });
      document.getElementById('lib').addEventListener('change', (event) => { state.lib = event.target.value; state.page = 1; apply(); });
      for (const btn of prevBtns) btn.addEventListener('click', () => { if (state.page > 1) { state.page--; apply(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
      for (const btn of nextBtns) btn.addEventListener('click', () => { state.page++; apply(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      document.addEventListener('click', (event) => {
        if (!event.target.closest('.tagbar')) setPanel(false);
        // Chips in the rail and the panel, and the tag buttons on a card, all filter by tag.
        const tag = event.target.closest('.chip, .tag');
        if (tag) { state.tag = state.tag === tag.dataset.tag ? '' : tag.dataset.tag; state.page = 1; setPanel(false); apply(); }
        const category = event.target.closest('.pcat');
        if (category) { event.preventDefault(); state.category = category.dataset.category; document.getElementById('category').value = state.category; state.page = 1; apply(); }
        const play = event.target.closest('.play');
        if (play) toggle(play.closest('.card'), play);
      });
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setPanel(false);
        if (event.key === '/' && document.activeElement !== search) { event.preventDefault(); search.focus(); }
      });
      apply();
    </script>
  </body>
</html>
`;
console.log(`gallery: ${shown.length} cards, ${fullSizeOnly.size} of them play at full size, ${phoneFull.size} more while their card is phone-sized`);
// The gallery's script is parsed here, before the page is written: a page whose script does
// not parse looks complete and does nothing when served.
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
if (!inline.length) throw new Error('the gallery has no inline script');
for (const script of inline) new vm.Script(script, { filename: 'gallery-inline-script.js' });
fs.writeFileSync(path.join(ROOT, 'index.html'), html);

// README list
const readmeFile = path.join(ROOT, 'README.md');
const readme = fs.readFileSync(readmeFile, 'utf8');
const lines = [
  '| Pattern | What it does | Libraries | Verified |',
  '| --- | --- | --- | --- |',
  ...catalog.map((pattern) => `| \`${pattern.id}\` | ${pattern.summary.replace(/\|/g, '\\|')} | ${pattern.libs.join(', ')} | ${pattern.verified ? 'yes' : 'no'} |`),
];
const next = readme.replace(/(<!-- BEGIN AUTO -->)[\s\S]*(<!-- END AUTO -->)/, `$1\n${lines.join('\n')}\n$2`);
fs.writeFileSync(readmeFile, next);
console.log(`built catalog.json, index.html, README list: ${catalog.length} patterns, ${catalog.filter((pattern) => pattern.verified).length} verified`);
