// Our own versions stay at 0.0.* or 0.1.*, also when something changes in a way that breaks older pages: only the last number
// or the alpha counter goes up. What comes from others keeps the number it has there. Run: node tests/versions.mjs [other folder]
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const own = /^0\.[01]\.\d+(-[a-z]+(\.\d+)?)?$/;
const folders = (path) => existsSync(path) ? readdirSync(path, { withFileTypes: true }).filter((one) => one.isDirectory()).map(({ name }) => name) : [];
const found = [["package.json", JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version]];
for (const name of ["ui", "theme", "fonts"]) for (const version of folders(join(root, "public", name))) found.push([`public/${name}`, version]);
for (const name of folders(join(root, "public/packages"))) for (const version of folders(join(root, "public/packages", name))) found.push([`public/packages/${name}`, version]);
assert.ok(found.length >= 6);

// Every text that names an address of ours, here and in the folder that is given.
const address = /(?:assets\.cprima\.net|\.\.|\$\{assets\.address\}|public)\/(ui|theme|fonts|packages\/[a-z]+)\/(\d[\w.-]*\w)/g;
const skipped = new Set(["node_modules", ".git", "webawesome", "fontawesome", "reveal", "pictures", "__pycache__"]);
const walk = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((one) => skipped.has(one.name) ? [] : one.isDirectory() ? walk(join(folder, one.name)) : /\.(html|js|mjs|ts|css|json|md|txt|py|yml)$/.test(one.name) ? [join(folder, one.name)] : []);
let texts = 0;
for (const folder of [root, ...process.argv.slice(2)]) for (const file of walk(resolve(folder))) {
  texts++;
  const text = readFileSync(file, "utf8");
  for (const [, name, version] of text.matchAll(address)) found.push([`${file}: ${name}`, version]);
  const names = /versions = \{([^}]*)\}/.exec(text)?.[1];
  for (const [, name, version] of names?.matchAll(/(ui|theme|fonts): "([^"]+)"/g) ?? []) found.push([`${file}: ${name}`, version]);
}
const wrong = found.filter(([, version]) => !own.test(version));
assert.deepEqual(wrong, [], "our own versions stay below 0.2");
console.log(`${new Set(found.map(([, version]) => version)).size} versions of ours in ${texts} files, none is 0.2 or higher`);
