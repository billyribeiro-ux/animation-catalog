// Lists the subagents of the main session that have been quiet for a while, with what they did last.
// Reads a copy of the app database, never the live one.   node stuck3.mjs [quietMinutes=12] [hours=6]
import { DatabaseSync } from "node:sqlite";
const quietMinutes = Number(process.argv[2] ?? 12);
const hours = Number(process.argv[3] ?? 6);
const db = new DatabaseSync("/Users/billyribeiro/clones/animation-catalog-work/tools/db-copy.sqlite", { readOnly: true });
const MAIN = "sess_01235dc9-3c59-454e-a879-06791b8a11a3";
const ms = (value) => (Number(value) < 1e12 ? Number(value) * 1000 : Number(value));
const since = Date.now() - hours * 3600e3;
const sessions = db.prepare("select id, title, time_created, time_updated, last_outcome from session where parent_id = ? and time_created >= ? order by time_created").all(MAIN, since);
const lastPart = db.prepare("select time_created, time_updated, data from part where session_id = ? order by time_updated desc limit 1");
const now = Date.now();
const rows = [];
for (const session of sessions) {
  const part = lastPart.get(session.id);
  const last = part ? ms(part.time_updated) : ms(session.time_updated);
  const data = part ? JSON.parse(part.data) : {};
  const state = data.state ?? {};
  const what = data.type === "tool" ? `tool ${data.name ?? ""} ${state.status ?? ""}`.trim() : (data.type ?? "?");
  rows.push({ quiet: Math.round((now - last) / 60e3), outcome: String(session.last_outcome ?? "-"), title: session.title, what, id: session.id });
}
const newest = ms(db.prepare("select max(time_updated) as t from part").get().t);
console.log(`copy is ${Math.round((now - newest) / 60e3)} minutes old at its newest row; ${sessions.length} subagents started in the last ${hours} hours`);
for (const row of rows.filter((row) => row.quiet >= quietMinutes)) console.log(`quiet ${String(row.quiet).padStart(3)} min | ${row.outcome.padEnd(10)} | ${row.title} | last: ${row.what} | ${row.id}`);
