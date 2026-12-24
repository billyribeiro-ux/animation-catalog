// Cross-category look-alikes: pairs of patterns of two different categories whose names (and where
// useful their summaries) say the same thing. The review of stage 3 compares a pattern only with its
// own category, so this is the list it cannot see. Read-only.
//   node crosscat3.mjs            prints the tiers and their counts, writes crosscat3.txt next to the
//                                 stage 3 work files (catalog-curate3)
import fs from 'node:fs';

const CATALOG = '/Users/billyribeiro/clones/animation-catalog/catalog.json';
const OUT = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/crosscat3.txt';
// Words of an id that only name the medium, the library or the category: they are not the idea.
const CARRIERS = new Set(['canvas', 'shader', 'shaders', 'three', 'ogl', 'svg', 'webgl', 'gl', 'gpu', 'css', 'dom', 'gsap', 'scroll', 'scrolled', 'scrub', 'scrubbed', 'pointer', 'ui', 'text', 'image', 'transition', 'hover', 'click', 'drag']);
const STOP = new Set('about after again all also and are because before between both but can could does each ever every first for from have how into its just like make more most much none not once only other over some than that the their them then these they this those through time under use used when where which while will with within without your reach pattern effect you see one two three four five six seven eight nine ten'.split(' '));
const rows = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
const nameOf = (id) => id.split('.').slice(1).join('.');
const tokensOf = (id) => nameOf(id).split('-').filter((token) => !CARRIERS.has(token));
const wordsOf = (summary) => new Set(summary.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((word) => word.length >= 5 && !STOP.has(word)));
const info = rows.map((row) => ({ id: row.id, category: row.category, name: nameOf(row.id), tokens: tokensOf(row.id), words: wordsOf(row.summary) }));
// The same tokens under one key, whatever the medium words around them.
const byKey = new Map();
for (const pattern of info) {
  const key = pattern.tokens.join('-');
  if (!key) continue;
  byKey.set(key, [...(byKey.get(key) ?? []), pattern]);
}
const pairs = new Map(); // "a|b" (sorted) -> { a, b, shared, kind, summary }
const add = (a, b, shared, kind) => {
  if (a.category === b.category) return;
  const [x, y] = [a.id, b.id].sort();
  const key = `${x}|${y}`;
  const summary = [...a.words].filter((word) => b.words.has(word)).length;
  const pair = pairs.get(key);
  if (pair) { pair.shared = [...new Set([...pair.shared, ...shared])]; pair.summary = Math.max(pair.summary, summary); if (kind === 'same') pair.kind = 'same'; return; }
  pairs.set(key, { a: x, b: y, shared: [...new Set(shared)], kind, summary });
};
// An inverted index on tokens: every pair is looked at once per shared token.
const owners = new Map();
for (const pattern of info) for (const token of pattern.tokens) owners.set(token, [...(owners.get(token) ?? []), pattern]);
for (const [token, list] of owners) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) add(list[i], list[j], [token], 'token');
for (const pair of pairs.values()) {
  const ta = tokensOf(pair.a); const tb = tokensOf(pair.b);
  const shared = pair.shared.length;
  const same = shared === ta.length && shared === tb.length;
  const part = shared >= 2 && (shared === ta.length || shared === tb.length);
  // Tier 2: one name is the other with a word added. Tier 3: at least three name words shared, or
  // two with a summary that agrees closely. Anything looser is left out: two generic words such as
  // "text reveal" are shared by hundreds of patterns.
  pair.tier = same ? 1 : shared >= 2 && (shared === ta.length || shared === tb.length) ? 2 : shared >= 3 || (shared >= 2 && pair.summary >= 8) ? 3 : 4;
}
const list = [...pairs.values()].sort((x, y) => x.tier - y.tier || y.shared.length - x.shared.length || x.a.localeCompare(y.a));
const line = (pair) => `${pair.tier}  ${pair.a}  <>  ${pair.b}   [${pair.shared.join(' ')}${pair.summary >= 3 ? `; ${pair.summary} shared summary words` : ''}]`;
const tiers = [1, 2, 3, 4].map((tier) => list.filter((pair) => pair.tier === tier));
fs.writeFileSync(OUT, [`Cross-category look-alikes, read-only list written ${new Date().toISOString()} by crosscat3.mjs.`, 'Tier 1: the same name once medium and category words are dropped.', 'Tier 2: two or more name words shared.', 'Tier 3: one name word shared and at least four summary words shared.', 'Tier 4: one name word shared only (weak).', '', ...tiers.flatMap((group, at) => [`== tier ${at + 1}: ${group.length} pairs`, ...group.map(line), ''])].join('\n'));
console.log(`pairs across categories: ${pairs.size}: tier 1 (same name) ${tiers[0].length}, tier 2 (two or more name words) ${tiers[1].length}, tier 3 (one word and the summary agrees) ${tiers[2].length}, tier 4 (one word only) ${tiers[3].length}`);
const categories = new Map();
for (const pair of list.filter((item) => item.tier <= 3)) { const key = [pair.a.split('.')[0], pair.b.split('.')[0]].sort().join('-'); categories.set(key, (categories.get(key) ?? 0) + 1); }
console.log(`tiers 1 to 3 by pair of categories: ${[...categories].sort((x, y) => y[1] - x[1]).map(([key, count]) => `${key} ${count}`).join(', ')}`);
const which = Number(process.argv[2] ?? 2);
for (let tier = 1; tier <= which; tier++) { console.log(`-- tier ${tier}`); for (const pair of tiers[tier - 1]) console.log(line(pair)); }
