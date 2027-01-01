// Tests where the commits of a history stand, without a browser. Run after the build: node tests/lanes.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const { ancestryOf, lanesOf, pathOf } = await import(`../public/ui/${version}/lanes.js`);

// "c b a" is a commit c with the parents b and a; "@main" after it is a branch, "#v1" a tag, "*" the one that is checked out.
const history = (...rows) => rows.map((row) => {
  const words = row.split(" ");
  const [id, ...parents] = words.filter((word) => !/^[@#*]/.test(word));
  return { id, parents, message: id, author: "A", date: "2027-01-01", refs: words.flatMap((word) => word === "*" ? [{ name: "HEAD", kind: "head" }] : word[0] === "@" ? [{ name: word.slice(1), kind: "branch" }] : word[0] === "#" ? [{ name: word.slice(1), kind: "tag" }] : []) };
});
const drawn = (commits) => { const { width, dots, lines } = lanesOf(commits); return { width, dots: dots.join(""), lines: lines.map(({ child, parent, kind, points }) => `${child}-${parent} ${kind} ${points.map((point) => point.join(",")).join(" ")}`) }; };

const cases = {
  "one line": [history("c b", "b a", "a"), { width: 1, dots: "000", lines: ["c-b same 0,0 0,1", "b-a same 0,1 0,2"] }],
  "a branch that is merged": [history("m b f @main *", "f e", "b a", "e a", "a"), {
    width: 2, dots: "01010", lines: ["m-b same 0,0 0,2", "m-f merge 0,0 1,1", "f-e same 1,1 1,3", "b-a same 0,2 0,4", "e-a fork 1,3 0,4"],
  }],
  "two branches side by side": [history("m n g *", "n b f", "g a", "f a", "b a", "a"), {
    width: 3, dots: "001200", lines: ["m-n same 0,0 0,1", "m-g merge 0,0 1,1 1,2", "n-b same 0,1 0,4", "n-f merge 0,1 2,2 2,3", "g-a fork 1,2 1,4 0,5", "f-a fork 2,3 2,4 0,5", "b-a same 0,4 0,5"],
  }],
  "a merge of three": [history("m b f g *", "g a", "f a", "b a", "a"), {
    width: 3, dots: "01200", lines: ["m-b same 0,0 0,3", "m-f merge 0,0 2,1 2,2", "m-g merge 0,0 1,1", "g-a fork 1,1 1,3 0,4", "f-a fork 2,2 2,3 0,4", "b-a same 0,3 0,4"],
  }],
  "a branch that is not merged stands above the one that is checked out": [history("x a @idea", "b a @main *", "a"), {
    width: 2, dots: "100", lines: ["x-a fork 1,0 1,1 0,2", "b-a same 0,1 0,2"],
  }],
  "a release branch with tags": [history("c b @main *", "r q @release #v1.1", "q a #v1.0", "b a", "a"), {
    width: 2, dots: "01100", lines: ["c-b same 0,0 0,3", "r-q same 1,1 1,2", "q-a fork 1,2 1,3 0,4", "b-a same 0,3 0,4"],
  }],
  "a second root": [history("m b s *", "s r", "b a", "r", "a"), { width: 2, dots: "01010", lines: ["m-b same 0,0 0,2", "m-s merge 0,0 1,1", "s-r same 1,1 1,3", "b-a same 0,2 0,4"] }],
  "a history that is cut off": [history("m b f *", "f y", "b z"), { width: 2, dots: "010", lines: ["m-b same 0,0 0,2", "m-f merge 0,0 1,1", "f-y cut 1,1 1,1.5", "b-z cut 0,2 0,2.5"] }],
  "a merge of which one parent is not there": [history("m a y *", "a"), { width: 1, dots: "00", lines: ["m-a same 0,0 0,1", "m-y cut 0,0 0.4,0.5"] }],
  "a lane that is free is used again, after one empty row": [history("g f y *", "y f", "f e", "e d x", "x d", "d"), {
    width: 2, dots: "010010", lines: ["g-f same 0,0 0,2", "g-y merge 0,0 1,1", "y-f fork 1,1 0,2", "f-e same 0,2 0,3", "e-d same 0,3 0,5", "e-x merge 0,3 1,4", "x-d fork 1,4 0,5"],
  }],
  "taking in a branch at a commit that is not its newest": [history("t c @topic", "d b @main *", "c b a", "b a", "a"), {
    width: 3, dots: "10100", lines: ["t-c same 1,0 1,2", "d-b same 0,1 0,3", "c-b fork 1,2 0,3", "c-a merge 1,2 2,3 0,4", "b-a same 0,3 0,4"],
  }],
  "nothing": [[], { width: 1, dots: "", lines: [] }],
};
for (const [name, [commits, expected]] of Object.entries(cases)) assert.deepEqual(drawn(commits), expected, name);
assert.deepEqual([...ancestryOf(cases["a branch that is merged"][0], "f")].sort(), ["a", "e", "f"]);
assert.equal(ancestryOf(cases["nothing"][0], "f").size, 0);

/** Follows every line in small steps and looks whether it comes too near to a dot that is not its own. */
function crossings(commits, lane = 16, row = 28, radius = 4.5) {
  const { dots, lines } = lanesOf(commits);
  const [x, y] = [(at) => (at + .75) * lane, (at) => (at + .5) * row];
  const found = [];
  for (const line of lines) {
    let at = [0, 0];
    for (const [, sign, numbers] of pathOf(line, x, y).matchAll(/([MLC])([^MLC]*)/g)) {
      const all = numbers.trim().split(" ").map(Number);
      const end = all.slice(-2);
      if (sign !== "M") for (let step = 0; step <= 100; step++) {
        const t = step / 100;
        const mix = (i) => sign === "L" ? at[i] + (end[i] - at[i]) * t : (1 - t) ** 3 * at[i] + 3 * (1 - t) ** 2 * t * all[i] + 3 * (1 - t) * t ** 2 * all[2 + i] + t ** 3 * end[i];
        const [px, py] = [mix(0), mix(1)];
        const near = Math.round(py / row - .5);
        if (near < 0 || near >= commits.length || commits[near].id === line.child || commits[near].id === line.parent) continue;
        if (Math.hypot(px - x(dots[near]), py - y(near)) < radius) { found.push(`${line.child}-${line.parent} runs through ${commits[near].id}`); break; }
      }
      at = end;
    }
  }
  return found;
}
for (const [name, [commits]] of Object.entries(cases)) assert.deepEqual(crossings(commits), [], name);

// Made-up histories of every kind: up to ten branches at once, merges of up to four, branches that end, and second roots.
let seed = 7;
const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647;
function random(size) {
  const made = [], tips = [];
  for (let at = 0; at < size; at++) {
    const id = `c${String(at).padStart(5, "0")}`;
    const from = Math.floor(chance() * tips.length);
    const what = chance();
    let parents = tips.length && what > .01 ? [tips[from]] : [];
    if (what > .8 && tips.length > 2) parents = [...new Set([tips[from], ...Array.from({ length: 1 + Math.floor(chance() * 3) }, () => tips[Math.floor(chance() * tips.length)])])];
    if (what > .95 && made.length > 20) parents = [...new Set([parents[0], made[made.length - 1 - Math.floor(chance() * 20)].id])];
    made.push({ id, parents, message: id, author: "A", date: "2027-01-01" });
    for (const parent of parents.slice(1)) if (tips.includes(parent) && parent !== parents[0]) tips.splice(tips.indexOf(parent), 1);
    const own = tips.indexOf(parents[0]);
    if (own < 0 || (what < .2 && tips.length < 10)) tips.push(id); else tips[own] = id;
  }
  return made.reverse();
}
for (let round = 0; round < 60; round++) {
  const commits = random(120);
  const lanes = lanesOf(commits);
  assert.deepEqual(crossings(commits), [], `made-up history ${round}`);
  assert.deepEqual(lanesOf(structuredClone(commits)), lanes, "the same commits give the same lanes");
  assert.ok(lanes.lines.every(({ kind, points }) => kind !== "same" || points.every(([lane]) => lane === points[0][0])), "a branch stays in its lane");
}
const sample = new URL("../../pages-template/public/fixtures/data/git-history.json", import.meta.url);
try { assert.deepEqual(crossings(JSON.parse(readFileSync(sample, "utf8")).commits), []); } catch (error) { if (error.code !== "ENOENT") throw error; }
const many = random(1000);
const start = performance.now();
const { width } = lanesOf(many);
const took = performance.now() - start;
assert.equal(width, 13, 'the page landing-concept names this number');
assert.ok(took < 200, `1000 commits took ${took} ms`);
console.log(`${Object.keys(cases).length} histories as written down, 60 made-up ones, no line through a foreign dot; 1000 commits in ${width} lanes: ${took.toFixed(1)} ms`);
