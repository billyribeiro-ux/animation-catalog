// State of the small strength judges: for every chunk, how many of its ids are already in the
// slice's findings file, and which judges therefore still have work (stopped ones are resumed
// by message with their id from chunk3-agents.json).
//   node /tmp/catalog-curate3/chunkstate3.mjs [limit]   prints at most `limit` ids to resume
import fs from 'node:fs';

const dir = '/tmp/catalog-curate3';
const limit = Number(process.argv[2] ?? 1000);
const todo = JSON.parse(fs.readFileSync(`${dir}/chunk3-todo.json`, 'utf8'));
const agents = JSON.parse(fs.readFileSync(`${dir}/chunk3-agents.json`, 'utf8'));
const agentFor = new Map();
for (const agent of agents) {
  // "Judge gl chunk 1-1" -> slice gl-1, chunk 1
  const match = /^Judge ([a-z]+) chunk (\d)-(\d)$/.exec(agent.description);
  if (match) agentFor.set(`${match[1]}-${match[2]}-${match[3]}`, agent);
}
const judgedIn = (file) => {
  const seen = new Set();
  if (fs.existsSync(file)) for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const id = line.trim().split(/\s+/)[0];
    if (/^[a-z]+\.[a-z0-9-]+$/.test(id)) seen.add(id);
  }
  return seen;
};
const judgedBySlice = new Map();
let left = 0;
const resume = [];
const done = [];
for (const chunk of todo) {
  if (!judgedBySlice.has(chunk.findingsFile)) judgedBySlice.set(chunk.findingsFile, judgedIn(chunk.findingsFile));
  const seen = judgedBySlice.get(chunk.findingsFile);
  const ids = fs.readFileSync(chunk.file, 'utf8').trim().split(/\s+/).filter(Boolean);
  const remaining = ids.filter((id) => !seen.has(id)).length;
  const agent = agentFor.get(/chunk3-([a-z]+-\d-\d)\.txt$/.exec(chunk.file)?.[1] ?? null);
  if (remaining) {
    left += remaining;
    resume.push({ ...chunk, agent: agent?.id ?? '?', remaining });
  } else done.push(chunk.file);
}
const running = new Set((process.env.RUNNING ?? '').split(',').filter(Boolean));
console.log(`${todo.length} chunks: ${done.length} fully judged, ${resume.length} with work left (${left} ids)`);
for (const chunk of resume) console.log(`${String(chunk.remaining).padStart(3)} left of ${String(chunk.ids).padStart(2)}  ${chunk.file.replace('/tmp/catalog-curate3/', '').padEnd(26)} ${chunk.agent}`);
const pick = resume.filter((chunk) => !running.has(chunk.agent)).slice(0, limit);
fs.writeFileSync(`${dir}/chunk3-resume.json`, `${JSON.stringify(pick.map((chunk) => ({ ...chunk, message: `Carry on with your slice: judge every id of your list that is not yet in your findings file, exactly as the brief says (append after each batch). When your list is done, reply with the counts line only.` })), null, 1)}\n`);
console.log(`wrote chunk3-resume.json with ${pick.length} judges to resume`);
