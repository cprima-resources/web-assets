// Writes public/ui/<version>/ from src/ui/: the scripts compiled, everything else copied. The version is the one in
// package.json. Run: npm ci && npm run build. The same source gives the same bytes; the workflow compares them.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const target = `public/ui/${version}`;
rmSync(target, { recursive: true, force: true });
const compiled = spawnSync(process.execPath, ["node_modules/typescript/bin/tsc", "--project", ".", "--outDir", target], { stdio: "inherit" });
if (compiled.status !== 0) process.exit(compiled.status ?? 1);
cpSync("src/ui", target, { recursive: true, filter: (file) => !file.endsWith(".ts") });
// ui.css becomes one file, so that a page asks for one stylesheet and not for seven.
const inside = (css) => css.replace(/@import "([\w-]+\.css)";\n/g, (_, file) => `${readFileSync(`src/ui/${file}`, "utf8")}\n`);
writeFileSync(`${target}/ui.css`, inside(readFileSync("src/ui/ui.css", "utf8")));
// The icon of the brand has one source, brand.json; header.js is a classic script and cannot import it.
const { icon } = JSON.parse(readFileSync("src/ui/brand.json", "utf8"));
const header = readFileSync(`${target}/header.js`, "utf8");
if (!header.includes("%BRAND_ICON%")) throw new Error("header.js has no place for the icon of the brand");
writeFileSync(`${target}/header.js`, header.replace("%BRAND_ICON%", JSON.stringify({ name: icon.name, fallback: icon.fallback })));
// A browser does not know package names: it gets the address of the package, in the version tsconfig.json names.
const { paths } = JSON.parse(readFileSync("tsconfig.json", "utf8")).compilerOptions;
for (const [name, files] of [["@cpmf/filter", ["filter.js", "filter.d.ts"]], ["@cpmf/gift", ["questions.js", "questions.d.ts"]]]) {
  const address = JSON.stringify(paths[name][0].replace("./public/", "../../").replace(".d.ts", ".js"));
  for (const file of files) {
    const text = readFileSync(`${target}/${file}`, "utf8");
    if (!text.includes(`"${name}"`)) throw new Error(`${file} does not import ${name}`);
    writeFileSync(`${target}/${file}`, text.replaceAll(`"${name}"`, address));
  }
}
// The data contracts as JSON Schema files, for programs that do not use the scripts.
const { schemas } = await import(pathToFileURL(resolve(target, "contracts.js")).href);
mkdirSync(`${target}/contracts`);
for (const [name, schema] of Object.entries(schemas)) {
  writeFileSync(`${target}/contracts/${name}.schema.json`, `${JSON.stringify({ $id: `https://assets.cprima.net/ui/${version}/contracts/${name}.schema.json`, ...schema }, null, 2)}\n`);
}
// These two need the browser only when they are used, so their schemas can be read here as well.
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { define() {}, get() {} };
const { questionsSchema } = await import(pathToFileURL(resolve(target, "questions.js")).href);
const { wordCloudSchema } = await import(pathToFileURL(resolve(target, "word-cloud.js")).href);
for (const [name, schema] of [["questions", questionsSchema], ["word-cloud", wordCloudSchema]]) {
  writeFileSync(`${target}/contracts/${name}.schema.json`, `${JSON.stringify({ $id: `https://assets.cprima.net/ui/${version}/contracts/${name}.schema.json`, ...schema }, null, 2)}\n`);
}
// A name that no file defines falls back without a word; so nothing may use one.
const sources = readdirSync("src/ui").filter((name) => /\.(css|ts)$/.test(name)).map((name) => readFileSync(`src/ui/${name}`, "utf8"));
const defined = new Set(sources.flatMap((text) => [...text.matchAll(/(--ui-[\w-]+)\s*:|["'](--ui-[\w-]+)["']/g)].map(([, css, script]) => css ?? script)));
const unknown = new Set(sources.flatMap((text) => [...text.matchAll(/var\((--ui-[\w-]+)/g)].map(([, name]) => name)).filter((name) => !defined.has(name)));
if (unknown.size) throw new Error(`nothing defines ${[...unknown].join(", ")}`);
console.log(target);
