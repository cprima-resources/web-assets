// Tests how changes are put onto the default footer, without a browser. Run after the build: node tests/footer.mjs
// tests/footer.py tests the same cases against the two schemas; the element is tested by pages-template.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const { version } = json("../package.json");
const { footerGaps, footerHtml, mergeFooter, readFooter, safeAddress, variantOf } = await import(`../public/ui/${version}/footer-data.js`);

const small = readFooter({ schemaVersion: 1, variant: "technical", variants: { presentation: "attribution" }, identity: { name: "O", url: "https://o.example/", years: "2027" }, required: ["information.contact", "information.impressum"], groups: {
  resources: { label: "Resources", links: { a: { label: "A", href: "https://a.example/" }, b: { label: "B", href: "https://b.example/" } } }, information: { label: "Information", links: { contact: { label: "Contact" }, impressum: { label: "Impressum" } } } } }).footer;
const before = JSON.stringify(small);
const sections = (html) => Object.fromEntries([...html.matchAll(/<section data-group="([^"]+)">.*?<\/section>/gs)].map(([all, id]) => [id, [...all.matchAll(/<li>(?:<a href="[^"]*">|<span data-not-set>)([^<:]+)/g)].map(([, label]) => label.toLowerCase())]));
for (const { name, change, problems, links, at = {}, open, declare } of json("footer-cases.json")) {
  const merged = mergeFooter(small, { from: "test", data: change });
  assert.deepEqual(merged.problems, problems.map((problem) => `test: ${problem}`), name);
  if (links) { // compared as text, because the order counts
    assert.equal(JSON.stringify(sections(footerHtml(merged.footer, "technical"))), JSON.stringify(links), name);
  }
  for (const [path, value] of Object.entries(at)) assert.equal(path.split(".").reduce((one, key) => one?.[key], merged.footer), value, `${name}: ${path}`);
  if (open) assert.deepEqual(footerGaps(merged.footer).open, open, name);
  if (declare) assert.deepEqual(footerGaps(merged.footer).declare, declare, name);
  assert.equal(JSON.stringify(small), before, `${name}: the default was changed`);
}
// The page comes after the website, and sees what the website did.
const both = mergeFooter(small, { from: "website", data: { schemaVersion: 1, note: "W", groups: { resources: { links: { a: null, c: { label: "C", href: "https://c.example/" } } } } } }, { from: "page", data: { schemaVersion: 1, note: null, groups: { resources: { links: { c: { label: "D" }, a: null } } } } });
assert.deepEqual(both.problems, ["page: groups.resources.links.a cannot be removed, because it is not there"]);
assert.deepEqual(sections(footerHtml(both.footer, "technical")).resources, ["b", "d"]);
assert.equal(both.footer.note, undefined);

// An inherited order may name what a later change removes.
const ordered = mergeFooter(small, { from: "website", data: { schemaVersion: 1, order: ["information", "resources"], groups: { resources: { order: ["b", "a"] } } } }, { from: "page", data: { schemaVersion: 1, groups: { information: null, resources: { links: { b: null } } } } });
assert.deepEqual(ordered.problems, []);
assert.deepEqual(sections(footerHtml(ordered.footer, "technical")), { resources: ["a"] });

// Words are words, and never HTML.
const sharp = mergeFooter(small, { from: "x", data: { schemaVersion: 1, note: "<img src=x onerror=alert(1)>", groups: { resources: { label: '"><script>' } } } }).footer;
assert.ok(!/<(img|script)/.test(footerHtml(sharp, "technical")));
assert.deepEqual(["https://a.example/x", "http://a.example", "//a.example", "/a", "https://u:p@a.example/", "data:text/html,x", 5, null].map(safeAddress), ["https://a.example/x", ...Array(7).fill(undefined)]);

// Variants: the page, then the layout, then the usual one.
assert.deepEqual([variantOf(small, "presentation"), variantOf(small, "webpage"), variantOf(small, "presentation", { variant: "minimal" }), variantOf(small, "constructor")], ["attribution", "technical", "minimal", "technical"]);

// The real default: complete, without claims about a repository or a licence, and with an address for every legal link.
const real = readFooter(json("../public/site/footer.json"));
assert.deepEqual(real.problems, []);
assert.equal(real.footer.repository ?? real.footer.license, undefined);
assert.equal(footerGaps(real.footer).declare.length, 2);
const html = footerHtml(real.footer, "technical", { version: "1" });
for (const words of ["© 2027 <a href=\"https://cprima.net/\">cprima</a>", ...["contact", "impressum", "privacy"].map((page) => `href="https://www.cprima.net/${page}"`), "web-assets 1", "Shared assets"]) assert.ok(html.includes(words), words);
assert.ok(!html.includes("not set yet"));
assert.ok(!html.includes("Source repository"));
for (const broken of [null, [], {}, { schemaVersion: 2 }, { schemaVersion: 1, groups: {} }]) assert.throws(() => readFooter(broken));
console.log(`${json("footer-cases.json").length} changes, and the default footer`);
