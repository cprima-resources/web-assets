// Tests the data contracts and the adapters without a browser. Run after the build: node tests/contracts.mjs
// All answers below are made up; they have the form the sources send, and nothing else in common with them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const folder = `../public/ui/${version}`;
const { checked, schemas, ContractError } = await import(`${folder}/contracts.js`);
const { compareVersions, isPreview, fromNuGet, fromNpm, fromPyPI, fromIssues, fromDiff, AdapterError } = await import(`${folder}/adapters.js`);

// The smallest data of each contract, and one fault after the other, each with the place the message has to name.
const good = {
  dictionary: { contract: "dictionary/1", title: "T", terms: [{ id: "a", term: "A", definition: "D", related: ["b"] }, { id: "b", term: "B", definition: "D" }] },
  catalog: { contract: "catalog/1", title: "T", source: "S", packages: [{ id: "a", name: "A", summary: "", license: null, authors: [], tags: [], downloads: null, releases: [{ version: "1.0.0", date: null, dependencies: [] }] }] },
  graph: { contract: "graph/1", title: "T", nodes: [{ id: "a", label: "A" }], edges: [] },
  timeline: { contract: "timeline/1", title: "T", summary: "S", events: [{ id: "1", date: "2027-01-01", title: "E" }] },
  assessment: { contract: "assessment/1", title: "T", summary: "S", pass: 1, questions: [{ id: "q", kind: "choice", question: "Q", answers: ["A", "B"], right: [1], points: 1 }] },
  code: { contract: "code/1", title: "T", files: [{ path: "a", language: "python", text: "x\ny", tree: [{ id: "n", label: "N", kind: "k", from: 1, to: 2, children: [{ id: "m", label: "M", kind: "k", from: 2, to: 2 }] }], findings: [] }] },
  comparison: { contract: "comparison/1", title: "T", before: "1", after: "2", files: [{ path: "a", state: "changed", hunks: [{ oldStart: 1, newStart: 1, lines: [" a", "-b", "+c"] }] }] },
  trace: { contract: "trace/1", title: "T", summary: "S", lines: ["x"], steps: [{ line: 1, text: "t", values: { a: 1, b: null, c: "d" } }] },
  records: { contract: "records/1", title: "T", fields: [{ name: "kind", label: "Kind", type: "text" }, { name: "size", label: "Size", type: "number" }, { name: "tags", label: "Tags", type: "list" }, { name: "note", label: "Notes", type: "objects", fields: [{ name: "by", label: "By", type: "text" }] }], records: [{ kind: "A", size: null, tags: ["x"], note: [{ by: "me" }] }, {}] },
};
good.commits = { contract: "commits/1", title: "T", commits: [{ id: "b", parents: ["a", "z"], message: "M", author: "A", date: "2027-01-01T10:00Z", refs: [{ name: "main", kind: "branch" }], files: [{ path: "p", added: 1, removed: null }] }, { id: "a", parents: [], message: "M", author: "A", date: "2026-12-31" }] };
good.solution = { contract: "solution/1", title: "T", summary: "S", day: "2027-01-01", license: "L", tools: [], included: [], pictures: [], reading: [{ title: "R", href: "a/b.html", text: "" }], use: [], deliverables: [{ version: "1", day: "2027-01-01", note: "", newest: true, files: [{ name: "a", href: "a.zip", size: 1, sha256: "0".repeat(64) }] }],
  parts: [{ id: "p", title: "P", text: "", pictures: [], inputs: [{ name: "n", type: "t", text: "", standard: "" }], outputs: [] }], observations: [{ id: "o", day: "2027-01-01", environment: "E", result: "failed", context: "", findings: [{ severity: "high", message: "M" }] }] };
const source = { author: "A", title: "T", published: null, href: "https://example.org/", looked: "2027-01-01", license: "L" };
good.definitions = { contract: "definitions/1", title: "T", terms: [{ id: "q", term: "Q", kind: "quotation", text: "Said [...]", source, second: { text: "Also", source }, distinct: { term: "o", text: "x" } }, { id: "o", term: "O", kind: "own wording", text: "Ours", image: { src: "a.svg", alt: "A", credit: "C", license: "L", place: "half", focus: { x: 50, y: 0 } } }],
  comparisons: [{ id: "c", title: "C", sides: [{ label: "1", kind: "own wording", text: "x" }, { label: "2", kind: "quotation", text: "y", source }] }] };
good.symbols = { contract: "symbols/1", title: "T", version: "1", summary: "S", symbols: [{ id: "a", name: "a", kind: "module", summary: "" }, { id: "a.b", name: "b", kind: "class", summary: "", parent: "a", related: ["a"] }] };
good.files = { contract: "files/1", title: "T", summary: "S", files: [{ path: "a/b", size: 0, changed: "2027-01-01" }, { path: "c", size: 1, changed: "2027" }] };
good.course = { contract: "course/1", title: "T", summary: "S", units: [{ id: "u", title: "U", units: [{ id: "v", title: "V", lessons: [{ id: "l", title: "L", minutes: 5, text: ["x"] }] }] }] };
const wrong = [
  ["symbols", (d) => { d.symbols[1].parent = "z"; }, '"a.b" names "z", which does not exist'], ["symbols", (d) => { d.symbols[1].related = ["y"]; }, 'names "y"'], ["symbols", (d) => { d.symbols[0].parent = "a.b"; }, "belongs to itself"],
  ["symbols", (d) => { d.symbols[1].id = "a"; }, "two entries"], ["symbols", (d) => { delete d.symbols[0].kind; }, "symbols[0].kind is missing"],
  ["files", (d) => { d.files[1].path = "a"; }, '"a" is a file and a folder'], ["files", (d) => { d.files[1].path = "a/b"; }, "two files"], ["files", (d) => { d.files[0].path = "/a"; }, "files[0].path"], ["files", (d) => { d.files[0].size = -1; }, "files[0].size"],
  ["course", (d) => { d.units[0].units[0].lessons = []; }, 'the unit "V" is empty'], ["course", (d) => { d.units[0].units[0].id = "u"; }, "two units or lessons"], ["course", (d) => { d.units[0].units[0].lessons[0].minutes = 0; }, "minutes"],
  ["definitions", (d) => { delete d.terms[0].source; }, "terms[0].source is missing"], ["definitions", (d) => { delete d.terms[0].source.href; }, "terms[0].source.href is missing"], ["definitions", (d) => { delete d.terms[0].source.looked; }, "terms[0].source.looked is missing"],
  ["definitions", (d) => { delete d.terms[0].source.published; }, "terms[0].source.published is missing"], ["definitions", (d) => { d.terms[0].source.href = "http://example.org"; }, "terms[0].source.href"], ["definitions", (d) => { d.terms[1].source = d.terms[0].source; }, "terms[1].source is not part of the contract"],
  ["definitions", (d) => { d.terms[0].kind = "definition"; }, 'terms[0] has the kind "definition"'], ["definitions", (d) => { d.terms[0].distinct.term = "z"; }, 'is not to be confused with "z", which does not exist'], ["definitions", (d) => { d.comparisons[0].sides.pop(); }, "sides has 1 entries"],
  ["definitions", (d) => { delete d.terms[1].image.credit; }, "terms[1].image.credit is missing"], ["definitions", (d) => { d.terms[1].image.focus.x = 101; }, "terms[1].image.focus.x is 101"], ["definitions", (d) => { d.comparisons[0].id = "q"; }, "two entries"],
  ["solution", (d) => { d.deliverables[0].newest = false; }, "0 versions are called the newest"], ["solution", (d) => { d.reading[0].href = "javascript:alert(1)"; }, "reading[0].href"], ["solution", (d) => { d.observations[0].result = "green"; }, "observations[0].result"], ["solution", (d) => { d.deliverables[0].files[0].sha256 = "12"; }, "files[0].sha256"],
  ["commits", (d) => { d.commits.reverse(); }, 'the commit "b" stands below its parent "a"'], ["commits", (d) => { d.commits[0].parents = ["b"]; }, 'stands below its parent "b"'], ["commits", (d) => { d.commits[1].id = "b"; }, "two commits"],
  ["commits", (d) => { d.commits[0].refs[0].kind = "stash"; }, "commits[0].refs[0].kind"], ["commits", (d) => { d.commits = []; }, "commits has no entries"], ["commits", (d) => { d.commits[0].files[0].added = -1; }, "commits[0].files[0].added"],
  ["records", (d) => { d.records[0].size = "9"; }, 'records[0].size is "9", not a number'], ["records", (d) => { d.records[1].colour = "red"; }, "records[1].colour is not among the fields"], ["records", (d) => { d.fields[1].name = "KIND"; }, 'two fields are called "kind"'],
  ["records", (d) => { d.fields[0].name = "not"; }, "fields[0].name"], ["records", (d) => { delete d.fields[3].fields; }, 'the field "note" does not say'], ["records", (d) => { d.records[0].note[0].at = "x"; }, "records[0].note[0].at is not among"], ["records", (d) => { d.records[0].tags = "x"; }, "not a list of texts"],
  ["dictionary", (d) => { d.terms[0].related = ["c"]; }, '"A" is related to "c", which does not exist'], ["dictionary", (d) => { d.terms[1].id = "a"; }, "two terms"], ["dictionary", (d) => { d.terms = []; }, "terms has no entries"],
  ["catalog", (d) => { delete d.packages[0].license; }, "packages[0].license is missing"], ["catalog", (d) => { d.packages[0].releases[0].date = "soon"; }, "packages[0].releases[0].date"], ["catalog", (d) => { d.packages[0].downloads = -1; }, "packages[0].downloads is -1"],
  ["catalog", (d) => { d.packages[0].stars = 5; }, "packages[0].stars is not part of the contract"], ["catalog", (d) => { d.packages[0].home = "javascript:alert(1)"; }, "packages[0].home"], ["catalog", (d) => { d.packages[0].releases = []; }, "at least 1 is needed"],
  ["graph", (d) => { d.edges = [{ from: "a", to: "z" }]; }, 'names "z"'], ["timeline", (d) => { d.events[0].date = "1.1.2027"; }, "events[0].date"], ["timeline", (d) => { d.events[0].title = "  "; }, "events[0].title is empty"],
  ["assessment", (d) => { d.pass = 9; }, "pass is 9"], ["assessment", (d) => { d.questions[0].right = [5]; }, "there is no answer 5"], ["assessment", (d) => { d.questions[0].right = [0, 1]; }, "2 right answers"], ["assessment", (d) => { d.questions[0].kind = "text"; }, "answered in words"],
  ["code", (d) => { d.files[0].tree[0].children[0].to = 9; }, "outside of the 2 lines"], ["code", (d) => { d.files[0].tree[0].children[0].kind = 3; }, "files[0].tree[0].children[0].kind is an integer"], ["code", (d) => { d.files[0].findings = [{ line: 7, severity: "error", code: "E1", message: "m" }]; }, "E1 is in line 7"],
  ["comparison", (d) => { d.files[0].hunks[0].lines.push("x"); }, "files[0].hunks[0].lines[3]"], ["comparison", (d) => { d.files[0].state = "renamed"; }, "its old name is missing"], ["trace", (d) => { d.steps[0].line = 2; }, "is in line 2"], ["trace", (d) => { d.steps[0].values.a = []; }, "steps[0].values.a is an array"],
];
for (const [name, data] of Object.entries(good)) {
  assert.equal(checked(name, data), data);
  assert.throws(() => checked(name, { ...data, contract: `${name}/2` }), ContractError, `${name}: another version is refused`);
  for (const nothing of [null, undefined, [], "", 0]) assert.throws(() => checked(name, nothing), ContractError);
  // The files for other programs are the same schemas.
  assert.deepEqual(JSON.parse(readFileSync(new URL(`${folder}/contracts/${name}.schema.json`, import.meta.url), "utf8")), JSON.parse(JSON.stringify({ $id: `https://assets.cprima.net/ui/${version}/contracts/${name}.schema.json`, ...schemas[name] })));
}
for (const [name, change, message] of wrong) {
  const data = structuredClone(good[name]);
  change(data);
  assert.throws(() => checked(name, data), (error) => error instanceof ContractError && error.message.includes(message) || assert.fail(`${name}: "${error.message}" does not say "${message}"`));
}

// Versions in the order of their age.
const order = ["0.9", "1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0", "1.2", "1.10.0", "2.0.0rc1", "2.0.0", "2.0.0.1"];
assert.deepEqual(order.toReversed().toSorted(compareVersions), order);
assert.deepEqual(["1.0.0", "1.0.0-rc.1", "2.0rc1", "2.0.0+build"].map(isPreview), [false, true, true, false]);

// The same package, as three sources describe it, becomes the same entry of the same contract.
const nuget = [{ items: [{ items: [
  { catalogEntry: { id: "Mill-Plane", version: "1.0.0", published: "2026-01-05T08:00:00+00:00", description: "Old", dependencyGroups: [] } },
  { catalogEntry: { id: "Mill-Plane", version: "1.1.0", published: "2026-03-05T08:00:00+00:00", description: "Smooths boards.", licenseExpression: "Apache-2.0", authors: "Tansy Quill", tags: ["wood", "tool"], projectUrl: "https://example.com/plane", dependencyGroups: [{ dependencies: [{ id: "mill-blade", range: ">=2.0" }] }] } },
  { catalogEntry: { id: "Mill-Plane", version: "1.0.5", published: "2026-02-05T08:00:00+00:00", description: "Broken", listed: false } },
] }] }];
const npm = [{ name: "Mill-Plane", description: "Smooths boards.", license: "Apache-2.0", author: { name: "Tansy Quill" }, keywords: ["wood", "tool"], homepage: "https://example.com/plane",
  time: { "1.0.0": "2026-01-05T08:00:00.000Z", "1.0.5": "2026-02-05T08:00:00.000Z", "1.1.0": "2026-03-05T08:00:00.000Z" },
  versions: { "1.0.0": {}, "1.0.5": { deprecated: "Broken" }, "1.1.0": { dependencies: { "mill-blade": ">=2.0" } } } }];
const pypi = [{ info: { name: "Mill-Plane", version: "1.1.0", summary: "Smooths boards.", license_expression: "Apache-2.0", author: "Tansy Quill", keywords: "wood,tool", home_page: "https://example.com/plane", requires_dist: ["mill-blade (>=2.0)", "mill-oil>=1; extra == 'care'"] },
  releases: { "1.0.0": [{ upload_time_iso_8601: "2026-01-05T08:00:00Z" }], "1.1.0": [{ upload_time_iso_8601: "2026-03-05T08:00:00Z" }], "1.0.5": [{ upload_time_iso_8601: "2026-02-05T08:00:00Z", yanked: true, yanked_reason: "Broken" }] } }];
const entries = [fromNuGet(nuget), fromNpm(npm), fromPyPI(pypi)].map((data) => { assert.equal(data.contract, "catalog/1"); return data.packages[0]; });
for (const entry of entries) {
  assert.deepEqual([entry.name, entry.summary, entry.license, entry.authors, entry.tags, entry.home], ["Mill-Plane", "Smooths boards.", "Apache-2.0", ["Tansy Quill"], ["wood", "tool"], "https://example.com/plane"]);
  assert.deepEqual(entry.releases.map(({ version: one, date }) => `${one} ${date}`), ["1.1.0 2026-03-05", "1.0.5 2026-02-05", "1.0.0 2026-01-05"]);
  assert.equal(entry.releases[0].state, "current");
  assert.deepEqual(entry.releases[0].dependencies[0], { name: "mill-blade", range: ">=2.0" });
}
assert.deepEqual(entries.map((entry) => entry.releases[1].state), ["withdrawn", "deprecated", "withdrawn"]);
assert.deepEqual(entries[2].releases[0].dependencies[1], { name: "mill-oil", range: ">=1", group: "care" });
// One answer given to the adapter of another source is refused, and never becomes an empty list.
for (const [adapter, answers] of [[fromNuGet, npm], [fromNpm, pypi], [fromPyPI, nuget], [fromNuGet, {}], [fromNpm, [null]], [fromPyPI, "x"], [fromNpm, [{ name: "a", versions: {} }]], [fromIssues, { message: "Not Found" }]]) assert.throws(() => adapter(answers), AdapterError);

const issues = fromIssues([{ number: 1, title: "Old", state: "closed", created_at: "2026-01-01T10:00:00Z", user: { login: "quill" }, labels: [{ name: "bug" }], body: null }, { number: 2, title: "New", state: "closed", created_at: "2026-02-01T10:00:00Z", pull_request: { merged_at: "2026-02-02T00:00:00Z" } }]);
assert.deepEqual(issues.events.map(({ id, kind, state }) => `${id} ${kind} ${state}`), ["2 pull request merged", "1 issue closed"]);

const diff = "diff --git a/a.txt b/a.txt\nindex 1..2 100644\n--- a/a.txt\n+++ b/a.txt\n@@ -1,3 +1,3 @@ top\n a\n-b\n--- not a head\n+c\n+++ not a head\n\\ No newline at end of file\ndiff --git a/old.md b/new.md\nsimilarity index 100%\nrename from old.md\nrename to new.md\ndiff --git a/n b/n\nnew file mode 100644\n--- /dev/null\n+++ b/n\n@@ -0,0 +1 @@\n+x\n";
const compared = fromDiff(diff);
assert.deepEqual(compared.files.map(({ path, state, before }) => [path, state, before]), [["a.txt", "changed", undefined], ["new.md", "renamed", "old.md"], ["n", "added", undefined]]);
assert.deepEqual(compared.files[0].hunks[0].lines, [" a", "-b", "--- not a head", "+c", "+++ not a head"]);
assert.throws(() => fromDiff("diff --git a/a b/a\n@@ -1,5 +1,5 @@\n a\n"), /lines are missing/);
assert.throws(() => fromDiff("hello"), AdapterError);
assert.throws(() => fromDiff(""), ContractError);
// The two contracts of the editor panel.
const step = { id: "a", name: "A", kind: "K", from: 1, to: 1 };
const program = (...steps) => ({ contract: "program/1", title: "t", path: "p", language: "x", text: "one\ntwo", steps });
checked("program", program(step, { ...step, id: "b", file: "other", parts: [{ steps: [{ ...step, id: "c", from: 90, to: 91 }] }] })); // lines of another file are not in this text
assert.throws(() => checked("program", program(step, step)), /two steps are called "a"/);
assert.throws(() => checked("program", program({ ...step, to: 3 })), /outside of the 2 lines/);
assert.throws(() => checked("program", program({ ...step, parts: [{ steps: [{ ...step, id: "b", kind: 5 }] }] })), /steps\[0\]\.parts\[0\]\.steps\[0\]\.kind is an integer/);
assert.throws(() => checked("project", { contract: "project/1", title: "t", version: "1", summary: "", facts: [], dependencies: [], calls: [{ path: "a", state: "lost" }] }), /calls\[0\]\.state is "lost"/);
console.log(`${Object.keys(schemas).length} contracts, ${wrong.length} kinds of faults, three sources in one catalog, issues and changes`);
