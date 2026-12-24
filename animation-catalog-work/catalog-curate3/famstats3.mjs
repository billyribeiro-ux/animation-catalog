// Family lines so far: how many, how big, how many touch a pattern a judge flagged.
import fs from 'node:fs';
const DIR = '/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3';
const flagged = new Set();
for (const name of fs.readdirSync(DIR).filter((item) => /^strength3-[a-z]+-\d\.txt$/.test(item))) {
  for (const line of fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n')) {
    const grade = /^([a-z]+\.[a-z0-9-]+)\s+[—–]\s+(filler|duplicate)/.exec(line.trim());
    if (grade) flagged.add(grade[1]);
  }
}
const byCat = {};
const seen = new Set();
for (const name of [...fs.readdirSync(DIR).filter((item) => /^(families|strength)3-/.test(item))]) {
  for (const line of fs.readFileSync(`${DIR}/${name}`, 'utf8').split('\n').map((item) => item.trim())) {
    if (!line.startsWith('family:')) continue;
    const members = line.replace(/^family:\s*/, '').split(/\s+[—–]\s+/)[0].split(',').map((id) => id.trim().replace(/\.$/, '')).filter((id) => /^[a-z]+\.[a-z0-9-]+$/.test(id));
    if (members.length < 2) continue;
    const key = [...members].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const cat = members[0].split('.')[0];
    byCat[cat] ||= { families: 0, members: new Set(), touched: 0, big: 0, selected: 0, pairs: 0 };
    const s = byCat[cat];
    s.families++; members.forEach((id) => s.members.add(id));
    const touch = members.some((id) => flagged.has(id));
    if (touch) s.touched++;
    if (members.length >= 3) s.big++;
    if (touch || members.length >= 3) { s.selected++; s.pairs += members.length * (members.length - 1) / 2; }
  }
}
for (const [cat, s] of Object.entries(byCat)) console.log(`${cat.padEnd(11)} families ${String(s.families).padStart(3)} on ${String(s.members.size).padStart(3)} patterns | with a flagged member ${String(s.touched).padStart(3)} | of 3 or more ${String(s.big).padStart(3)} | to judge ${String(s.selected).padStart(3)} (would be ${s.pairs} pairs)`);
