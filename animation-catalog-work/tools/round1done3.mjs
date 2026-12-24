// Prints "done" when every round-one batch of the category is collected and no round-two batch is
// built yet.   node round1done3.mjs <category>
import fs from "node:fs";
const J4 = "/Users/billyribeiro/clones/animation-catalog-work/catalog-curate3/j4";
const category = process.argv[2];
if (!category) throw new Error("name a category");
const names = fs.readdirSync(J4);
const collected = new Set(fs.readFileSync(`${J4}/collected.txt`, "utf8").split("\n").map((line) => line.trim()).filter(Boolean));
const first = names.filter((name) => new RegExp(`^[pf]-${category}-1-\\d+\\.list\\.txt$`).test(name)).map((name) => name.replace(/\.list\.txt$/, ""));
const second = names.filter((name) => new RegExp(`^[pf]-${category}-2-\\d+\\.list\\.txt$`).test(name)).length;
const left = first.filter((name) => !collected.has(name)).length;
console.log(left === 0 && second === 0 ? `done (${first.length} round-one batches)` : `not yet (${left} of ${first.length} round-one batches to collect, ${second} round-two batches built)`);
